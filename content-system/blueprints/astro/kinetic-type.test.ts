import { describe, it, expect } from 'vitest';
import { KINETIC_MAX_STEP, lineSteps } from './kinetic-type';

describe('lineSteps', () => {
  it('numbers lines from 1 in reading order, whatever order the tops arrive in', () => {
    expect(lineSteps([40, 0, 20, 0])).toEqual([3, 1, 2, 1]);
  });
  it('treats tops within half a line height as one line', () => {
    expect(lineSteps([100, 101, 140], 20)).toEqual([1, 1, 2]);
  });
  it('caps at the last --stagger-* step', () => {
    const tops = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => n * 100);
    expect(lineSteps(tops)[tops.length - 1]).toBe(KINETIC_MAX_STEP);
    expect(KINETIC_MAX_STEP).toBe(6);
  });
});

// Splitting needs real layout, so it is asserted in kinetic-type.browser.test.ts.
