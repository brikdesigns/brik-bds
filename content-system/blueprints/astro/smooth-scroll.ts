/**
 * Smooth-scroll runtime — the page-level motion option (ADR-039 § B3, #3506).
 *
 * `ResolvedTheme.smoothScroll` (default off) is read by the site layout, which
 * renders `_SmoothScroll.astro`; that partial calls `initSmoothScroll` once per page.
 *
 * What it does: eases mouse-wheel scrolling toward its target. Nothing else.
 * Keyboard scrolling, in-page anchor links, scrollbar drags and touch are left to
 * the browser, so they land on the same position with the option on and off. When
 * one of those moves the page, the runtime drops its own target and follows.
 *
 * Reduced motion (ADR-039 § B4): `initSmoothScroll` returns without starting; the
 * browser's native scroll is untouched. That is also the no-JavaScript state.
 *
 * Self-contained on purpose: no imports, so the shipped file runs in a consumer's
 * Astro build unchanged.
 */

/** Share of the remaining distance covered each frame. */
export const SMOOTH_SCROLL_EASE = 0.12;

/** Distance in px under which the animation snaps to its target. */
const SETTLE_PX = 0.5;

/** A scroll position further than this from the one the runtime last set was not set by it. */
const EXTERNAL_PX = 2;

const LINE_PX = 16;

/** The next position: `ease` of the way from `current` to `target`, snapping when close. */
export function smoothScrollStep(current: number, target: number, ease: number = SMOOTH_SCROLL_EASE): number {
  const remaining = target - current;
  return Math.abs(remaining) < SETTLE_PX ? target : current + remaining * ease;
}

/** `target + delta`, kept inside the scrollable range. */
export function clampScrollTarget(target: number, delta: number, max: number): number {
  return Math.min(max, Math.max(0, target + delta));
}

/** True when `el` or an ancestor below the page can itself scroll vertically in `direction` (1 down, -1 up). */
function innerScroller(el: Element | null, direction: number, win: Window): boolean {
  for (let node = el; node && node !== win.document.documentElement && node !== win.document.body; node = node.parentElement) {
    const overflowY = win.getComputedStyle(node).overflowY;
    if (overflowY !== 'auto' && overflowY !== 'scroll') continue;
    const room = direction > 0 ? node.scrollHeight - node.clientHeight - node.scrollTop : node.scrollTop;
    if (node.scrollHeight > node.clientHeight && room > 0) return true;
  }
  return false;
}

/**
 * Starts the runtime on `win`. Returns a cleanup that stops it. Safe to call more
 * than once: a second call while one is running returns a no-op cleanup.
 */
export function initSmoothScroll(win: Window = window): () => void {
  if (win.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  const flag = win as Window & { __bdsSmoothScroll?: boolean };
  if (flag.__bdsSmoothScroll) return () => {};
  flag.__bdsSmoothScroll = true;

  const doc = win.document.documentElement;
  const max = () => Math.max(0, doc.scrollHeight - win.innerHeight);
  let target = win.scrollY;
  let lastSet = win.scrollY;
  let frame = 0;

  const tick = () => {
    frame = 0;
    // Something else moved the page mid-animation (keyboard, anchor, scrollbar): follow it.
    if (Math.abs(win.scrollY - lastSet) > EXTERNAL_PX) {
      target = win.scrollY;
      lastSet = win.scrollY;
      return;
    }
    // Step from the float the runtime last set, not `scrollY`: the browser rounds
    // `scrollY`, and a sub-pixel step from the rounded value would stall short of the target.
    const next = smoothScrollStep(lastSet, target);
    lastSet = next;
    win.scrollTo(0, next);
    if (next !== target) frame = win.requestAnimationFrame(tick);
  };

  const onWheel = (event: WheelEvent) => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey) return; // pinch-zoom / browser shortcuts
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    const direction = Math.sign(event.deltaY);
    if (direction === 0 || innerScroller(event.target as Element | null, direction, win)) return;
    const unit = event.deltaMode === 1 ? LINE_PX : event.deltaMode === 2 ? win.innerHeight : 1;
    // A wheel after an external move starts from where the page is now.
    if (!frame && Math.abs(win.scrollY - lastSet) > EXTERNAL_PX) target = win.scrollY;
    event.preventDefault();
    target = clampScrollTarget(target, event.deltaY * unit, max());
    if (!frame) frame = win.requestAnimationFrame(tick);
  };

  const onScroll = () => {
    // Idle and the page moved without us: keep the target in step so the next wheel starts here.
    if (!frame && Math.abs(win.scrollY - lastSet) > EXTERNAL_PX) {
      target = win.scrollY;
      lastSet = win.scrollY;
    }
  };

  win.addEventListener('wheel', onWheel, { passive: false });
  win.addEventListener('scroll', onScroll, { passive: true });
  return () => {
    win.removeEventListener('wheel', onWheel);
    win.removeEventListener('scroll', onScroll);
    if (frame) win.cancelAnimationFrame(frame);
    flag.__bdsSmoothScroll = false;
  };
}
