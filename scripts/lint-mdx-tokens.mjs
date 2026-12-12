#!/usr/bin/env node
/**
 * lint-mdx-tokens — validates BDS token NAMES used in documentation MDX and
 * Markdown against the canonical registry, so a phantom token can't be
 * documented as real.
 *
 * ── Why ──────────────────────────────────────────────────────────────────────
 * The docs-site audit (#1358) found the systemic accuracy failure: wherever a
 * page renders from live data it stayed correct; wherever a human transcribed a
 * token name into a code block or a reference table, it drifted. A doc that
 * presents `--text-info` (real name `--text-status-info`) or `--surface-success`
 * (real name `--surface-positive`) as a usable token silently misleads every
 * consumer who copies it — the same phantom-token class that produced portal
 * #512 / #553 (rolled back). `scripts/lint-tokens.js` guards component source but
 * never reads MDX; this gate closes that gap (Wave 4 drift gate, #1362).
 *
 * The same drift lives in the repo's `.md` prose — ADRs, `docs/*.md` runbooks
 * and the `.claude/standards/` rules agents build from — which the MDX-only
 * walk never read: TOKEN-PR-CHECKLIST.md taught 31 names nobody checked
 * (#2346). `docs/**` and `.claude/standards/**` `.md` files are scanned too.
 *
 * ── What it checks ─────────────────────────────────────────────────────────────
 * Two rules, over the same surfaces (fenced code blocks + markdown tables):
 *
 *   1. **phantom** — the name must be declared in the canonical registry
 *      (`dist/tokens.css`) OR be a component-scoped custom property declared under
 *      `components/ui/` in a `.css` file (a documented CSS-Override-API knob). A
 *      name that exists nowhere is a phantom and fails the build.
 *   2. **deprecated** — the name must not be a registry entry marked `DEPRECATED`.
 *      A deprecated alias still resolves, so rule 1 can't see it; documenting one
 *      as the usable name teaches the vocabulary consumers are migrating off.
 *      This is the #1753 drift: the 11-step numeric color scale shipped in
 *      v0.152.0 (#1737/#1739) while the primitives docs went on teaching the
 *      6-step ladder (`--color-poppy-darker`) as the system.
 *
 * The deprecated set is read from the registry, not hardcoded — any token whose
 * declaration carries `DEPRECATED` is gated in docs automatically.
 *
 * Scope is deliberately narrowed to fenced code + tables — the surfaces where a
 * token is presented as copy-pasteable fact. Prose inline-code (`--surface-*`
 * naming patterns, conceptual mentions) is out of scope.
 *
 * ── What is NOT flagged ────────────────────────────────────────────────────────
 *   • Naming-pattern placeholders — anything with a glob/interpolation/range:
 *     `--text-*`, `--surface-{role}`, `--text-service-{line}-on-light`,
 *     `--size-0…2200`, `--background-<role>`. (Detected by trailing/adjacent
 *     `* { } < [ … ...` or a dangling hyphen.)
 *   • Component-scoped knobs declared in component CSS (`--page-header-section-gap`,
 *     `--text-input-bg`) — real, just not registry tokens.
 *   • Anything on a line carrying `lint-mdx-tokens-ignore`, or inside a
 *     `{/* lint-mdx-tokens-ignore-start *\/}` … `{/* lint-mdx-tokens-ignore-end *\/}`
 *     (or the HTML-comment form) block — the escape hatch for deliberate
 *     counter-examples (the "Drift pattern" table, ❌ anti-pattern code blocks,
 *     the deprecated-alias mapping table on the Color page).
 *   • ADR history — an ADR records the names as they were spelled the day it was
 *     decided, and ADR-043's `--bds-` prefix retired the bare spelling after most
 *     were written. Wrap such a table or fence in
 *     `<!-- lint-mdx-tokens-ignore-start — historical: … -->` …
 *     `<!-- lint-mdx-tokens-ignore-end -->`, or end a single table row with
 *     `<!-- lint-mdx-tokens-ignore … -->` (docs/adrs/README.md). Never rewrite
 *     the record; a new ADR is gated like any other doc.
 *
 * ── Families checked ───────────────────────────────────────────────────────────
 * Only the Semantic-tier families `dist/tokens.css` is authoritative for (see
 * FAMILIES), in both the ADR-043 `--bds-` spelling and the bare spelling the
 * compat bridge still serves (#2670). Every bridge alias — a pure-prefix
 * re-spelling (`--text-primary`) and a renamed body (a retired word step)
 * alike — is flagged `deprecated` (#2683): the docs rewrite moved every live
 * doc onto the `--bds-` spelling, so a bare name still being taught is drift,
 * not a supported second spelling. Other prefixes (`--font-*`, `--space-*`,
 * `--aspect-*`, `--_*`, client `--theme-*`) are out of scope.
 *
 * ── Registry source ────────────────────────────────────────────────────────────
 * Reads `dist/tokens.css`. That file is git-ignored (a build artifact), so the
 * script rebuilds it via `scripts/build-dist-tokens.js` when absent — a pure,
 * network-free concat of the committed `tokens/*.css`. CI runs the build first;
 * locally it's normally already present.
 *
 * ── Exit codes ─────────────────────────────────────────────────────────────────
 *   0  Clean — every documented token name resolves and none is deprecated
 *   1  Phantom or deprecated token name(s) found
 *   2  Bad invocation / missing registry
 *
 * ── CLI ────────────────────────────────────────────────────────────────────────
 *   lint-mdx-tokens [--json] [--files <f1> <f2> …] [--tokens <registry.css>]
 *
 * `--files`  scan only the listed .mdx / .md (else the whole docs + component +
 *            Markdown corpus).
 * `--tokens` use a single explicit registry file as the known-name set and skip
 *            the dist build + component-CSS scan (hermetic mode, for tests).
 */

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { resolve, join, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..');
const DIST_TOKENS = join(REPO_ROOT, 'dist', 'tokens.css');
const DOCS_DIR = join(REPO_ROOT, 'docs-site', 'content', 'docs');
const COMPONENTS_DIR = join(REPO_ROOT, 'components', 'ui');
// Markdown prose that states token facts (#2346).
const MD_DIRS = [join(REPO_ROOT, 'docs'), join(REPO_ROOT, '.claude', 'standards')];

// Semantic-tier families dist/tokens.css is the authority for. A token name in
// one of these families that resolves nowhere is a phantom. Ordered longest-first
// so `--border-radius-` / `--border-width-` classify before `--border-`.
const BARE_FAMILIES = [
  '--border-radius-', '--border-width-', '--border-',
  '--background-', '--surface-', '--text-', '--color-',
  '--padding-', '--gap-', '--size-',
  '--body-', '--heading-', '--label-', '--display-', '--subtitle-',
  '--page-', '--icon-',
];
// Both spellings: the ADR-043 `--bds-` name and the pre-prefix name the compat
// bridge still serves (brik-bds#2670). A bare name must resolve too.
const FAMILIES = [...BARE_FAMILIES.map((p) => `--bds-${p.slice(2)}`), ...BARE_FAMILIES];
const inFamily = (t) => FAMILIES.some((p) => t.startsWith(p));

// Token-shaped match. `\w` includes `-` via the class; a trailing `-` (glob stub
// like `--text-`) is caught by the placeholder check below.
const TOKEN_RE = /--[a-zA-Z][\w-]*/g;

// Chars that, immediately after a token, mark it as a naming-pattern placeholder
// rather than a literal name: glob `*`, interpolation `{`, `<[` placeholders,
// range `…` / `...`.
const PLACEHOLDER_AFTER = /^(?:\*|\{|<|\[|…|\.\.\.)/;

const LINE_IGNORE = 'lint-mdx-tokens-ignore';
const BLOCK_START = /lint-mdx-tokens-ignore-start/;
const BLOCK_END = /lint-mdx-tokens-ignore-end/;

// Pages explicitly carved out of #2683's docs rewrite — out of scope, owned by
// a separate ticket — so newly gating bare names as `deprecated` (#2683) does
// not fail this file's pre-existing bare-name mentions that nobody has moved
// to `--bds-` yet. Remove a page's row the same PR that migrates it; this set
// must be empty once that work lands.
const PENDING_BDS_MIGRATION = new Set([
  'docs-site/content/docs/foundation/token-anatomy.mdx',
]);

// ── Registry ────────────────────────────────────────────────────────────────

function ensureDistTokens() {
  if (existsSync(DIST_TOKENS)) return;
  // Rebuild the canonical artifact (pure concat of committed tokens/*.css).
  execFileSync('node', [join(__dirname, 'build-dist-tokens.js')], {
    cwd: REPO_ROOT,
    stdio: 'ignore',
  });
  if (!existsSync(DIST_TOKENS)) {
    process.stderr.write(
      `lint-mdx-tokens: could not build ${relative(REPO_ROOT, DIST_TOKENS)}; run "npm run build:dist-tokens".\n`,
    );
    process.exit(2);
  }
}

function declaredNamesIn(css) {
  const names = new Set();
  for (const m of css.matchAll(/^\s*(--[\w-]+)\s*:/gm)) names.add(m[1]);
  return names;
}

// Names whose declaration is annotated `DEPRECATED` — the alias layer #1739 laid
// over the numeric stops, plus any future retirement marked the same way. Read
// from the registry so the gate never needs a hand-maintained list.
function deprecatedNamesIn(css) {
  const names = new Set();
  for (const m of css.matchAll(/^\s*(--[\w-]+)\s*:[^\n]*DEPRECATED/gm)) names.add(m[1]);
  return names;
}

// The replacement a DEPRECATED comment names, e.g.
// `--color-poppy-darker: var(--color-poppy-800); /** DEPRECATED — use color.poppy.800 … */`
// → `--color-poppy-800`. Used only to make the failure message actionable.
function replacementsIn(css) {
  const map = new Map();
  for (const m of css.matchAll(/^\s*(--[\w-]+)\s*:\s*var\((--[\w-]+)\)[^\n]*DEPRECATED/gm)) {
    map.set(m[1], m[2]);
  }
  return map;
}

// Every bridge alias is a bare pre-#2670 spelling of a `--bds-` name — the
// docs rewrite (#2683) moved every live doc off the bare spelling onto the
// registry name, so any bare name still resolving via the bridge is taught
// vocabulary consumers are migrating off, same as a renamed word step
// (`--color-poppy-darker: var(--bds-color-poppy-800)`). Both shapes gate as
// DEPRECATED here: a pure-prefix alias (`--text-primary: var(--bds-text-
// primary)`) and a renamed one (brik-bds#2670) alike.
function bridgeDeprecations(css, deprecated, replacements) {
  for (const m of css.matchAll(/^\s*--([\w-]+)\s*:\s*var\(--bds-([\w-]+)\)/gm)) {
    const [name, body] = [`--${m[1]}`, m[2]];
    const target = `--bds-${body}`;
    deprecated.add(name);
    // If the bridge's own target is itself DEPRECATED (a retired word step),
    // point the bare name at the ultimate fix, not the deprecated middle name.
    replacements.set(name, deprecated.has(target) ? (replacements.get(target) ?? target) : target);
  }
}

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

function buildKnownTokens(tokensOverride) {
  // Hermetic mode (tests): a single explicit registry file, no dist build and
  // no component-CSS scan.
  if (tokensOverride) {
    const css = readFileSync(resolve(tokensOverride), 'utf8');
    const deprecated = deprecatedNamesIn(css);
    const replacements = replacementsIn(css);
    bridgeDeprecations(css, deprecated, replacements);
    return { known: declaredNamesIn(css), deprecated, replacements };
  }
  ensureDistTokens();
  // The whole artifact — canonical `--bds-` names plus the compat bridge, so a
  // bare name a consumer can still read resolves. Bridge names that retire a
  // body (word steps) are gated as deprecated below.
  const dist = readFileSync(DIST_TOKENS, 'utf8');
  const registry = dist;
  const bridge = dist.slice(registry.length);
  const known = declaredNamesIn(dist);
  // ∪ component-scoped custom properties (CSS-Override-API knobs) — real names
  // that legitimately never enter the registry.
  for (const css of walk(COMPONENTS_DIR, (f) => f.endsWith('.css'))) {
    for (const n of declaredNamesIn(readFileSync(css, 'utf8'))) known.add(n);
  }
  const deprecated = deprecatedNamesIn(registry);
  const replacements = replacementsIn(registry);
  bridgeDeprecations(bridge, deprecated, replacements);
  return { known, deprecated, replacements };
}

// ── MDX / Markdown scan ──────────────────────────────────────────────────────────────────

function relPosix(abs) {
  return relative(REPO_ROOT, abs).split(sep).join('/');
}

function scanFile(file, { known, deprecated, replacements }) {
  const rel = relPosix(file);
  const lines = readFileSync(file, 'utf8').split('\n');
  const violations = [];
  let inFence = false;
  let inIgnoreBlock = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (BLOCK_START.test(line)) inIgnoreBlock = true;
    if (BLOCK_END.test(line)) { inIgnoreBlock = false; continue; }

    // Fence toggle (``` or ~~~). The fence line itself carries no tokens.
    if (/^\s*(```|~~~)/.test(line)) { inFence = !inFence; continue; }

    const isTable = !inFence && /^\s*\|/.test(line);
    if (!inFence && !isTable) continue;          // scope: fenced code + tables only
    if (inIgnoreBlock) continue;
    if (line.includes(LINE_IGNORE)) continue;

    for (const m of line.matchAll(TOKEN_RE)) {
      const tok = m[0];
      // A token is never glued to a word: `bds-button--size-md` is a BEM modifier, not `--size-md`.
      if (m.index > 0 && /\w/.test(line[m.index - 1])) continue;
      if (!inFamily(tok)) continue;
      if (tok.endsWith('-')) continue;           // dangling glob stub (`--text-`)
      const after = line.slice(m.index + tok.length);
      if (PLACEHOLDER_AFTER.test(after)) continue; // `--surface-{role}`, `--text-*`
      if (deprecated.has(tok)) {
        violations.push({
          file: rel,
          line: i + 1,
          token: tok,
          kind: 'deprecated',
          replacement: replacements.get(tok) ?? null,
          text: line.trim(),
        });
        continue;
      }
      if (known.has(tok)) continue;
      violations.push({ file: rel, line: i + 1, token: tok, kind: 'phantom', text: line.trim() });
    }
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
  const tokensIdx = args.indexOf('--tokens');
  const tokensOverride = tokensIdx !== -1 ? args[tokensIdx + 1] : null;

  const registry = buildKnownTokens(tokensOverride);

  const files = explicit
    ? explicit.map((f) => resolve(f)).filter((f) => /\.mdx?$/.test(f) && existsSync(f))
    : [
        ...walk(DOCS_DIR, (f) => f.endsWith('.mdx')),
        ...walk(COMPONENTS_DIR, (f) => f.endsWith('.mdx')),
        ...MD_DIRS.flatMap((d) => walk(d, (f) => f.endsWith('.md'))),
      ].filter((f) => !PENDING_BDS_MIGRATION.has(relPosix(f)));

  const violations = [];
  for (const f of files) violations.push(...scanFile(f, registry));

  if (jsonMode) {
    console.log(JSON.stringify(
      { files: files.length, known: registry.known.size, violations }, null, 2,
    ));
    process.exit(violations.length > 0 ? 1 : 0);
  }

  const phantoms = violations.filter((v) => v.kind === 'phantom');
  const stale = violations.filter((v) => v.kind === 'deprecated');

  if (violations.length === 0) {
    console.log(
      `lint-mdx-tokens: clean — ${files.length} MDX / Markdown file(s), ${registry.known.size} known token names, ` +
      `${registry.deprecated.size} deprecated, 0 phantom(s), 0 deprecated use(s)\n`,
    );
    process.exit(0);
  }

  console.log(
    `\nlint-mdx-tokens: ${phantoms.length} phantom + ${stale.length} deprecated token name(s) in docs\n`,
  );
  const byFile = {};
  for (const v of violations) (byFile[v.file] ||= []).push(v);
  for (const [f, vs] of Object.entries(byFile)) {
    console.log(`  ${f}`);
    for (const v of vs.sort((a, b) => a.line - b.line)) {
      const why = v.kind === 'deprecated'
        ? `— DEPRECATED${v.replacement ? `, use ${v.replacement}` : ''}`
        : '— not in dist/tokens.css nor any component CSS';
      console.log(`    ${v.line}: \x1b[31m${v.token}\x1b[0m  ${why}`);
    }
  }
  console.log(
    '\n  A token name in a code block or table must resolve to a real, current token.\n' +
    '  Fix: correct the name against dist/tokens.css (grep it), or\n' +
    '  mark a deliberate counter-example with lint-mdx-tokens-ignore /\n' +
    '  {/* lint-mdx-tokens-ignore-start *\/} … {/* lint-mdx-tokens-ignore-end *\/}\n' +
    '  (in .md: <!-- lint-mdx-tokens-ignore-start --> … <!-- lint-mdx-tokens-ignore-end -->).\n',
  );
  process.exit(1);
}

main();
