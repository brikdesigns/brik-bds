import { describe, it, expect } from 'vitest';
import {
  PARALLAX_OVERSCAN,
  PARALLAX_RANGE,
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
    expect(scrollMotionOffset('zoom', 1, 400)).toBe(0);
  });
});
