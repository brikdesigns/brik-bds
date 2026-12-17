#!/usr/bin/env node
/**
 * Class-hook gates over `dist/class-hooks.json` (brik-bds#1186).
 *
 *   release   BDS release check. Fails when a hook in the last published
 *             version's manifest is gone from this build and CHANGELOG.md has
 *             no `Old class hook` table row naming it.
 *               class-hooks-gate release [--changelog CHANGELOG.md] [--new dist/class-hooks.json]
 *   consumer  Consumer CI gate. Fails when consumer CSS references a `.bds-*` /
 *             `.bp-*` class the installed BDS no longer ships.
 *               class-hooks-gate consumer <css file|dir>... [--manifest node_modules/@brikdesigns/bds/dist/class-hooks.json]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HOOK_RE = /\.((?:bds|bp)-[a-z][a-z0-9_-]*)/g;
// CHANGELOG rows write the old hook with or without its leading dot (CHANGELOG.md:225 vs :411).
const CELL_HOOK_RE = /\.?((?:bds|bp)-[a-z][a-z0-9_-]*)/g;
// A hook is a whole class name: `.bds-a` must not match inside `.bds-a--b`.
const hookBoundary = (name) => new RegExp(`\\.${name}(?![a-z0-9_-])`);

export function removedHooks(oldHooks, newHooks) {
  const current = new Set(newHooks);
  return oldHooks.filter((hook) => !current.has(hook));
}

/** Hooks named in the first cell of a CHANGELOG table row, e.g. `| \`.bds-a\` | \`.bds-b\` |`. */
export function mappedOldHooks(changelogText) {
  const mapped = new Set();
  for (const line of changelogText.split('\n')) {
    const firstCell = /^\|([^|]*)\|/.exec(line);
    if (!firstCell) continue;
    for (const m of firstCell[1].matchAll(CELL_HOOK_RE)) mapped.add(m[1]);
  }
  return mapped;
}

export function unmappedRemovals(oldHooks, newHooks, changelogText) {
  const mapped = mappedOldHooks(changelogText);
  return removedHooks(oldHooks, newHooks).filter((hook) => !mapped.has(hook));
}

// Comments name retired classes on purpose ("deleted in #1357"); blank them but keep
// the newlines so reported line numbers stay true.
const blankComments = (text) => text.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));

/** Consumer references to classes the manifest does not list: [{ file, line, hook }]. */
export function staleReferences(manifestHooks, files) {
  const known = new Set(manifestHooks);
  const stale = [];
  for (const { path, text } of files) {
    blankComments(text).split('\n').forEach((lineText, i) => {
      for (const m of lineText.matchAll(HOOK_RE)) {
        // Whole-name check: the regex is greedy, so m[1] is the full class name.
        if (!known.has(m[1])) stale.push({ file: path, line: i + 1, hook: m[1] });
      }
    });
  }
  return stale;
}

function readHooks(path) {
  if (!existsSync(path)) throw new Error(`class-hooks-gate: ${path} not found`);
  return JSON.parse(readFileSync(path, 'utf8')).hooks;
}

function* walkCss(path) {
  if (statSync(path).isDirectory()) {
    for (const entry of readdirSync(path)) {
      if (entry === 'node_modules' || entry.startsWith('.')) continue;
      yield* walkCss(join(path, entry));
    }
  } else if (/\.(css|scss|astro)$/.test(path)) {
    yield path;
  }
}

/** The previously published manifest, or null when that release predates it. */
function publishedHooks() {
  const dir = mkdtempSync(join(tmpdir(), 'bds-prev-'));
  const tarball = execFileSync('npm', ['pack', '@brikdesigns/bds@latest', '--pack-destination', dir, '--silent'], {
    encoding: 'utf8',
  }).trim().split('\n').pop();
  const archive = join(dir, tarball);
  const entry = 'package/dist/class-hooks.json';
  if (!execFileSync('tar', ['-tf', archive], { encoding: 'utf8' }).split('\n').includes(entry)) return null;
  return JSON.parse(execFileSync('tar', ['-xOf', archive, entry], { encoding: 'utf8' })).hooks;
}

function flag(args, name, fallback) {
  const i = args.indexOf(name);
  return i === -1 ? fallback : args[i + 1];
}

function runRelease(args) {
  const previous = publishedHooks();
  if (!previous) {
    console.log('class-hooks-gate: the last published version has no class-hooks.json — no baseline, skipping');
    return 0;
  }
  const current = readHooks(flag(args, '--new', 'dist/class-hooks.json'));
  const changelog = readFileSync(flag(args, '--changelog', 'CHANGELOG.md'), 'utf8');
  const missing = unmappedRemovals(previous, current, changelog);
  if (missing.length === 0) {
    console.log(`✓ class-hooks-gate: ${removedHooks(previous, current).length} removed hook(s), all mapped in CHANGELOG.md`);
    return 0;
  }
  console.error(`class-hooks-gate: ${missing.length} public class hook(s) removed or renamed with no CHANGELOG.md mapping:`);
  for (const hook of missing) console.error(`  .${hook}`);
  console.error('Add a **Breaking (consumer CSS)** entry with an `Old class hook | New class hook` table row for each.');
  return 1;
}

function runConsumer(args) {
  const manifestPath = flag(args, '--manifest', 'node_modules/@brikdesigns/bds/dist/class-hooks.json');
  const roots = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--manifest');
  if (roots.length === 0) {
    console.error('usage: class-hooks-gate consumer <css file|dir>... [--manifest <path>]');
    return 2;
  }
  const files = roots.flatMap((root) => [...walkCss(root)]).map((path) => ({ path, text: readFileSync(path, 'utf8') }));
  const stale = staleReferences(readHooks(manifestPath), files);
  if (stale.length === 0) {
    console.log(`✓ class-hooks-gate: ${files.length} file(s), no stale BDS class references`);
    return 0;
  }
  console.error(`class-hooks-gate: ${stale.length} reference(s) to a BDS class the installed version does not ship:`);
  for (const { file, line, hook } of stale) console.error(`  ${file}:${line} .${hook}`);
  // CHANGELOG.md is not in package.json `files`, so point at the repo copy, not node_modules.
  console.error('Look the name up in the Breaking (consumer CSS) tables of https://github.com/brikdesigns/brik-bds/blob/main/CHANGELOG.md');
  return 1;
}

// realpath both sides: npm runs the bin through a node_modules/.bin symlink.
if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1])) {
  const [mode, ...rest] = process.argv.slice(2);
  const modes = { release: runRelease, consumer: runConsumer };
  if (!modes[mode]) {
    console.error('usage: class-hooks-gate <release|consumer> ...');
    process.exit(2);
  }
  process.exit(modes[mode](rest));
}
