import { describe, expect, it } from 'vitest';
import { parseBlocks, rawToken, resolveToken, tidy } from './token-css';

const blocks = parseBlocks(`
  /* a comment { with a brace } */
  :root { --a: 4px; --b: var(--a); --c: var(--b); }
  [data-mode-x="on"] { --a: 8px; }
  @media (width < 768px) { [data-mode-x="on"] { --a: 99px; } }
  .theme { --b: var(--a); }
`);

describe('parseBlocks', () => {
  it('reads top-level blocks and skips at-rules and comments', () => {
    expect(blocks.map((b) => b.selector)).toEqual([':root', '[data-mode-x="on"]', '.theme']);
  });
});

describe('resolveToken', () => {
  it('follows a var() chain', () => {
    expect(resolveToken('--c', [':root'], blocks)).toBe('4px');
  });
  it('lets a later selector override, down the whole chain', () => {
    expect(resolveToken('--c', [':root', '[data-mode-x="on"]'], blocks)).toBe('8px');
  });
  it('throws on a token no selector declares', () => {
    expect(() => resolveToken('--missing', [':root'], blocks)).toThrow(/--missing/);
  });
  it('reads one hop with rawToken', () => {
    expect(rawToken('--b', [':root'], blocks)).toBe('--a');
  });
});

describe('tidy', () => {
  it('rounds generator float noise and leaves clean values alone', () => {
    expect(tidy('25.299999237060547px')).toBe('25.3px');
    expect(tidy('0.5px')).toBe('0.5px');
  });
});
