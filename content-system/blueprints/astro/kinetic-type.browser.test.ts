import { describe, it, expect, afterEach, vi } from 'vitest';
import kineticHtml from './__generated__/Hero--split-kinetic.html?raw';
import '../../../components/ui/Frame/Frame.css';
import '../react/BlockMedia.css';
import '../../../tokens/figma-tokens.css';
import '../../../tokens/animations.css';
import '../../../tokens/compat/bridge.css';
import '../react/BlockReveal.css';
import { initKineticType } from './kinetic-type';

/**
 * `reveal: kinetic` on the Astro rail (ADR-039 § B1, #3504), asserted in a real
 * layout: the headline is split at the lines the browser actually draws, each line
 * steps up the `--stagger-*` scale, the heading keeps its text once, and under
 * `prefers-reduced-motion: reduce` nothing splits and the animated properties read
 * the same at both ends of the scroll range.
 *
 * Mounts the generated `Hero--split-kinetic` in a narrow column between two tall
 * spacers so the headline wraps and the page has a real scroll range.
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

function mount(): { heading: HTMLElement; authored: string } {
  host = document.createElement('div');
  host.innerHTML = `<div style="height:1600px"></div><div style="max-width:360px">${kineticHtml}</div><div style="height:1600px"></div>`;
  document.body.appendChild(host);
  const heading = host.querySelector<HTMLElement>('.bds-block-reveal--kinetic h1')!;
  return { heading, authored: heading.innerHTML };
}

const lines = (heading: HTMLElement) => [...heading.querySelectorAll<HTMLElement>('.bds-block-reveal__line')];

async function frames() {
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

describe('reveal: kinetic — Astro rail', () => {
  it('is plain visible text before the runtime runs', () => {
    stubReducedMotion(false);
    const { heading } = mount();
    expect(lines(heading)).toHaveLength(0);
    expect(getComputedStyle(heading).opacity).toBe('1');
  });

  it('wraps each rendered line, in reading order, one stagger step apart', async () => {
    stubReducedMotion(false);
    const { heading } = mount();
    stop = initKineticType(host!);
    await vi.waitFor(() => expect(lines(heading).length).toBeGreaterThan(1));
    const spans = lines(heading);
    const tops = spans.map((span) => span.getBoundingClientRect().top);
    expect([...tops].sort((a, b) => a - b)).toEqual(tops);
    expect(new Set(tops).size).toBe(tops.length);
    expect(spans.map((span) => span.dataset.bdsKineticLine)).toEqual(spans.map((_, i) => String(Math.min(i + 1, 6))));
    // Held back until the heading is in view, then each line takes its own `--stagger-*` delay.
    expect(heading.hasAttribute('data-bds-kinetic-play')).toBe(false);
    heading.scrollIntoView({ block: 'center' });
    await vi.waitFor(() => expect(heading.hasAttribute('data-bds-kinetic-play')).toBe(true));
    const delays = spans.map((span) => parseFloat(getComputedStyle(span).animationDelay));
    expect(delays[0]).toBeLessThan(delays[delays.length - 1]);
    expect(getComputedStyle(spans[0]).animationName).toBe('bds-slide-up');
  });

  it('keeps the heading text once, so it has one accessible name', async () => {
    stubReducedMotion(false);
    const { heading } = mount();
    const authored = heading.textContent;
    stop = initKineticType(host!);
    await vi.waitFor(() => expect(lines(heading).length).toBeGreaterThan(1));
    expect(heading.textContent).toBe(authored);
    expect(heading.querySelector('[aria-hidden], [aria-label]')).toBeNull();
  });

  it('restores the heading as authored on cleanup', async () => {
    stubReducedMotion(false);
    const { heading, authored } = mount();
    stop = initKineticType(host!);
    await vi.waitFor(() => expect(lines(heading).length).toBeGreaterThan(1));
    stop();
    stop = null;
    expect(heading.innerHTML).toBe(authored);
  });

  it('does not split under reduced motion, and reads the same at the top and bottom of the scroll range', async () => {
    stubReducedMotion(true);
    const { heading, authored } = mount();
    stop = initKineticType(host!);
    await frames();
    expect(lines(heading)).toHaveLength(0);
    expect(heading.innerHTML).toBe(authored);

    const animated = () => {
      const style = getComputedStyle(heading);
      return { opacity: style.opacity, transform: style.transform };
    };
    window.scrollTo(0, 0);
    await frames();
    const atTop = animated();
    window.scrollTo(0, document.documentElement.scrollHeight);
    await frames();
    const atBottom = animated();
    expect(atBottom).toEqual(atTop);
    expect(atBottom).toEqual({ opacity: '1', transform: 'none' });
  });
});
