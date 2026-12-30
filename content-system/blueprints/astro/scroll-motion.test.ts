import { describe, it, expect, afterEach, vi } from 'vitest';
import {
  COLLAGE_REVEAL_AT,
  MASK_OPEN_AT,
  MASK_START_INSET,
  ZOOM_MAX_SCALE,
  initScrollMotion,
  scrollMotionRegistry,
  PARALLAX_OVERSCAN,
  PARALLAX_RANGE,
  pinProgress,
  scrollMotionOffset,
  scrollProgress,
} from './scroll-motion';

describe('scrollProgress', () => {
  it('is 0 when the element top meets the viewport bottom, 1 when its bottom meets the top', () => {
    expect(scrollProgress({ top: 800, height: 400 }, 800)).toBe(0);
    expect(scrollProgress({ top: -400, height: 400 }, 800)).toBe(1);
  });
  it('clamps outside the range', () => {
    expect(scrollProgress({ top: 5000, height: 400 }, 800)).toBe(0);
    expect(scrollProgress({ top: -5000, height: 400 }, 800)).toBe(1);
  });
  it('is 0.5 at the midpoint', () => {
    expect(scrollProgress({ top: 200, height: 400 }, 800)).toBe(0.5);
  });
});

describe('pinProgress', () => {
  it('is 0 when the element top meets the viewport top, 1 when its bottom meets the viewport bottom', () => {
    expect(pinProgress({ top: 0, height: 2400 }, 800)).toBe(0);
    expect(pinProgress({ top: -1600, height: 2400 }, 800)).toBe(1);
    expect(pinProgress({ top: -800, height: 2400 }, 800)).toBe(0.5);
  });
  it('clamps before and after the pin', () => {
    expect(pinProgress({ top: 400, height: 2400 }, 800)).toBe(0);
    expect(pinProgress({ top: -5000, height: 2400 }, 800)).toBe(1);
  });
  it('is 0 for an element no taller than the viewport (it cannot pin)', () => {
    expect(pinProgress({ top: -100, height: 800 }, 800)).toBe(0);
    expect(pinProgress({ top: -100, height: 400 }, 800)).toBe(0);
  });
});

describe('pin-horizontal progress', () => {
  it('writes the pin progress through unchanged, 0 to 1', () => {
    expect(scrollMotionOffset('pin-horizontal', 0, 2400)).toBe(0);
    expect(scrollMotionOffset('pin-horizontal', 0.25, 2400)).toBe(0.25);
    expect(scrollMotionOffset('pin-horizontal', 1, 2400)).toBe(1);
  });
});

describe('collage reveal', () => {
  it('starts at 0, reaches 1 at COLLAGE_REVEAL_AT, and holds there', () => {
    expect(scrollMotionOffset('collage', 0, 2400)).toBe(0);
    expect(scrollMotionOffset('collage', COLLAGE_REVEAL_AT, 2400)).toBe(1);
    expect(scrollMotionOffset('collage', 0.8, 2400)).toBe(1);
    expect(scrollMotionOffset('collage', 1, 2400)).toBe(1);
  });

  it('eases out: past half way at half the reveal, and never decreasing', () => {
    expect(scrollMotionOffset('collage', COLLAGE_REVEAL_AT / 2, 2400)).toBeCloseTo(0.875, 5);
    let previous = -1;
    for (let p = 0; p <= 1; p += 0.05) {
      const value = scrollMotionOffset('collage', p, 2400);
      expect(value).toBeGreaterThanOrEqual(previous);
      previous = value;
    }
  });
});

describe('parallax offset', () => {
  it('travels from -range to +range of the frame height and rests at the midpoint', () => {
    expect(scrollMotionOffset('parallax', 0, 400)).toBeCloseTo(-PARALLAX_RANGE * 400);
    expect(scrollMotionOffset('parallax', 0.5, 400)).toBeCloseTo(0);
    expect(scrollMotionOffset('parallax', 1, 400)).toBeCloseTo(PARALLAX_RANGE * 400);
  });
  it('never travels further than the overscan covers (no empty edge)', () => {
    expect(PARALLAX_RANGE).toBeLessThan(PARALLAX_OVERSCAN);
  });
  it('is 0 for an unknown value', () => {
    expect(scrollMotionOffset('nope', 1, 400)).toBe(0);
  });
});

describe('zoom scale', () => {
  it('rests at 1, reaches ZOOM_MAX_SCALE at the end, never below 1', () => {
    expect(scrollMotionOffset('zoom', 0, 400)).toBe(1);
    expect(scrollMotionOffset('zoom', 1, 400)).toBeCloseTo(ZOOM_MAX_SCALE);
    expect(scrollMotionOffset('zoom', 0.5, 400)).toBeGreaterThan(1);
  });
});

describe('mask-reveal inset', () => {
  it('starts at MASK_START_INSET, opens to 0 at MASK_OPEN_AT, and stays open', () => {
    expect(scrollMotionOffset('mask-reveal', 0, 400)).toBe(MASK_START_INSET);
    expect(scrollMotionOffset('mask-reveal', MASK_OPEN_AT / 2, 400)).toBeCloseTo(MASK_START_INSET / 2);
    expect(scrollMotionOffset('mask-reveal', MASK_OPEN_AT, 400)).toBe(0);
    expect(scrollMotionOffset('mask-reveal', 1, 400)).toBe(0);
  });
});

