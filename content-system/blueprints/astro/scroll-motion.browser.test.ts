import { describe, it, expect, afterEach } from 'vitest';
import { page } from 'vitest/browser';
import pinHtml from './__generated__/Features--alternating-split-pin.html?raw';
import './__generated__/Features.css';
import collageHtml from './__generated__/Cta--default-collage.html?raw';
import './__generated__/Cta.css';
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

describe('scrollMotion: collage — Cta default, Astro rail', () => {
  const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  // End positions (% of the stage), in photo order — the literal per-photo rules in Cta.css.
  const END = [
    [13, 24],
    [87, 22],
    [9, 54],
    [91, 56],
    [26, 76],
    [74, 76],
  ];

  function mountCollage() {
    host = document.createElement('div');
    host.innerHTML = `<div style="height:1600px"></div>${collageHtml}<div style="height:1600px"></div>`;
    document.body.appendChild(host);
    const collage = host.querySelector<HTMLElement>('[data-bds-scroll-motion="collage"]')!;
    const stage = collage.querySelector<HTMLElement>('.bds-cta__stage')!;
    const message = collage.querySelector<HTMLElement>('.bds-cta__message')!;
    const photos = Array.from(collage.querySelectorAll<HTMLElement>('.bds-cta__photo'));
    return { collage, stage, message, photos };
  }

  /** Scrolls so the pin's progress is `p` (0 = its top at the viewport top, 1 = the stage lets go). */
  async function scrollToPin(collage: HTMLElement, stage: HTMLElement, p: number) {
    const rect = collage.getBoundingClientRect();
    window.scrollTo(0, window.scrollY + rect.top + p * (rect.height - stage.getBoundingClientRect().height));
    await nextFrame();
  }

  const centre = (el: Element) => {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };

  it('starts every photo at the centre of the stage, hidden behind the message', async () => {
    await page.viewport(1280, 800);
    stubReducedMotion(false);
    const { collage, stage, photos } = mountCollage();
    stop = initScrollMotion(host!);
    expect(collage.hasAttribute('data-bds-scroll-motion-active')).toBe(true);
    expect(photos).toHaveLength(6);
    expect(collage.getBoundingClientRect().height).toBeCloseTo(3 * window.innerHeight, 0);

    await scrollToPin(collage, stage, 0);
    const s = centre(stage);
    for (const [i, photo] of photos.entries()) {
      const c = centre(photo);
      expect(Math.abs(c.x - s.x), `photo ${i + 1} x`).toBeLessThan(1);
      expect(Math.abs(c.y - s.y), `photo ${i + 1} y`).toBeLessThan(1);
      expect(Number(getComputedStyle(photo).opacity), `photo ${i + 1} opacity`).toBeLessThan(0.01);
    }
  });

  it('lands every photo at its end position, fully shown, when the stage lets go', async () => {
    await page.viewport(1280, 800);
    stubReducedMotion(false);
    const { collage, stage, photos } = mountCollage();
    stop = initScrollMotion(host!);

    await scrollToPin(collage, stage, 1);
    const st = stage.getBoundingClientRect();
    // The stage is still stuck to the viewport top at the release point.
    expect(st.top).toBeCloseTo(0, 0);
    expect(Number(collage.style.getPropertyValue('--bds-scroll-motion-reveal'))).toBeCloseTo(1, 5);
    for (const [i, photo] of photos.entries()) {
      const [x, y] = END[i];
      const c = centre(photo);
      expect(Math.abs(c.x - (st.left + (x / 100) * st.width)), `photo ${i + 1} x`).toBeLessThan(1);
      expect(Math.abs(c.y - (st.top + (y / 100) * st.height)), `photo ${i + 1} y`).toBeLessThan(1);
      expect(Number(getComputedStyle(photo).opacity), `photo ${i + 1} opacity`).toBeCloseTo(1, 5);
    }
  });

  it('reads as a static photo grid under the message under reduced motion: no pin, no flight', async () => {
    await page.viewport(1280, 800);
    stubReducedMotion(true);
    const { collage, message, photos } = mountCollage();
    stop = initScrollMotion(host!);
    expect(collage.hasAttribute('data-bds-scroll-motion-active')).toBe(false);
    expect(collage.getBoundingClientRect().height).toBeLessThan(window.innerHeight * 3 - 1);
    const below = message.getBoundingClientRect().bottom;
    for (const photo of photos) {
      expect(getComputedStyle(photo).transform).toBe('none');
      expect(getComputedStyle(photo).opacity).toBe('1');
      expect(photo.getBoundingClientRect().top).toBeGreaterThanOrEqual(below);
    }
    // Three to a row from the tablet rung up.
    const tops = photos.map((photo) => Math.round(photo.getBoundingClientRect().top));
    expect(new Set(tops).size).toBe(2);
    // The CTA stays reachable.
    expect(message.querySelector('a')!.getAttribute('href')).toBe('#contact');
  });

  it('reads as the static grid below the tablet rung, even with the runtime running', async () => {
    await page.viewport(600, 800);
    stubReducedMotion(false);
    const { collage, message, photos } = mountCollage();
    stop = initScrollMotion(host!);
    expect(collage.hasAttribute('data-bds-scroll-motion-active')).toBe(true);
    expect(collage.getBoundingClientRect().height).toBeLessThan(window.innerHeight * 3 - 1);
    const below = message.getBoundingClientRect().bottom;
    for (const photo of photos) {
      expect(getComputedStyle(photo).transform).toBe('none');
      expect(photo.getBoundingClientRect().top).toBeGreaterThanOrEqual(below);
    }
    // Two to a row on a phone.
    const tops = photos.map((photo) => Math.round(photo.getBoundingClientRect().top));
    expect(new Set(tops).size).toBe(3);
  });
});
