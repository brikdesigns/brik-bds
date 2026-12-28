// Reads the token files so a docs page renders a value instead of copying it
// (ADR-052 § 2). Server only: it reads `tokens/*.css` from disk at build time.
//
// A block is one top-level rule (`:root`, `[data-mode-radius="sharp"]`,
// `.theme-brand-brik`). `@media` and other at-rules are skipped whole, so the
// mobile typography overrides never leak into a desktop value.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export type TokenBlock = { selector: string; decls: Map<string, string> };

// process.cwd() is docs-site/ in local and Netlify builds (as in atmosphere-preview.tsx).
const tokensDir = join(/* turbopackIgnore: true */ process.cwd(), '..', 'tokens');

/** Strip comments, then split the top level into `selector { decls }` blocks. */
export function parseBlocks(css: string): TokenBlock[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const blocks: TokenBlock[] = [];
  let depth = 0;
  let start = 0;
  let selector = '';
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '{') {
      if (depth === 0) {
        selector = text.slice(start, i).trim();
        start = i + 1;
      }
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        if (!selector.startsWith('@')) blocks.push({ selector, decls: parseDecls(text.slice(start, i)) });
        start = i + 1;
      }
    }
  }
  return blocks;
}

function parseDecls(body: string): Map<string, string> {
  const decls = new Map<string, string>();
  for (const [, name, value] of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    decls.set(name, value.trim().replace(/\s+/g, ' '));
  }
  return decls;
}

let cache: TokenBlock[] | undefined;

/** Every top-level block of `tokens/*.css`, the Figma-generated files first. */
export function tokenBlocks(): TokenBlock[] {
  if (cache) return cache;
  const files = readdirSync(tokensDir)
    .filter((f) => f.endsWith('.css'))
    .sort((a, b) => Number(b.startsWith('figma-tokens')) - Number(a.startsWith('figma-tokens')) || a.localeCompare(b));
  cache = files.flatMap((f) => parseBlocks(readFileSync(join(tokensDir, f), 'utf8')));
  return cache;
}

/** The raw value `name` has in one selector's blocks, or undefined. */
export function declared(selector: string, name: string, blocks = tokenBlocks()): string | undefined {
  let found: string | undefined;
  for (const block of blocks) {
    if (block.selector === selector && block.decls.has(name)) found = block.decls.get(name);
  }
  return found;
}

/**
 * The value `name` takes under `selectors` (later selectors override earlier
 * ones, as the cascade does), with every `var(--x)` replaced by its own value.
 * Throws when the token is declared nowhere: a page naming a token that does
 * not exist fails the build.
 */
export function resolveToken(name: string, selectors: string[] = [':root'], blocks = tokenBlocks()): string {
  const lookup = (token: string, seen: string[]): string => {
    if (seen.includes(token)) throw new Error(`token cycle: ${[...seen, token].join(' -> ')}`);
    let raw: string | undefined;
    for (const selector of selectors) raw = declared(selector, token, blocks) ?? raw;
    if (raw === undefined) throw new Error(`token ${token} is declared in none of: ${selectors.join(', ')}`);
    return raw.replace(/var\(\s*(--[\w-]+)\s*(?:,[^)]*)?\)/g, (_, inner: string) => lookup(inner, [...seen, token]));
  };
  return lookup(name, []);
}

/** The value as declared under `selectors`, one hop: `var(--x)` reads as `--x`. */
export function rawToken(name: string, selectors: string[] = [':root'], blocks = tokenBlocks()): string {
  let raw: string | undefined;
  for (const selector of selectors) raw = declared(selector, name, blocks) ?? raw;
  if (raw === undefined) throw new Error(`token ${name} is declared in none of: ${selectors.join(', ')}`);
  return raw.replace(/^var\(\s*(--[\w-]+)\s*\)$/, '$1');
}

/** Round float noise the generator leaves in a length (`25.299999237060547px` reads `25.3px`). */
export function tidy(value: string): string {
  return value.replace(/(\d+\.\d{3,})(px|rem|em|%)/g, (_, n: string, unit: string) => `${Number(Number(n).toFixed(2))}${unit}`);
}