describe('registry: one scroll listener for every value', () => {
  // Node env: a minimal fake window/element, enough for the runtime's contract.
  const fakeEl = (value: string) =>
    ({
      dataset: { bdsScrollMotion: value },
      getBoundingClientRect: () => ({ top: 100, height: 400 }),
      style: { setProperty: vi.fn(), removeProperty: vi.fn() },
      setAttribute: vi.fn(),
      removeAttribute: vi.fn(),
    }) as unknown as HTMLElement;
  const fakeWin = () => {
    const add = vi.fn();
    const remove = vi.fn();
    const win = {
      innerHeight: 800,
      matchMedia: () => ({ matches: false }),
      addEventListener: add,
      removeEventListener: remove,
      requestAnimationFrame: vi.fn(() => 1),
      cancelAnimationFrame: vi.fn(),
    } as unknown as Window;
    return { win, add, remove };
  };
  const rootOf = (els: HTMLElement[]) => ({ querySelectorAll: () => els }) as unknown as ParentNode;
  const scrollCalls = (fn: ReturnType<typeof vi.fn>) => fn.mock.calls.filter(([type]) => type === 'scroll');
  const stops: Array<() => void> = [];
  afterEach(() => stops.splice(0).forEach((s) => s()));

  it('attaches a single scroll listener however many elements and values run', () => {
    const { win, add } = fakeWin();
    const els = [fakeEl('parallax'), fakeEl('zoom'), fakeEl('mask-reveal')];
    stops.push(initScrollMotion(rootOf(els), win));
    stops.push(initScrollMotion(rootOf(els), win)); // a second init must not add another
    expect(scrollCalls(add)).toHaveLength(1);
    expect(scrollMotionRegistry()).toEqual({ elements: 3, listeners: 1 });
  });

  it('detaches the listener when the last element stops', () => {
    const { win, remove } = fakeWin();
    const stop = initScrollMotion(rootOf([fakeEl('zoom')]), win);
    stop();
    expect(scrollMotionRegistry()).toEqual({ elements: 0, listeners: 0 });
    expect(scrollCalls(remove)).toHaveLength(1);
  });

  it('writes the zoom scale property for zoom and y for parallax', () => {
    const { win } = fakeWin();
    const z = fakeEl('zoom');
    const p = fakeEl('parallax');
    stops.push(initScrollMotion(rootOf([z, p]), win));
    expect((z.style.setProperty as ReturnType<typeof vi.fn>).mock.calls[0][0]).toBe('--bds-scroll-motion-scale');
    expect((p.style.setProperty as ReturnType<typeof vi.fn>).mock.calls[0][0]).toBe('--bds-scroll-motion-y');
  });

  it('writes the inset property, in %, for mask-reveal', () => {
    const { win } = fakeWin();
    const m = fakeEl('mask-reveal');
    stops.push(initScrollMotion(rootOf([m]), win));
    const [property, value] = (m.style.setProperty as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(property).toBe('--bds-scroll-motion-inset');
    expect(value).toMatch(/%$/);
  });

  it('writes the unitless progress property, from the pin progress, for pin-horizontal', () => {
    const { win } = fakeWin();
    const pin = {
      ...fakeEl('pin-horizontal'),
      dataset: { bdsScrollMotion: 'pin-horizontal' },
      // Top 800px above the viewport top, 2400px tall in an 800px viewport: half way.
      getBoundingClientRect: () => ({ top: -800, height: 2400 }),
      style: { setProperty: vi.fn(), removeProperty: vi.fn() },
      setAttribute: vi.fn(),
      removeAttribute: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    } as unknown as HTMLElement;
    const stop = initScrollMotion(rootOf([pin]), win);
    const [property, value] = (pin.style.setProperty as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(property).toBe('--bds-scroll-motion-x');
    expect(value).toBe('0.5');
    expect((pin.addEventListener as ReturnType<typeof vi.fn>).mock.calls[0][0]).toBe('focusin');
    stop();
    expect((pin.removeEventListener as ReturnType<typeof vi.fn>).mock.calls[0][0]).toBe('focusin');
  });

  it('writes the unitless reveal property, from the pin progress, for collage', () => {
    const { win } = fakeWin();
    const collage = {
      ...fakeEl('collage'),
      dataset: { bdsScrollMotion: 'collage' },
      // Top 800px above the viewport top, 2400px tall in an 800px viewport: half way
      // through the pin, past COLLAGE_REVEAL_AT's share of it.
      getBoundingClientRect: () => ({ top: -800, height: 2400 }),
      style: { setProperty: vi.fn(), removeProperty: vi.fn() },
      setAttribute: vi.fn(),
      removeAttribute: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    } as unknown as HTMLElement;
    stops.push(initScrollMotion(rootOf([collage]), win));
    const [property, value] = (collage.style.setProperty as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(property).toBe('--bds-scroll-motion-reveal');
    expect(Number(value)).toBeCloseTo(1 - (1 - 0.5 / COLLAGE_REVEAL_AT) ** 3, 6);
  });
});
