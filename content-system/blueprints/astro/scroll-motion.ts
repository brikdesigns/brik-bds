/**
 * Scroll-motion runtime — the one module behind the `scrollMotion` axis
 * (ADR-039 § B1, #3501). Every `scrollMotion` value reuses it; a new value adds
 * a preset to `PRESETS`, never a second runtime.
 *
 * Contract: an element marked `data-bds-scroll-motion="<value>"` gets its
 * scroll progress written to `--bds-scroll-motion-y` (px). CSS (`ScrollMotion.css`)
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

const PRESETS: Record<string, (progress: number, height: number) => number> = {
  parallax: (progress, height) => (progress - 0.5) * 2 * PARALLAX_RANGE * height,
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
  return preset ? preset(progress, height) : 0;
}

export const SCROLL_MOTION_SELECTOR = '[data-bds-scroll-motion]';

/**
 * Starts the runtime on `root` (when marked) and every marked element under it. Returns a cleanup
 * that stops it and restores the resting state. Safe to call more than once:
 * an element already running is skipped.
 */
export function initScrollMotion(root: ParentNode = document, win: Window = window): () => void {
  if (win.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};

  const running = new Map<HTMLElement, () => void>();
  const stops: Array<() => void> = [];

  const start = (el: HTMLElement) => {
    const value = el.dataset.bdsScrollMotion ?? '';
    if (!(value in PRESETS) || running.has(el)) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = el.getBoundingClientRect();
      const progress = scrollProgress(rect, win.innerHeight);
      el.style.setProperty('--bds-scroll-motion-y', `${scrollMotionOffset(value, progress, rect.height)}px`);
    };
    const schedule = () => {
      if (!frame) frame = win.requestAnimationFrame(update);
    };
    // Offset first, flag second: the CSS only applies once the flag is set, so the
    // custom property is always defined by then.
    update();
    el.setAttribute('data-bds-scroll-motion-active', '');
    win.addEventListener('scroll', schedule, { passive: true });
    win.addEventListener('resize', schedule);
    const stop = () => {
      win.removeEventListener('scroll', schedule);
      win.removeEventListener('resize', schedule);
      if (frame) win.cancelAnimationFrame(frame);
      el.removeAttribute('data-bds-scroll-motion-active');
      el.style.removeProperty('--bds-scroll-motion-y');
      running.delete(el);
    };
    running.set(el, stop);
    stops.push(stop);
  };

  // The root itself may be the marked element (the React rail marks the node it owns).
  if (root instanceof HTMLElement && root.matches(SCROLL_MOTION_SELECTOR)) start(root);
  root.querySelectorAll<HTMLElement>(SCROLL_MOTION_SELECTOR).forEach(start);
  return () => stops.forEach((stop) => stop());
}
