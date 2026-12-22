import { describe, it, expect, afterEach } from 'vitest';
import { userEvent } from 'vitest/browser';
import { initSmoothScroll } from './smooth-scroll';

/**
 * `ResolvedTheme.smoothScroll` on the Astro rail (ADR-039 § B3/B4, #3506), asserted
 * in a real layout with a real scroll range:
 *  - under `prefers-reduced-motion: reduce` the runtime does not start and a wheel
 *    event is left to the browser (native scrolling);
 *  - with the option on, wheel scrolling is eased, and keyboard scrolling and
 *    in-page anchor links land on the same position as with the option off.
 */

let host: HTMLDivElement | null = null;
let stop: (() => void) | null = null;
const originalMatchMedia = window.matchMedia;

function stubReducedMotion(reduce: boolean) {
  window.matchMedia = ((query: string) =>
    ({
      matches: query.includes('prefers-reduced-motion: reduce') ? reduce : false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as unknown as MediaQueryList) as typeof window.matchMedia;
}

function mount() {
  host = document.createElement('div');
  host.innerHTML = `
    <a id="jump" href="#section-b">Jump to B</a>
    <div style="height:1500px"></div>
    <h2 id="section-b" tabindex="-1">Section B</h2>
    <div style="height:3000px"></div>`;
  document.body.appendChild(host);
}

const frames = (n: number) =>
  new Promise<void>((resolve) => {
    const step = (left: number) => (left <= 0 ? resolve() : requestAnimationFrame(() => step(left - 1)));
    step(n);
  });

/** Resolves once `scrollY` has held still for 15 frames (cap ~3s). */
async function settle(): Promise<number> {
  let last = -1;
  let still = 0;
  for (let i = 0; i < 180 && still < 15; i++) {
    await frames(1);
    still = window.scrollY === last ? still + 1 : 0;
    last = window.scrollY;
  }
  return window.scrollY;
}

function wheel(deltaY: number): WheelEvent {
  const event = new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true });
  document.body.dispatchEvent(event);
  return event;
}

async function landings(): Promise<{ anchor: number; keyboard: number }> {
  window.scrollTo(0, 0);
  await settle();
  document.querySelector<HTMLAnchorElement>('#jump')!.click();
  const anchor = await settle();

  window.scrollTo(0, 0);
  await settle();
  (document.activeElement as HTMLElement | null)?.blur();
  await userEvent.keyboard('{PageDown}');
  const keyboard = await settle();
  return { anchor, keyboard };
}

afterEach(() => {
  stop?.();
  stop = null;
  host?.remove();
  host = null;
  window.matchMedia = originalMatchMedia;
  window.scrollTo(0, 0);
});

describe('smoothScroll — Astro rail', () => {
  it('under reduced motion the runtime does not start and a wheel event is left to the browser', () => {
    stubReducedMotion(true);
    mount();
    stop = initSmoothScroll();
    const event = wheel(300);
    expect(event.defaultPrevented).toBe(false);
  });

  it('with the option on, a wheel event is taken over and the page eases toward the target', async () => {
    stubReducedMotion(false);
    mount();
    stop = initSmoothScroll();
    const event = wheel(400);
    expect(event.defaultPrevented).toBe(true);
    await frames(2);
    const early = window.scrollY;
    expect(early).toBeGreaterThan(0);
    expect(early).toBeLessThan(400);
    expect(await settle()).toBe(400);
  });

  it('keyboard scrolling and anchor links land on the same position with the option on and off', async () => {
    stubReducedMotion(false);
    mount();
    const off = await landings();
    expect(off.anchor).toBeGreaterThan(1000);
    expect(off.keyboard).toBeGreaterThan(0);

    stop = initSmoothScroll();
    const on = await landings();
    expect(on.anchor).toBe(off.anchor);
    expect(on.keyboard).toBe(off.keyboard);
  });
});
