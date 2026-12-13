#!/usr/bin/env node
/**
 * lint-retired-values — a prop value a component has retired behind a `RETIRED_*`
 * alias map must not be advertised as a live option in that component's Storybook
 * controls, Storybook MDX, or docs-site page.
 *
 * ── Why ──────────────────────────────────────────────────────────────────────
 * #1989: the valence rename (#1986) updated `Banner.tsx` and the story args but
 * left `Banner.stories.tsx` `argTypes.options` offering `error` / `information` /
 * `success`, plus six lines of prose across three MDX pages. The aliases resolve
 * at runtime, so nothing broke — the docs just taught retired names. Nothing
 * caught it because `lint-mdx-deprecations.mjs:21` scopes member-level
 * deprecation ("Member-level `@deprecated` (a single prop or enum value …)") out
 * of that gate. This is the gate for that gap (#1994).
 *
 * Why a new script rather than an extension of lint-mdx-deprecations: that gate
 * is component-level (does a deprecated component's page carry a callout), reads
 * `@deprecated` tags and story titles, and never opens a `.tsx` map or a story's
 * `argTypes`. Value-level checking shares none of its inputs, so folding it in
 * would double the file and blur a header that deliberately draws that line.
 *
 * ── What it reads ────────────────────────────────────────────────────────────
 * For each `components/ui/{Name}/*.tsx` (not stories/tests): every
 * `const RETIRED_*  = { key: 'canonical', … }` map. The keys are the retired
 * values. A key that is ALSO a live string literal in one of the component's own
 * `type X = …` unions is not retired for that prop (Counter's `brand` → `brand`,
 * a tone alias that is still a real emphasis value), so it is skipped.
 *
 * ── Where a retired key fails ────────────────────────────────────────────────
 *   • `{Name}/*.stories.tsx` — only inside an `options: [ … ]` array (the
 *     `argTypes` control choices). Story args, export names and prose are out.
 *   • `{Name}/*.mdx` (Storybook page) and
 *     `docs-site/content/docs/components/{kebab-name}.mdx` — any quoted
 *     ('x' "x") or backticked (`x`) occurrence.
 *
 * ── Discriminator: live advertisement vs. deprecation note ───────────────────
 * An occurrence PASSES when it sits in a retirement context, i.e. the text says
 * the value is going away rather than offering it:
 *   • its line, or its blank-line-delimited block (paragraph, <Callout>, code
 *     fence), matches /deprecat|retired|renamed|replaced|legacy|formerly|no longer|
 *     migrat|alias|\bwas\b|→|->/i; or
 *   • for a markdown table row, the row itself or the table's header row matches
 *     it (a "Was | Now" migration table passes whole; one `deprecated` row does
 *     not exempt its neighbours).
 * In a `.stories.tsx` only the occurrence's own line counts (a trailing
 * `// retired` comment) — a control option has no surrounding prose.
 *
 * ── Exit codes ───────────────────────────────────────────────────────────────
 *   0  Clean
 *   1  A retired value is advertised as live
 *   2  Bad invocation
 *
 * ── CLI ──────────────────────────────────────────────────────────────────────
 *   lint-retired-values [--json] [--root <repo root>]
 */

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve, join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

const MARKER = /deprecat|retired|renamed|replaced|legacy|formerly|no longer|migrat|alias|\bwas\b|→|->/i;

function kebab(name) {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2')
    .toLowerCase();
}

