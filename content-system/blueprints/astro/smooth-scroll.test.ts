import { describe, it, expect } from 'vitest';
import { SMOOTH_SCROLL_EASE, clampScrollTarget, smoothScrollStep } from './smooth-scroll';

describe('smoothScrollStep', () => {
  it('moves a fixed share of the remaining distance', () => {
    expect(smoothScrollStep(0, 100)).toBeCloseTo(100 * SMOOTH_SCROLL_EASE);
    expect(smoothScrollStep(100, 0)).toBeCloseTo(100 - 100 * SMOOTH_SCROLL_EASE);
  });

  it('snaps to the target when close, and reaches it', () => {
    expect(smoothScrollStep(99.8, 100)).toBe(100);
    let pos = 0;
    for (let i = 0; i < 200 && pos !== 500; i++) pos = smoothScrollStep(pos, 500);
    expect(pos).toBe(500);
  });
});

describe('clampScrollTarget', () => {
  it('adds the delta inside the range and clamps at both ends', () => {
    expect(clampScrollTarget(100, 50, 1000)).toBe(150);
    expect(clampScrollTarget(990, 50, 1000)).toBe(1000);
    expect(clampScrollTarget(10, -50, 1000)).toBe(0);
  });
});
