import { describe, expect, it } from 'vitest';
import { parseHeadingAccent, plainText } from './heading-accent';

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
