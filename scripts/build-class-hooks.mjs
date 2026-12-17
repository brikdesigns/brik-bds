#!/usr/bin/env node
/**
 * Build `dist/class-hooks.json` — the manifest of BDS public class hooks.
 *
 * A public class hook is any `.bds-*` / `.bp-*` class selector in the CSS BDS
 * ships (`dist/styles.css`, the Astro blueprints, `section-shell.css`), plus
 * any whole `bds-*` / `bp-*` name a component renders: `.bds-section-header`
 * has no rule of its own but is on the DOM, so consumers can target it.
 * Elements and modifiers count: consumers target them in override CSS, and a
 * rename that drops one silently stops matching (brik-bds#1186). The list is
 * sorted and carries no timestamp so two releases can be diffed.
 *
 * Output mirrors `dist/retired-token-names.json` (build-dist-tokens.js).
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripCssComments } from './canonical-check.mjs';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT_PATH = join(REPO_ROOT, 'dist/class-hooks.json');
const STYLES_PATH = join(REPO_ROOT, 'dist/styles.css');
const BLUEPRINTS_DIR = join(REPO_ROOT, 'content-system/blueprints');
const SECTION_SHELL_PATH = join(BLUEPRINTS_DIR, 'section-shell.css');
const ASTRO_DIR = join(BLUEPRINTS_DIR, 'astro');
const COMPONENTS_DIR = join(REPO_ROOT, 'components');

// A moved or empty source must fail the build, not ship zero hooks.
// ~1.5k names ship today; the floor sits well under that.
const MIN_HOOKS = 1000;

const HOOK_RE = /\.((?:bds|bp)-[a-z][a-z0-9_-]*)/g;

export function extractClassHooks(cssText) {
  const hooks = new Set();
  const stripped = stripCssComments(cssText);
  let match;
  while ((match = HOOK_RE.exec(stripped)) !== null) hooks.add(match[1]);
  return hooks;
}

// A whole literal name in component source. `bds-a--size-${size}` is skipped:
// its expansions are styled, so they already come from dist/styles.css.
const RENDERED_HOOK_RE = /(?<![\w./-])((?:bds|bp)-[a-z][a-z0-9_-]*)(?![\w$-])/g;

export function extractRenderedClassHooks(source) {
  const hooks = new Set();
  const stripped = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  let match;
  while ((match = RENDERED_HOOK_RE.exec(stripped)) !== null) hooks.add(match[1]);
  return hooks;
}

function* walkAstro(dir) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) yield* walkAstro(full);
    else if (entry.endsWith('.astro')) yield full;
  }
}

function* walkComponents(dir) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) yield* walkComponents(full);
    else if (/\.tsx?$/.test(entry) && !/\.(stories|test|spec)\.tsx?$/.test(entry)) yield full;
  }
}

export function collectClassHooks() {
  if (!existsSync(STYLES_PATH)) {
    throw new Error('class-hooks: dist/styles.css not found — run `vite build --config vite.config.lib.ts` first');
  }
  const hooks = extractClassHooks(readFileSync(STYLES_PATH, 'utf8'));
  for (const file of [SECTION_SHELL_PATH, ...walkAstro(ASTRO_DIR)]) {
    for (const hook of extractClassHooks(readFileSync(file, 'utf8'))) hooks.add(hook);
  }
  for (const file of walkComponents(COMPONENTS_DIR)) {
    for (const hook of extractRenderedClassHooks(readFileSync(file, 'utf8'))) hooks.add(hook);
  }
  return [...hooks].sort();
}

function main() {
  const hooks = collectClassHooks();
  if (hooks.length < MIN_HOOKS) {
    throw new Error(`class-hooks: only ${hooks.length} hooks found (floor ${MIN_HOOKS}) — a source moved or is empty`);
  }
  const { version } = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8'));
  mkdirSync(dirname(OUTPUT_PATH), { recursive: true });
  writeFileSync(OUTPUT_PATH, `${JSON.stringify({ bds_version: version, hooks }, null, 2)}\n`);
  console.log(`✓ dist/class-hooks.json — ${hooks.length} hooks`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main();
}
