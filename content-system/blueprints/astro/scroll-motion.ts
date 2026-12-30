/**
 * Scroll-motion runtime — the one module behind the `scrollMotion` axis
 * (ADR-039 § B1, #3501). Every `scrollMotion` value reuses it; a new value adds
 * a preset to `PRESETS`, never a second runtime.
 *
 * Contract: an element marked `data-bds-scroll-motion="<value>"` gets its
 * scroll progress written to the preset's custom property (`--bds-scroll-motion-y` px for
 * `parallax`, `--bds-scroll-motion-scale` for `zoom`, `--bds-scroll-motion-inset` %
 * for `mask-reveal`, `--bds-scroll-motion-x` for `pin-horizontal`, a 0–1 share of the
 * track's sideways travel, `--bds-scroll-motion-reveal` for `collage`, the 0–1 eased
 * share of the photos' flight out from the centre).
 * CSS (`ScrollMotion.css`, and the block's own CSS for a pin) turns that into the
 * visual; this module owns no styling and no duration.
 *
 * Two progress modes. `view` (the media presets) runs from the element entering
 * the viewport to it leaving. `pin` (`pin-horizontal`, `collage`) runs while a tall element
 * holds a sticky child in place: 0 when its top meets the viewport top, 1 when its
 * bottom meets the viewport bottom.
 *
 * Reduced motion (ADR-039 § B4): `initScrollMotion` returns without starting, so
 * the element keeps its resting state. That is also the no-JavaScript state.
 *
 * Self-contained on purpose: no imports, so the shipped file runs in a consumer's
 * Astro build and in the React rail (`useScrollMotion`) unchanged.
 */

/** Fraction of the frame height the image travels either side of rest. */
export const PARALLAX_RANGE = 0.08;

/**
 * Overscan the CSS applies while active (`scale(1.2)` = 10% each side). Must stay
 * above `PARALLAX_RANGE` so the frame never shows an empty edge; the unit test
 * asserts it.
 */
export const PARALLAX_OVERSCAN = 0.1;

/** Scale the image reaches at the end of the scroll range (rest, and reduced motion, is 1). */
export const ZOOM_MAX_SCALE = 1.15;

/** Inset (% of each side) the mask starts at when the section enters; it opens to 0. */
export const MASK_START_INSET = 30;

/** Progress at which the mask is fully open: the section's middle at the viewport's middle. */
export const MASK_OPEN_AT = 0.5;

/**
 * Pin progress at which the collage's photos reach their end positions; they hold
 * there for the rest of the pin while the reader takes in the CTA.
 */
export const COLLAGE_REVEAL_AT = 0.62;

/**
 * Every custom property this module writes, with its unit. Keyed by the literal
 * name so the Tier 4 registry scan (`scanTier4Hooks`, `scripts/lint-tokens.js`)
 * records this module as each one's setter.
 */
const WRITES = {
  '--bds-scroll-motion-y': 'px',
  '--bds-scroll-motion-scale': '',
  '--bds-scroll-motion-inset': '%',
  '--bds-scroll-motion-x': '',
  '--bds-scroll-motion-reveal': '',
} as const;

/** Marks each panel of a `pin-horizontal` track, so keyboard focus can scroll to it. */
export const SCROLL_MOTION_PANEL_SELECTOR = '[data-bds-scroll-motion-panel]';

interface Preset {
  /** The custom property the CSS reads. */
  property: keyof typeof WRITES;
  /** Which progress drives it: `view` (in-view, the default) or `pin` (`pinProgress`). */
  mode?: 'view' | 'pin';
  /** Number written to it (its unit from `WRITES` appended). */
  value: (progress: number, height: number) => number;
}

const PRESETS: Record<string, Preset> = {
  parallax: {
    property: '--bds-scroll-motion-y',
    value: (progress, height) => (progress - 0.5) * 2 * PARALLAX_RANGE * height,
  },
  // Grows from 1 (entering) to ZOOM_MAX_SCALE (leaving); never below 1, so the
  // frame's clip never shows an empty edge.
  zoom: {
    property: '--bds-scroll-motion-scale',
    value: (progress) => 1 + (ZOOM_MAX_SCALE - 1) * progress,
  },
  // Opens from MASK_START_INSET (entering) to 0 at MASK_OPEN_AT, then stays open, so
  // the image is never masked while the reader is looking at it.
  'mask-reveal': {
    property: '--bds-scroll-motion-inset',
    value: (progress) => MASK_START_INSET * Math.max(0, 1 - progress / MASK_OPEN_AT),
  },
  // The pinned track's travel, 0 → 1. The block's CSS multiplies it by the track's
  // overflow; this module never measures the track.
  'pin-horizontal': {
    property: '--bds-scroll-motion-x',
    mode: 'pin',
    value: (progress) => progress,
  },
  // The collage's photos fly out from the centre, 0 → 1, eased out (cubic) and
  // finished at COLLAGE_REVEAL_AT. The block's CSS turns it into each photo's
  // travel, scale and fade; this module never measures a photo.
  collage: {
    property: '--bds-scroll-motion-reveal',
    mode: 'pin',
    value: (progress) => 1 - (1 - Math.min(1, progress / COLLAGE_REVEAL_AT)) ** 3,
  },
};

/**
 * 0 when the element's top meets the viewport bottom, 1 when its bottom meets
 * the viewport top, linear between, clamped outside that range.
 */
