#!/usr/bin/env node
/**
 * lint-mdx-headings — enforces the docs-site heading hard rule, so a cluttered
 * heading can't drift back in after the Wave 2 sweep.
 *
 * ── Why ──────────────────────────────────────────────────────────────────────
 * The docs-site audit (#1358) found ~85 compound headings — em-dash qualifiers,
 * backtick code spans, trailing parentheticals, slashes, arrows — that read as
 * sentences instead of scannable labels. Wave 2 (#1360) de-cluttered them and
 * added the hard rule to `.claude/standards/fumadocs-content.md`. Without a gate
 * the clutter re-accretes one PR at a time. This is a Wave 4 drift gate (#1362).
 *
 * ── The hard rule (from fumadocs-content.md → "Heading and title copy") ────────
 * A heading (`##`…`######`) or a frontmatter `title` may not contain any of:
 *   • em dash  (—)
 *   • backtick (`)
 *   • parenthetical  ( ( or ) )
 *   • slash    (/)
 *   • arrow    (→ ← ↔ ⇒ ⇐ ⇔, or ASCII -> => <-)
 * The qualifier that used to trail an em dash moves to the section's first
 * sentence. The ≤35-char / label-not-sentence guidance in the standard is
 * deliberately NOT enforced here — it's guidance, not a hard fail.
 *
 * ── Title Case on nav labels (#3714) ──────────────────────────────────────────
 * Every sidebar label is Title Case, per build-standards/headings.mdx § Casing
 * by surface (Brik's own surfaces: navigation in Title Case). A sidebar label
 * is a frontmatter `title`, a `meta.json` `title`, or a `---Group---`
 * separator in a `meta.json` `pages` list. `##`/`###` headings are page copy,
 * not nav, and are not cased by this gate.
 *
 * The grammar is headings.mdx § Casing: capitalize every word except the minor
 * words below, which stay lowercase unless first or last; capitalize both parts
 * of a hyphenated compound. A word with a capital after its first letter
 * (`GSAP`, `iOS`, `useTheme`) or that starts with a non-letter is left as
 * written, so acronyms and identifiers pass.
 *
 * ── The one carve-out ──────────────────────────────────────────────────────────
 * A single trailing self-closing badge component is allowed and stripped before
 * the check — `## Parallax <TierBadge tier="gsap" />` passes. Its `/>` does not
 * trip the slash rule. A SECOND badge (or any non-trailing JSX) leaves a stray
 * `/` that the slash rule then flags — that enforces "one trailing badge".
 *
 * ── Escape hatch ────────────────────────────────────────────────────────────────
 * A deliberate exception carries `lint-mdx-headings-ignore` on the heading line,
 * or sits inside a `{/* lint-mdx-headings-ignore-start *\/}` …
 * `{/* lint-mdx-headings-ignore-end *\/}` block. Same convention as
 * lint-mdx-tokens.
 *
 * ── Scope ────────────────────────────────────────────────────────────────────────
 * `docs-site/content/docs/**\/*.mdx` only — the corpus the fumadocs-content
 * standard governs. Component MDX (`components/ui/**`) follows the Storybook
 * recipe, not this rule. Headings inside fenced code blocks are ignored (they're
 * example markdown, not real headings).
 *
 * ── Exit codes ─────────────────────────────────────────────────────────────────
 *   0  Clean — every heading + title is a scannable label
 *   1  Cluttered heading(s) found
 *   2  Bad invocation
 *
 * ── CLI ────────────────────────────────────────────────────────────────────────
 *   lint-mdx-headings [--json] [--files <f1> <f2> …]
 *
 * `--files`  scan only the listed .mdx (else the whole content/docs corpus).
 */

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { resolve, join, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..');
const DOCS_DIR = join(REPO_ROOT, 'docs-site', 'content', 'docs');

// The five banned constructs. Order = report order.
const BANNED = [
  { label: 'em dash', re: /—/ },
  { label: 'backtick', re: /`/ },
  { label: 'parenthetical', re: /[()]/ },
  { label: 'slash', re: /\// },
  { label: 'arrow', re: /→|←|↔|⇒|⇐|⇔|->|=>|<-/ },
];

// One trailing self-closing badge component (`<TierBadge tier="gsap" />`) is
// allowed — strip it before checking. Only a single trailing badge is removed,
// so a second one leaves a stray slash that the slash rule flags.
const TRAILING_BADGE = /\s*<[A-Z][A-Za-z0-9]*(?:\s[^<>]*?)?\/>\s*$/;

// The standard scopes the heading-copy hard rule to `##`/`###` ("Headings
// (`##`/`###`)…"). `#` is the page title (checked via frontmatter) and `####`+
// is a separate depth rule the restructure owns — neither is this gate's job.
const ATX_HEADING = /^(#{2,3})\s+(.*?)\s*#*\s*$/;

// Minor words from headings.mdx § Casing: articles, coordinating conjunctions,
// and prepositions of three letters or fewer.
const MINOR_WORDS = new Set([
  'a', 'an', 'the',
  'and', 'but', 'or', 'nor', 'for', 'so', 'yet',
  'of', 'in', 'to', 'on', 'at', 'by', 'as', 'via', 'per', 'vs',
]);

const LINE_IGNORE = 'lint-mdx-headings-ignore';
const BLOCK_START = /lint-mdx-headings-ignore-start/;
const BLOCK_END = /lint-mdx-headings-ignore-end/;

// ── Checks ────────────────────────────────────────────────────────────────────

// Return the list of banned-construct labels present in a heading/title text,
// after stripping the one allowed trailing badge component.
function violatedRules(text) {
  const stripped = text.replace(TRAILING_BADGE, '');
  return BANNED.filter((b) => b.re.test(stripped)).map((b) => b.label);
}

// Return the Title Case form of a nav label (headings.mdx § Casing).
export function titleCase(label) {
  const words = label.split(' ');
  return words.map((word, i) => {
    const edge = i === 0 || i === words.length - 1;
    const parts = word.split('-');
    return parts.map((part) => {
      if (!/^[A-Za-z]/.test(part)) return part;
      if (/[A-Z]/.test(part.slice(1))) return part;
      if (!edge && parts.length === 1 && MINOR_WORDS.has(part.toLowerCase())) {
        return part.toLowerCase();
      }
      return part[0].toUpperCase() + part.slice(1);
    }).join('-');
  }).join(' ');
}

function casingViolation(file, line, kind, text) {
  const expected = titleCase(text);
  if (expected === text) return null;
  return { file, line, kind, text, rules: ['title case'], expected };
}

// ── Corpus walk ───────────────────────────────────────────────────────────────

function walk(dir, pred, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const e of readdirSync(dir)) {
    const full = join(dir, e);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, pred, acc);
    else if (pred(full)) acc.push(full);
  }
  return acc;
}

function relPosix(abs) {
  return relative(REPO_ROOT, abs).split(sep).join('/');
}

// ── Scan ────────────────────────────────────────────────────────────────────

function scanFile(file) {
  const rel = relPosix(file);
  const lines = readFileSync(file, 'utf8').split('\n');
  const violations = [];
  let inFence = false;
  let inIgnoreBlock = false;

  // Frontmatter title — a `---` fenced block at the very top of the file.
  let fmEnd = -1;
  if (lines[0] === '---') {
    for (let i = 1; i < lines.length; i++) {
      if (lines[i] === '---') { fmEnd = i; break; }
    }
    for (let i = 1; i < fmEnd; i++) {
      const m = /^title:\s*(.+?)\s*$/.exec(lines[i]);
      if (!m) continue;
      // Strip surrounding quotes Fumadocs frontmatter may carry.
      const title = m[1].replace(/^["']|["']$/g, '');
      const bad = violatedRules(title);
      if (bad.length) {
        violations.push({ file: rel, line: i + 1, kind: 'title', text: title, rules: bad });
      }
      if (!lines[i].includes(LINE_IGNORE)) {
        const cased = casingViolation(rel, i + 1, 'title', title);
        if (cased) violations.push(cased);
      }
    }
  }

  for (let i = fmEnd + 1; i < lines.length; i++) {
    const line = lines[i];

    if (BLOCK_START.test(line)) inIgnoreBlock = true;
    if (BLOCK_END.test(line)) { inIgnoreBlock = false; continue; }

    // Fence toggle (``` or ~~~). Headings inside a fence are example markdown.
    if (/^\s*(```|~~~)/.test(line)) { inFence = !inFence; continue; }
    if (inFence) continue;

    const m = ATX_HEADING.exec(line);
    if (!m) continue;
    if (inIgnoreBlock) continue;
    if (line.includes(LINE_IGNORE)) continue;

    const bad = violatedRules(m[2]);
    if (bad.length) {
      violations.push({
        file: rel, line: i + 1, kind: `h${m[1].length}`, text: m[2].trim(), rules: bad,
      });
    }
  }
  return violations;
}

// A sidebar `meta.json`: its folder `title` and its `---Group---` separators.
function scanMeta(file) {
  const rel = relPosix(file);
  const src = readFileSync(file, 'utf8');
  const lines = src.split('\n');
  const lineOf = (needle) => lines.findIndex((l) => l.includes(needle)) + 1;
  let meta;
  try {
    meta = JSON.parse(src);
  } catch (err) {
    return [{ file: rel, line: 1, kind: 'meta', text: 'unparseable JSON', rules: [err.message] }];
  }
  const violations = [];
  if (typeof meta.title === 'string') {
    const v = casingViolation(rel, lineOf(`"title"`), 'folder title', meta.title);
    if (v) violations.push(v);
  }
  for (const page of meta.pages ?? []) {
    const m = /^---(.+)---$/.exec(page);
    if (!m) continue;
    const v = casingViolation(rel, lineOf(`"${page}"`), 'group label', m[1]);
    if (v) violations.push(v);
  }
  return violations;
}

// ── Main ────────────────────────────────────────────────────────────────────

function main() {
  const args = process.argv.slice(2);
  const jsonMode = args.includes('--json');
  const filesIdx = args.indexOf('--files');
  const explicit = filesIdx !== -1
    ? args.slice(filesIdx + 1).filter((f) => !f.startsWith('--'))
    : null;

  const isMeta = (f) => f.endsWith(`${sep}meta.json`) || f === 'meta.json';
  const files = explicit
    ? explicit.map((f) => resolve(f)).filter((f) => f.endsWith('.mdx') && existsSync(f))
    : walk(DOCS_DIR, (f) => f.endsWith('.mdx'));
  const metas = explicit
    ? explicit.map((f) => resolve(f)).filter((f) => isMeta(f) && existsSync(f))
    : walk(DOCS_DIR, isMeta);

  const violations = [];
  for (const f of files) violations.push(...scanFile(f));
  for (const f of metas) violations.push(...scanMeta(f));

  if (jsonMode) {
    console.log(JSON.stringify({ files: files.length, violations }, null, 2));
    process.exit(violations.length > 0 ? 1 : 0);
  }

  if (violations.length === 0) {
    console.log(`lint-mdx-headings: clean — ${files.length} MDX file(s), ${metas.length} meta.json file(s), 0 cluttered heading(s), 0 nav label(s) off Title Case\n`);
    process.exit(0);
  }

  console.log(`\nlint-mdx-headings: ${violations.length} heading or nav-label violation(s) in docs-site content\n`);
  const byFile = {};
  for (const v of violations) (byFile[v.file] ||= []).push(v);
  for (const [f, vs] of Object.entries(byFile)) {
    console.log(`  ${f}`);
    for (const v of vs.sort((a, b) => a.line - b.line)) {
      const detail = v.expected ? `not Title Case, write: ${v.expected}` : `banned: ${v.rules.join(', ')}`;
      console.log(`    ${v.line}: \x1b[31m${v.text}\x1b[0m  — ${v.kind}, ${detail}`);
    }
  }
  console.log(
    '\n  A heading or title is a scannable label — no em dash, backtick,\n' +
    '  parenthetical, slash, or arrow. Move the trailing qualifier into the\n' +
    "  section's first sentence. One trailing <Badge /> component is allowed.\n" +
    '  A nav label (page title, meta.json title or ---Group--- label) is Title\n' +
    '  Case: build-standards/headings.mdx § Casing.\n' +
    '  Deliberate exception: add lint-mdx-headings-ignore on the line, or wrap\n' +
    '  in {/* lint-mdx-headings-ignore-start *\/} … {/* lint-mdx-headings-ignore-end *\/}.\n',
  );
  process.exit(1);
}

if (resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1] ?? '')) main();