/** Retired keys from every `const RETIRED_* … = { … }` in `src`. */
export function parseRetiredKeys(src) {
  const keys = new Set();
  const head = /const\s+RETIRED_\w+\s*(?::[^=]+)?=\s*\{/g;
  let m;
  while ((m = head.exec(src))) {
    const end = src.indexOf('}', head.lastIndex);
    if (end === -1) continue;
    const body = src.slice(head.lastIndex, end);
    for (const k of body.matchAll(/(?:^|[,{\s])(?:'([\w-]+)'|"([\w-]+)"|([A-Za-z_][\w-]*))\s*:/g)) {
      keys.add(k[1] ?? k[2] ?? k[3]);
    }
  }
  return keys;
}

/** String literals living in `type X = …;` unions — the values a prop really accepts. */
export function parseLiveLiterals(src) {
  const live = new Set();
  for (const t of src.matchAll(/\btype\s+\w+\s*=\s*([^;]+);/g)) {
    for (const lit of t[1].matchAll(/'([\w-]+)'|"([\w-]+)"/g)) live.add(lit[1] ?? lit[2]);
  }
  return live;
}

const hit = (line, key) => new RegExp('([\'"`])' + key.replace(/[-]/g, '\\-') + '\\1').test(line);

function scanStory(text, keys) {
  const out = [];
  const lines = text.split('\n');
  let inOptions = false;
  lines.forEach((line, i) => {
    if (/\boptions:\s*\[/.test(line)) inOptions = true;
    if (inOptions) {
      for (const key of keys) if (hit(line, key) && !MARKER.test(line)) out.push({ line: i + 1, key });
    }
    if (inOptions && line.includes(']')) inOptions = false;
  });
  return out;
}

function scanMdx(text, keys) {
  const out = [];
  const lines = text.split('\n');
  const blockOf = (i) => {
    let a = i;
    let b = i;
    while (a > 0 && lines[a - 1].trim() !== '') a--;
    while (b < lines.length - 1 && lines[b + 1].trim() !== '') b++;
    return lines.slice(a, b + 1);
  };
  lines.forEach((line, i) => {
    const hits = [...keys].filter((k) => hit(line, k));
    if (!hits.length || MARKER.test(line)) return;
    const block = blockOf(i);
    if (/^\s*\|/.test(line)) {
      if (MARKER.test(block[0])) return; // table header names the migration
    } else if (block.some((l) => MARKER.test(l))) return;
    for (const key of hits) out.push({ line: i + 1, key });
  });
  return out;
}

export function run({ root = resolve(__dirname, '..') } = {}) {
  const uiDir = join(root, 'components', 'ui');
  const docsDir = join(root, 'docs-site', 'content', 'docs', 'components');
  const findings = [];
  for (const name of readdirSync(uiDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)) {
    const dir = join(uiDir, name);
    const files = readdirSync(dir);
    const sources = files.filter((f) => f.endsWith('.tsx') && !/\.(stories|test)\.tsx$/.test(f));
    const keys = new Set();
    const live = new Set();
    for (const f of sources) {
      const src = readFileSync(join(dir, f), 'utf8');
      parseRetiredKeys(src).forEach((k) => keys.add(k));
      parseLiveLiterals(src).forEach((k) => live.add(k));
    }
    for (const k of live) keys.delete(k);
    if (!keys.size) continue;
    const targets = [
      ...files.filter((f) => f.endsWith('.stories.tsx')).map((f) => [join(dir, f), scanStory]),
      ...files.filter((f) => f.endsWith('.mdx')).map((f) => [join(dir, f), scanMdx]),
    ];
    const page = join(docsDir, `${kebab(name)}.mdx`);
    if (existsSync(page)) targets.push([page, scanMdx]);
    for (const [file, scan] of targets) {
      for (const f of scan(readFileSync(file, 'utf8'), keys)) {
        findings.push({ component: name, file: relative(root, file), ...f });
      }
    }
  }
  return findings;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const rootIdx = argv.indexOf('--root');
  if (rootIdx !== -1 && !argv[rootIdx + 1]) {
    console.error('lint-retired-values: --root needs a path');
    process.exit(2);
  }
  const findings = run(rootIdx !== -1 ? { root: resolve(argv[rootIdx + 1]) } : {});
  if (argv.includes('--json')) {
    console.log(JSON.stringify(findings, null, 2));
  } else if (findings.length) {
    console.error('lint-retired-values: retired prop values advertised as live (#1994):');
    for (const f of findings) console.error(`  ${f.file}:${f.line}: '${f.key}' is a retired ${f.component} value — use its canonical value, or mark the line as a deprecation note`);
    console.error(`\n${findings.length} occurrence(s) across ${new Set(findings.map((f) => `${f.component}:${f.key}`)).size} component×value pair(s).`);
  } else {
    console.log('lint-retired-values: clean');
  }
  process.exit(findings.length ? 1 : 0);
}