export function scrollProgress(rect: { top: number; height: number }, viewportHeight: number): number {
  const span = viewportHeight + rect.height;
  if (span <= 0) return 0.5;
  const p = (viewportHeight - rect.top) / span;
  return Math.min(1, Math.max(0, p));
}

/**
 * Progress through a pin: 0 when the element's top meets the viewport top, 1 when
 * its sticky track reaches the element's bottom and lets go, clamped outside that
 * range. `trackHeight` is the sticky track's own height, measured, never assumed
 * to be the viewport's: on iPad Safari CSS `100vh` is taller than `innerHeight`,
 * and the sticky release follows the CSS. An element no taller than its track
 * cannot pin, so it reads 0.
 */
export function pinProgress(rect: { top: number; height: number }, trackHeight: number): number {
  const span = rect.height - trackHeight;
  if (span <= 0) return 0;
  return Math.min(1, Math.max(0, -rect.top / span));
}

/** Offset in px for a preset at a progress; 0 for an unknown value. */
export function scrollMotionOffset(value: string, progress: number, height: number): number {
  const preset = PRESETS[value];
  return preset ? preset.value(progress, height) : 0;
}

export const SCROLL_MOTION_SELECTOR = '[data-bds-scroll-motion]';

interface Entry {
  update: () => void;
}

// The registry: every running element, and the ONE scroll/resize listener pair that
// serves them all. The listener attaches when the first element starts and detaches
// when the last stops; a new value adds a preset, never a listener.
const registry = new Map<HTMLElement, Entry>();
let attached: { win: Window; onChange: () => void } | null = null;

/** Snapshot of the registry, for tests: running elements and attached scroll listeners (0 or 1). */
export function scrollMotionRegistry(): { elements: number; listeners: number } {
  return { elements: registry.size, listeners: attached ? 1 : 0 };
}

function attach(win: Window) {
  if (attached) return;
  let frame = 0;
  const onChange = () => {
    if (frame) return;
    frame = win.requestAnimationFrame(() => {
      frame = 0;
      registry.forEach((entry) => entry.update());
    });
  };
  win.addEventListener('scroll', onChange, { passive: true });
  win.addEventListener('resize', onChange);
  attached = { win, onChange };
}

function detach() {
  if (!attached || registry.size > 0) return;
  attached.win.removeEventListener('scroll', attached.onChange);
  attached.win.removeEventListener('resize', attached.onChange);
  attached = null;
}

/**
 * Starts the runtime on `root` (when marked) and every marked element under it. Returns a cleanup
 * that stops it and restores the resting state. Safe to call more than once:
 * an element already running is skipped.
 */
export function initScrollMotion(root: ParentNode = document, win: Window = window): () => void {
  if (win.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};

  const stops: Array<() => void> = [];

  const start = (el: HTMLElement) => {
    const value = el.dataset.bdsScrollMotion ?? '';
    const preset = PRESETS[value];
    if (!preset || registry.has(el)) return;
    const pin = preset.mode === 'pin';
    // A pin's first child is its sticky track (Features: the rows' list; Cta: the collage stage).
    const trackHeight = () =>
      (el.firstElementChild as HTMLElement | null)?.getBoundingClientRect().height ?? win.innerHeight;
    const update = () => {
      const rect = el.getBoundingClientRect();
      const progress = pin ? pinProgress(rect, trackHeight()) : scrollProgress(rect, win.innerHeight);
      el.style.setProperty(preset.property, `${preset.value(progress, rect.height)}${WRITES[preset.property]}`);
    };
    // A pin moves panels sideways, out of the viewport. Tabbing into one that is
    // off screen scrolls the page to the point where it is in view, so keyboard
    // focus never lands on a panel the reader cannot see. Stacked (phones, no pin)
    // every panel is already in the viewport's width, so this does nothing.
    const onFocus = (event: Event) => {
      const panel = (event.target as Element | null)?.closest?.(SCROLL_MOTION_PANEL_SELECTOR);
      if (!panel || !el.contains(panel)) return;
      const box = panel.getBoundingClientRect();
      if (box.left >= 0 && box.right <= win.innerWidth) return;
      const panels = Array.from(el.querySelectorAll(SCROLL_MOTION_PANEL_SELECTOR));
      const index = panels.indexOf(panel);
      if (index < 0 || panels.length < 2) return;
      const rect = el.getBoundingClientRect();
      const span = rect.height - trackHeight();
      if (span <= 0) return;
      win.scrollTo(win.scrollX, win.scrollY + rect.top + (index / (panels.length - 1)) * span);
    };
    if (pin) el.addEventListener('focusin', onFocus);
    // Value first, flag second: the CSS only applies once the flag is set, so the
    // custom property is always defined by then.
    update();
    el.setAttribute('data-bds-scroll-motion-active', '');
    // The flag is what makes a pin tall and its track sticky, so measure again now:
    // a page that loads part way through the pin starts at the right panel.
    if (pin) update();
    registry.set(el, { update });
    attach(win);
    stops.push(() => {
      if (pin) el.removeEventListener('focusin', onFocus);
      el.removeAttribute('data-bds-scroll-motion-active');
      el.style.removeProperty(preset.property);
      registry.delete(el);
      detach();
    });
  };

  // The root itself may be the marked element (the React rail marks the node it owns).
  if (typeof HTMLElement !== 'undefined' && root instanceof HTMLElement && root.matches(SCROLL_MOTION_SELECTOR)) start(root);
  root.querySelectorAll<HTMLElement>(SCROLL_MOTION_SELECTOR).forEach(start);

  return () => {
    stops.splice(0).forEach((stop) => stop());
  };
}
