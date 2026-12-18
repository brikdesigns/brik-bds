/**
 * Tests for the path = name rule in scripts/lib/tokens-studio-compose.cjs (#3278).
 *
 * A token name is its Figma variable path (tokens/naming-grammar.json `body`).
 * The generator adds no collection segment, so a rootless set outside
 * `body.legacyCollectionWrap` MUST throw. The negative controls: a legacy
 * collection still wraps, and a set that carries its own path passes through.
 */
import { createRequire } from 'node:module';
import { describe, it, expect } from 'vitest';

const require = createRequire(import.meta.url);
const { flattenTokensStudio } = require('./lib/tokens-studio-compose.cjs');

const leaf = (value) => ({ $type: 'string', $value: value });

describe('flattenTokensStudio — path = name (#3278)', () => {
  it('throws on a rootless set outside the legacy list', () => {
    expect(() => flattenTokensStudio({ 'motion/default': { out: leaf('linear') } }))
      .toThrow(/has variables at its root/);
  });

  it('emits a set that carries its own path without adding the collection', () => {
    const out = flattenTokensStudio({ 'motion/default': { ease: { out: leaf('linear') } } });
    expect(out.ease.out.$value).toBe('linear');
    expect(out.motion).toBeUndefined();
  });

  it('still wraps a legacy collection under its name', () => {
    const out = flattenTokensStudio({ 'border-width/default': { sm: leaf('1px') } });
    expect(out['border-width'].sm.$value).toBe('1px');
  });
});

describe('Brand Kit {axis}/value sets (ADR-051 § 6, #3587)', () => {
  const { mergeLibraries } = require('./lib/tokens-studio-compose.cjs');
  const alias = (ref) => ({ $type: 'number', $value: ref });
  const foundations = {
    'border-radius/soft': { sm: alias('{border-radius.200}'), md: alias('{border-radius.400}') },
    'border-radius/sharp': { sm: alias('{border-radius.100}'), md: alias('{border-radius.200}') },
    'spacing/default': { padding: { sm: alias('{space.200}'), md: alias('{space.400}') } },
  };
  const brandKit = {
    'border-radius/value': { md: alias('{radius.0}') },
    'spacing/value': { padding: { md: alias('{space.600}') } },
  };

  it('keeps a brand axis set apart from the Foundations mode sets', () => {
    const { merged, mergedOrder } = mergeLibraries(foundations, brandKit);
    expect(merged['border-radius/soft']).toEqual(foundations['border-radius/soft']);
    expect(merged['border-radius/value']).toEqual(brandKit['border-radius/value']);
    expect(mergedOrder).toContain('border-radius/value');
  });

  it('flattens the brand value over the selected mode', () => {
    const { merged } = mergeLibraries(foundations, brandKit);
    const out = flattenTokensStudio(merged);
    expect(out['border-radius'].md.$value).toBe('{radius.0}');
  });

  it('overrides only the names the brand set carries', () => {
    const { merged } = mergeLibraries(foundations, brandKit);
    const out = flattenTokensStudio(merged);
    expect(out['border-radius'].sm.$value).toBe('{border-radius.200}');
    expect(out.padding.md.$value).toBe('{space.600}');
    expect(out.padding.sm.$value).toBe('{space.200}');
  });

  it('follows the picked mode for names the brand set omits', () => {
    const { merged } = mergeLibraries(foundations, brandKit);
    const out = flattenTokensStudio(merged, { modes: { 'border-radius': 'sharp' } });
    expect(out['border-radius'].sm.$value).toBe('{border-radius.100}');
    expect(out['border-radius'].md.$value).toBe('{radius.0}');
  });

  it('without a brand set, flatten is unchanged', () => {
    const out = flattenTokensStudio(foundations);
    expect(out['border-radius'].md.$value).toBe('{border-radius.400}');
  });
});
