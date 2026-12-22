/**
 * Scroll-motion runtime — the one module behind the `scrollMotion` axis
 * (ADR-039 § B1, #3501). Every `scrollMotion` value reuses it; a new value adds
 * a preset to `PRESETS`, never a second runtime.
 *
 * Contract: an element marked `data-bds-scroll-motion="<value>"` gets its
 * scroll progress written to the preset's custom property (`--bds-scroll-motion-y` px for
 * `parallax`, `--bds-scroll-motion-scale` for `zoom`, `--bds-scroll-motion-inset` %
 * for `mask-reveal`). CSS (`ScrollMotion.css`)
 * turns that into the visual; this module owns no styling and no duration.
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
 * Every custom property this module writes, with its unit. Keyed by the literal
 * name so the Tier 4 registry scan (`scanTier4Hooks`, `scripts/lint-tokens.js`)
 * records this module as each one's setter.
 */
const WRITES = {
  '--bds-scroll-motion-y': 'px',
  '--bds-scroll-motion-scale': '',
  '--bds-scroll-motion-inset': '%',
} as const;

interface Preset {
  /** The custom property the CSS reads. */
  property: keyof typeof WRITES;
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
    const update = () => {
      const rect = el.getBoundingClientRect();
      const progress = scrollProgress(rect, win.innerHeight);
      el.style.setProperty(preset.property, `${preset.value(progress, rect.height)}${WRITES[preset.property]}`);
    };
    // Value first, flag second: the CSS only applies once the flag is set, so the
    // custom property is always defined by then.
    update();
    el.setAttribute('data-bds-scroll-motion-active', '');
    registry.set(el, { update });
    attach(win);
    stops.push(() => {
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
