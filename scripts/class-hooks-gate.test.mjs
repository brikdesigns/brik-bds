import { spawnSync } from 'node:child_process';
import { mkdtempSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { mappedOldHooks, removedHooks, staleReferences, unmappedRemovals } from './class-hooks-gate.mjs';

// brikdesigns#688: bds 0.122.1 renamed .bp-hero-img-card -> .bds-hero__media-card.
const OLD = ['bds-hero', 'bp-hero-img-card', 'bds-btn'];
const NEW = ['bds-hero', 'bds-hero__media-card', 'bds-btn'];

describe('release check', () => {
  it('flags a rename with no CHANGELOG mapping', () => {
    expect(removedHooks(OLD, NEW)).toEqual(['bp-hero-img-card']);
    expect(unmappedRemovals(OLD, NEW, '## Unreleased\n\nNothing.\n')).toEqual(['bp-hero-img-card']);
  });

  it('passes once the old -> new table row exists', () => {
    const changelog = '| Old class hook | New class hook |\n|---|---|\n| `.bp-hero-img-card` | `.bds-hero__media-card` |\n';
    expect(unmappedRemovals(OLD, NEW, changelog)).toEqual([]);
  });

  it('only counts the old (first) column as a mapping', () => {
    expect([...mappedOldHooks('| `.bds-a` | `.bds-b` |')]).toEqual(['bds-a']);
  });

  it('accepts a mapping row written without the leading dot', () => {
    expect([...mappedOldHooks('| `bds-service-tag--icon` | `bds-service-tag--variant-icon` | x |')]).toEqual(['bds-service-tag--icon']);
  });

  it('does not treat prose as a mapping', () => {
    expect(unmappedRemovals(OLD, NEW, 'renamed `.bp-hero-img-card` to `.bds-hero__media-card`')).toEqual(['bp-hero-img-card']);
  });
});

describe('consumer check', () => {
  it('flags the stale #688 selector with file and line', () => {
    const css = ':root {}\n.dark .bp-hero-img-card { color: red; }\n.bds-hero { }\n';
    expect(staleReferences(NEW, [{ path: 'globals.css', text: css }])).toEqual([
      { file: 'globals.css', line: 2, hook: 'bp-hero-img-card' },
    ]);
  });

  it('matches whole class names, not prefixes', () => {
    expect(staleReferences(NEW, [{ path: 'a.css', text: '.bds-hero--wide { }' }])).toEqual([
      { file: 'a.css', line: 1, hook: 'bds-hero--wide' },
    ]);
  });

  it('ignores selectors named in comments and keeps line numbers', () => {
    const css = '/* .bp-hero-img-card was\n   deleted */\n.bp-old { }';
    expect(staleReferences(NEW, [{ path: 'a.css', text: css }])).toEqual([
      { file: 'a.css', line: 3, hook: 'bp-old' },
    ]);
  });

  it('is clean when every reference is shipped', () => {
    expect(staleReferences(NEW, [{ path: 'a.css', text: '.bds-hero .bds-btn { }' }])).toEqual([]);
  });
});

describe('bin', () => {
  // npm installs the bin as a symlink in node_modules/.bin; run through it, the
  // gate must still execute and fail on a stale reference, not exit 0 silently.
  it('runs and fails when invoked through a symlink', () => {
    const dir = mkdtempSync(join(tmpdir(), 'class-hooks-gate-'));
    writeFileSync(join(dir, 'manifest.json'), JSON.stringify(NEW));
    writeFileSync(join(dir, 'a.css'), '.bp-hero-img-card { }\n');
    const bin = join(dir, 'class-hooks-gate');
    symlinkSync(fileURLToPath(new URL('./class-hooks-gate.mjs', import.meta.url)), bin);
    const run = spawnSync(process.execPath, [bin, 'consumer', join(dir, 'a.css'), '--manifest', join(dir, 'manifest.json')], { encoding: 'utf8' });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('.bp-hero-img-card');
  });
});
