import { describe, it, expect, afterEach } from 'vitest';
import { page } from 'vitest/browser';
import pinHtml from './__generated__/Features--alternating-split-pin.html?raw';
import './__generated__/Features.css';
import '../section-shell.css';
import parallaxHtml from './__generated__/Hero--split-parallax.html?raw';
import zoomHtml from './__generated__/Hero--split-zoom.html?raw';
import maskRevealHtml from './__generated__/Hero--split-mask-reveal.html?raw';
import '../../../components/ui/Frame/Frame.css';
import '../react/BlockMedia.css';
import '../react/ScrollMotion.css';
import { initScrollMotion } from './scroll-motion';

/**
 * `scrollMotion: parallax` on the Astro rail (ADR-039 § B1, #3501), asserted in a
 * real layout: the image never shows an empty edge at either end of the scroll
 * range, and under `prefers-reduced-motion: reduce` it reads the same at both.
 *
 * Mounts the generated `Hero--split-parallax` media column between two tall
 * spacers so the page has a real scroll range.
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

function mount(html: string = parallaxHtml): { media: HTMLElement; frame: HTMLElement; img: HTMLImageElement } {
  host = document.createElement('div');
  host.innerHTML = `<div style="height:1600px"></div>${html}<div style="height:1600px"></div>`;
  document.body.appendChild(host);
  const media = host.querySelector<HTMLElement>('[data-bds-scroll-motion]')!;
  const frame = media.querySelector<HTMLElement>('.bds-frame')!;
  const img = media.querySelector<HTMLImageElement>('img')!;
  return { media, frame, img };
}

/** Scrolls so the media's progress is `p` (0 = entering at the bottom, 1 = leaving at the top). */
async function scrollToProgress(media: HTMLElement, p: number) {
  const rect = media.getBoundingClientRect();
  const target = window.scrollY + rect.top - (window.innerHeight - p * (window.innerHeight + rect.height));
  window.scrollTo(0, Math.max(0, target));
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

afterEach(() => {
  stop?.();
  stop = null;
  host?.remove();
  host = null;
  window.matchMedia = originalMatchMedia;
  window.scrollTo(0, 0);
});

describe('scrollMotion: parallax — Astro rail', () => {
  it('shows no empty edge at either end of the scroll range', async () => {
    stubReducedMotion(false);
    const { media, frame, img } = mount();
    stop = initScrollMotion(host!);
    expect(media.hasAttribute('data-bds-scroll-motion-active')).toBe(true);

    for (const p of [0, 1]) {
      await scrollToProgress(media, p);
      const f = frame.getBoundingClientRect();
      const i = img.getBoundingClientRect();
      // The image rect (transform applied) must cover the clipping frame.
      expect(i.top, `top edge at progress ${p}`).toBeLessThanOrEqual(f.top + 0.5);
      expect(i.bottom, `bottom edge at progress ${p}`).toBeGreaterThanOrEqual(f.bottom - 0.5);
    }
  });

  it('moves the image opposite ends of its travel between the two ends', async () => {
    stubReducedMotion(false);
    const { media, img } = mount();
    stop = initScrollMotion(host!);
    await scrollToProgress(media, 0);
    const atStart = getComputedStyle(img).transform;
    await scrollToProgress(media, 1);
    const atEnd = getComputedStyle(img).transform;
    expect(atEnd).not.toBe(atStart);
  });

  it('reads the same at the top and bottom of the range under reduced motion', async () => {
    stubReducedMotion(true);
    const { media, img } = mount();
    stop = initScrollMotion(host!);
    expect(media.hasAttribute('data-bds-scroll-motion-active')).toBe(false);
    await scrollToProgress(media, 0);
    const atStart = getComputedStyle(img).transform;
    await scrollToProgress(media, 1);
    const atEnd = getComputedStyle(img).transform;
    expect(atEnd).toBe(atStart);
    expect(atEnd).toBe('none');
  });
});

describe('scrollMotion: zoom — Astro rail', () => {
  it('scales the image up between the ends of the range and never exposes an edge', async () => {
    stubReducedMotion(false);
    const { media, frame, img } = mount(zoomHtml);
    stop = initScrollMotion(host!);
    await scrollToProgress(media, 0);
    const atStart = getComputedStyle(img).transform;
    await scrollToProgress(media, 1);
    const atEnd = getComputedStyle(img).transform;
    expect(atEnd).not.toBe(atStart);
    const f = frame.getBoundingClientRect();
    const i = img.getBoundingClientRect();
    expect(i.top).toBeLessThanOrEqual(f.top + 0.5);
    expect(i.bottom).toBeGreaterThanOrEqual(f.bottom - 0.5);
  });

  it('reads the same at the top and bottom of the range under reduced motion', async () => {
    stubReducedMotion(true);
    const { media, img } = mount(zoomHtml);
    stop = initScrollMotion(host!);
    expect(media.hasAttribute('data-bds-scroll-motion-active')).toBe(false);
    await scrollToProgress(media, 0);
    const atStart = getComputedStyle(img).transform;
    await scrollToProgress(media, 1);
    const atEnd = getComputedStyle(img).transform;
    expect(atEnd).toBe(atStart);
    expect(atEnd).toBe('none');
  });
});

describe('scrollMotion: mask-reveal — Astro rail', () => {
  it('masks the image as it enters and uncovers it fully by mid-range', async () => {
    stubReducedMotion(false);
    const { media, img } = mount(maskRevealHtml);
    stop = initScrollMotion(host!);
    await scrollToProgress(media, 0.05);
    const entering = getComputedStyle(img).clipPath;
    expect(entering).toMatch(/^inset\(/);
    expect(entering).not.toMatch(/^inset\(0(px|%)?\)$/);
    await scrollToProgress(media, 0.6);
    expect(getComputedStyle(img).clipPath).toMatch(/^inset\(0(px|%)?\)$/);
  });

  it('reads the same at the top and bottom of the range under reduced motion, fully uncovered', async () => {
    stubReducedMotion(true);
    const { media, img } = mount(maskRevealHtml);
    stop = initScrollMotion(host!);
    expect(media.hasAttribute('data-bds-scroll-motion-active')).toBe(false);
    await scrollToProgress(media, 0);
    const atStart = getComputedStyle(img).clipPath;
    await scrollToProgress(media, 1);
    const atEnd = getComputedStyle(img).clipPath;
    expect(atEnd).toBe(atStart);
    expect(atEnd).toBe('none');
  });
});

describe('scrollMotion: pin-horizontal — Features alternating-split, Astro rail', () => {
  const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

  function mountPin() {
    host = document.createElement('div');
    host.innerHTML = `<div style="height:1600px"></div>${pinHtml}<div style="height:1600px"></div>`;
    document.body.appendChild(host);
    const pin = host.querySelector<HTMLElement>('[data-bds-scroll-motion="pin-horizontal"]')!;
    const panels = Array.from(pin.querySelectorAll<HTMLElement>('[data-bds-scroll-motion-panel]'));
    return { pin, panels };
  }

  /** Scrolls so the pin's progress is `p` (0 = its top at the viewport top, 1 = its bottom at the viewport bottom). */
  async function scrollToPin(pin: HTMLElement, p: number) {
    const rect = pin.getBoundingClientRect();
    window.scrollTo(0, window.scrollY + rect.top + p * (rect.height - window.innerHeight));
    await nextFrame();
  }

  it('pins one viewport per panel and slides the panels sideways from first to last', async () => {
    await page.viewport(1280, 800);
    stubReducedMotion(false);
    const { pin, panels } = mountPin();
    stop = initScrollMotion(host!);
    expect(pin.hasAttribute('data-bds-scroll-motion-active')).toBe(true);
    expect(panels).toHaveLength(3);
    expect(pin.getBoundingClientRect().height).toBeCloseTo(3 * window.innerHeight, 0);

    await scrollToPin(pin, 0);
    expect(panels[0].getBoundingClientRect().left).toBeCloseTo(0, 0);
    expect(panels[2].getBoundingClientRect().left).toBeGreaterThanOrEqual(window.innerWidth - 1);

    await scrollToPin(pin, 1);
    // The track stays stuck to the viewport top while the last panel slides into place.
    expect(pin.querySelector('.bds-features__grid')!.getBoundingClientRect().top).toBeCloseTo(0, 0);
    expect(panels[2].getBoundingClientRect().left).toBeCloseTo(0, 0);
    expect(panels[0].getBoundingClientRect().right).toBeLessThanOrEqual(1);
  });

  it('lands the last panel where the sticky track lets go, when the track is taller than innerHeight', async () => {
    // iPad Safari: CSS `100vh` is the large viewport, taller than `innerHeight`.
    // Stand in for it with a 1000px track in an 800px viewport.
    await page.viewport(1280, 800);
    stubReducedMotion(false);
    const { pin, panels } = mountPin();
    const style = document.createElement('style');
    style.textContent = `.bds-features__pin[data-bds-scroll-motion-active] { height: 3000px !important; }
      .bds-features__pin[data-bds-scroll-motion-active] .bds-features__grid,
      .bds-features__pin[data-bds-scroll-motion-active] .bds-features__item { height: 1000px !important; }`;
    host!.appendChild(style);
    stop = initScrollMotion(host!);
    // Scroll to the sticky release: the pin's top 2000px above the viewport top.
    window.scrollTo(0, window.scrollY + pin.getBoundingClientRect().top + 2000);
    await nextFrame();
    expect(pin.querySelector('.bds-features__grid')!.getBoundingClientRect().top).toBeCloseTo(0, 0);
    expect(panels[2].getBoundingClientRect().left).toBeCloseTo(0, 0);
  });

  it('scrolls an off-screen panel into view when keyboard focus lands in it', async () => {
    await page.viewport(1280, 800);
    stubReducedMotion(false);
    const { pin, panels } = mountPin();
    stop = initScrollMotion(host!);
    await scrollToPin(pin, 0);
    expect(panels[2].getBoundingClientRect().left).toBeGreaterThanOrEqual(window.innerWidth - 1);
    panels[2].querySelector<HTMLAnchorElement>('a')!.focus();
    await nextFrame();
    expect(panels[2].getBoundingClientRect().left).toBeCloseTo(0, 0);
  });

  it('reads as the plain split rows under reduced motion: no pin, no slide', async () => {
    await page.viewport(1280, 800);
    stubReducedMotion(true);
    const { pin, panels } = mountPin();
    stop = initScrollMotion(host!);
    expect(pin.hasAttribute('data-bds-scroll-motion-active')).toBe(false);
    expect(getComputedStyle(pin.querySelector('.bds-features__grid')!).transform).toBe('none');
    // Rows stack top to bottom, each inside the viewport's width.
    const [a, b] = panels.map((panel) => panel.getBoundingClientRect());
    expect(b.top).toBeGreaterThanOrEqual(a.bottom);
    expect(a.left).toBeGreaterThanOrEqual(0);
    expect(b.right).toBeLessThanOrEqual(window.innerWidth);
  });
});
