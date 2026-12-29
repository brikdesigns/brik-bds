import { describe, expect, it } from 'vitest';
import { headingAccentAttribute, parseHeadingAccent, plainText } from './heading-accent';
import css from '../section-shell.css?raw';

describe('parseHeadingAccent', () => {
  it('returns one plain segment when there is no marker', () => {
    expect(parseHeadingAccent('Plain heading')).toEqual([{ text: 'Plain heading', accent: false }]);
  });

  it('splits an accented word out of the surrounding text', () => {
    expect(parseHeadingAccent('Care that *feels* human')).toEqual([
      { text: 'Care that ', accent: false },
      { text: 'feels', accent: true },
      { text: ' human', accent: false },
    ]);
  });

  it('handles an accent at the start, the end, and several in one heading', () => {
    expect(parseHeadingAccent('*Hello* world *again*')).toEqual([
      { text: 'Hello', accent: true },
      { text: ' world ', accent: false },
      { text: 'again', accent: true },
    ]);
  });

  it('accepts a multi-word accent', () => {
    expect(parseHeadingAccent('A *very good* day')).toEqual([
      { text: 'A ', accent: false },
      { text: 'very good', accent: true },
      { text: ' day', accent: false },
    ]);
  });

  it('keeps a lone star literal', () => {
    expect(parseHeadingAccent('5* rated')).toEqual([{ text: '5* rated', accent: false }]);
    expect(parseHeadingAccent('Rated 5* by 4* fans')).toEqual([
      { text: 'Rated 5* by 4* fans', accent: false },
    ]);
  });

  it('keeps a double star literal', () => {
    expect(parseHeadingAccent('**bold** claim')).toEqual([{ text: '**bold** claim', accent: false }]);
  });

  it('keeps an empty or space-padded pair literal', () => {
    expect(parseHeadingAccent('a ** b')).toEqual([{ text: 'a ** b', accent: false }]);
    expect(parseHeadingAccent('a * b * c')).toEqual([{ text: 'a * b * c', accent: false }]);
  });

  it('never turns markup into anything but text', () => {
    expect(parseHeadingAccent('*<b>x</b>*')).toEqual([{ text: '<b>x</b>', accent: true }]);
  });

  it('returns no segments for an empty heading', () => {
    expect(parseHeadingAccent('')).toEqual([]);
  });
});

describe('plainText', () => {
  it('strips accent markers and leaves literal stars', () => {
    expect(plainText('Care that *feels* human')).toBe('Care that feels human');
    expect(plainText('5* rated')).toBe('5* rated');
    expect(plainText('**x**')).toBe('**x**');
  });
});

describe('headingAccentAttribute', () => {
  it('stamps nothing for the italic default so output stays byte-identical', () => {
    expect(headingAccentAttribute({})).toBeUndefined();
    expect(headingAccentAttribute({ headingAccent: 'italic' })).toBeUndefined();
  });

  it('stamps color and both', () => {
    expect(headingAccentAttribute({ headingAccent: 'color' })).toBe('color');
    expect(headingAccentAttribute({ headingAccent: 'both' })).toBe('both');
  });
});

describe('heading-accent CSS contract (section-shell.css)', () => {
  it('keeps the italic display default when no hook is set', () => {
    expect(css).toContain('var(--bds-blueprint-section-accent-font-family, var(--bds-font-family-display))');
    expect(css).toContain('var(--bds-blueprint-section-accent-font-style, italic)');
    expect(css).toContain('var(--bds-blueprint-section-accent-color, inherit)');
  });

  it('color is upright brand text; both keeps the italic', () => {
    const color = css.match(/\[data-heading-accent="color"\]\s*\{([^}]*)\}/)?.[1] ?? '';
    expect(color).toContain('font-style: normal');
    expect(color).toContain('var(--bds-text-brand-primary)');
    const both = css.match(/\[data-heading-accent="both"\]\s*\{([^}]*)\}/)?.[1] ?? '';
    expect(both).toContain('var(--bds-text-brand-primary)');
    expect(both).not.toContain('font-style');
  });

  it('inverse and brand bands fall back to italic with no brand colour', () => {
    const band = css.match(/:is\(\[data-surface="inverse"\], \[data-surface="brand"\]\)\s*\{([^}]*)\}/)?.[1] ?? '';
    expect(band).toContain('font-style: italic');
    expect(band).toContain('accent-color: inherit');
  });
});
