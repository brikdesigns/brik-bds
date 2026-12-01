import { describe, it, expect } from 'vitest';

import * as bcs from '../index';
import {
  IMAGERY_TYPE_VALUES,
  IMAGERY_TYPE_DESCRIPTIONS,
  isImageryType,
  PHOTOGRAPHY_SOURCE_VALUES,
  PHOTOGRAPHY_SOURCE_DESCRIPTIONS,
  isPhotographySource,
  ILLUSTRATION_SOURCE_VALUES,
  ILLUSTRATION_SOURCE_DESCRIPTIONS,
  isIllustrationSource,
  ILLUSTRATION_STYLE_VALUES,
  ILLUSTRATION_STYLE_DESCRIPTIONS,
  isIllustrationStyle,
  IMAGERY_DIMENSION_VALUES,
  IMAGERY_DIMENSION_DESCRIPTIONS,
  isImageryDimension,
  ICON_SOURCE_VALUES,
  ICON_SOURCE_DESCRIPTIONS,
  isIconSource,
  ICON_STYLE_VALUES,
  ICON_STYLE_DESCRIPTIONS,
  isIconStyle,
} from './imagery';

const VOCABS = [
  ['IMAGERY_TYPE', IMAGERY_TYPE_VALUES, IMAGERY_TYPE_DESCRIPTIONS, isImageryType],
  ['PHOTOGRAPHY_SOURCE', PHOTOGRAPHY_SOURCE_VALUES, PHOTOGRAPHY_SOURCE_DESCRIPTIONS, isPhotographySource],
  ['ILLUSTRATION_SOURCE', ILLUSTRATION_SOURCE_VALUES, ILLUSTRATION_SOURCE_DESCRIPTIONS, isIllustrationSource],
  ['ILLUSTRATION_STYLE', ILLUSTRATION_STYLE_VALUES, ILLUSTRATION_STYLE_DESCRIPTIONS, isIllustrationStyle],
  ['IMAGERY_DIMENSION', IMAGERY_DIMENSION_VALUES, IMAGERY_DIMENSION_DESCRIPTIONS, isImageryDimension],
  ['ICON_SOURCE', ICON_SOURCE_VALUES, ICON_SOURCE_DESCRIPTIONS, isIconSource],
  ['ICON_STYLE', ICON_STYLE_VALUES, ICON_STYLE_DESCRIPTIONS, isIconStyle],
] as const;

describe('imagery vocabularies', () => {
  describe.each(VOCABS)('%s', (name, values, descriptions, guard) => {
    it('has unique kebab-case values', () => {
      expect(new Set(values).size).toBe(values.length);
      for (const v of values) expect(v).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    });

    it('describes exactly its values', () => {
      expect(Object.keys(descriptions).sort()).toEqual([...values].sort());
      for (const v of values) expect((descriptions as Record<string, string>)[v].length).toBeGreaterThan(0);
    });

    it('guards members and rejects others', () => {
      for (const v of values) expect((guard as (s: string) => boolean)(v)).toBe(true);
      expect((guard as (s: string) => boolean)('not-a-value')).toBe(false);
    });

    it('is exported from the content-system entry', () => {
      expect((bcs as Record<string, unknown>)[`${name}_VALUES`]).toBe(values);
      expect((bcs as Record<string, unknown>)[`${name}_DESCRIPTIONS`]).toBe(descriptions);
    });
  });

  // Brik's AI-imagery policy bans AI-generated photorealistic images presented
  // as photos (brik-client-portal#7581). AI generation belongs to illustration.
  it('offers no AI source for photography', () => {
    for (const v of PHOTOGRAPHY_SOURCE_VALUES) expect(v).not.toMatch(/ai|generat|recraft/);
    expect(ILLUSTRATION_SOURCE_VALUES).toContain('ai-generated');
  });
});
