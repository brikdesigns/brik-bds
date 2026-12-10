#!/usr/bin/env node
/**
 * canonical-check — Canonical token-name enforcement for the Brik Design System.
 *
 * Validates that `--text-*`, `--surface-*`, `--background-*`, semantic
 * `--border-*`, and `--color-*` token names referenced in source code (or
 * emitted at runtime by a generator) exist in the canonical BDS allowlist
 * parsed from `dist/tokens.css`.
 *
 * Source of truth: https://design.brikdesigns.com/docs/foundation/color
 *
 * Why this lives in @brikdesigns/bds (not a separate package): the validator's
 * sole job is reading BDS's own `dist/tokens.css`. Coupling at the package
 * level means version skew is impossible — `bds@x.y` ships with the
 * canonical-check that matches `bds@x.y`'s registry.
 *
 * ── CLI ────────────────────────────────────────────────────────────────────
 *   canonical-check <path...>           Scan paths for non-canonical names
 *   canonical-check --css <file>        Scan a CSS file for non-canonical
 *                                       definitions (runtime mode — strict)
 *   canonical-check --allowlist <file>  Override allowlist source
 *                                       (default: dist/tokens.css)
 *   canonical-check --no-bridge         Ignore the compat-alias section of the
 *                                       allowlist, so a bare pre-ADR-043 name
 *                                       (--text-primary) is a violation
 *   canonical-check --bridge-paths <re> With --no-bridge: files matching these
 *                                       comma-separated regexes may still read
 *                                       compat-alias names
 *   canonical-check --prefixes <list>   Comma-separated prefixes to scan
 *                                       (default: text,surface,background,border,color)
 *   canonical-check --exempt <patterns> Comma-separated regex of tokens to
 *                                       skip (e.g. '^--border-(radius|width)')
 *   canonical-check --format md|json    Output format (default: md for TTY,
 *                                       json otherwise)
 *   canonical-check --report [file]     Also write a SARIF 2.1.0 report for
 *                                       GitHub code-scanning (default file:
 *                                       canonical-check.sarif). md/json still
 *                                       print to stdout.
 *   canonical-check --help              Show this message
 *
 * ── Library ────────────────────────────────────────────────────────────────
 *   import {
 *     parseAllowlist,
 *     parseAllowlistFromFile,
 *     sourceScan,
 *     runtimeScan,
 *     assertCanonicalCss,
 *   } from '@brikdesigns/bds/canonical-check';
 *
 * ── Exit codes ─────────────────────────────────────────────────────────────
 *   0  Clean — no non-canonical names detected
 *   1  Violations found
 *   2  Bad invocation (missing args, unreadable allowlist, etc.)
 */

import { readFileSync, writeFileSync, existsSync, readdirSync, statSync, realpathSync } from 'node:fs';
import { resolve, join, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hasLintIgnore, isBareLintIgnore } from './lib/bds-lint-ignore.cjs';

// ── Defaults ─────────────────────────────────────────────────────────────

export const DEFAULT_PREFIXES = ['text', 'surface', 'background', 'border', 'color'];

export const DEFAULT_EXEMPT_PATTERNS = [
  // Sizing-tier border tokens — spacing primitives, not surface borders.
  // Defined under their own canonical entries (--border-radius-*, --border-width-*).
  /^--(?:bds-)?border-(radius|width)(-|$)/,
  // fumadocs vendor prefix — design-token namespace consumed by docs sites
  // that override fumadocs internals. Not BDS-canonical by design.
  /^--color-fd-/,
];

export const DEFAULT_SCAN_EXTENSIONS = ['.css', '.ts', '.tsx', '.astro', '.mjs', '.js'];

export const DEFAULT_EXCLUDE_PATH_PATTERNS = [
  /(^|\/)__tests__(\/|$)/,
  /\.test\.(ts|tsx|mjs|js)$/,
  /(^|\/)node_modules(\/|$)/,
  /(^|\/)dist(\/|$)/,
  /(^|\/)\.git(\/|$)/,
];

// ── Allowlist ────────────────────────────────────────────────────────────

/** Start of the compat-alias section older dist/tokens.css files (<= 0.224.0) end with; removed in #2711, tolerated for consumers on old pins. */
const BRIDGE_SECTION_MARKER = '/* ===== BEGIN BDS PREFIX BRIDGE';

/**
 * Parse a tokens.css string into the canonical Set of `--token-name`s.
 * Captures every CSS custom property *declaration* — handles both expanded
 * (one decl per line) and compact (`.foo { --x: y; --z: w }`) forms by
 * anchoring on line-start, `{`, or `;` boundaries. Skips declarations that
 * are merely `var(--name)` references — `(` is not a declaration boundary.
 */
export function parseAllowlist(cssText, { includeBridge = true } = {}) {
  // dist/tokens.css up to 0.224.0 ends with a generated compat section that re-declares
  // every pre-prefix name as an alias of its `--bds-` name (removed in #2711; a current
  // dist has none, so this is a no-op there). It is allowed by default for consumers on
  // an old pin; the BDS repo itself passes `includeBridge: false`.
  if (!includeBridge) {
    const at = cssText.indexOf(BRIDGE_SECTION_MARKER);
    if (at !== -1) cssText = cssText.slice(0, at);
  }
  const allowlist = new Set();
  const re = /(?:^|[{;])\s*(--[a-z][a-z0-9-]*)\s*:/gm;
  let match;
  while ((match = re.exec(cssText)) !== null) {
    allowlist.add(match[1]);
  }
  return allowlist;
}

/** Read a file and parse its allowlist. Throws with a useful message if missing. */
export function parseAllowlistFromFile(path, opts) {
  if (!existsSync(path)) {
    throw new Error(
      `canonical-check: allowlist source not found at ${path}\n` +
      `  Expected BDS tokens.css. Run \`npm install\` (consumers) or ` +
      `\`npm run build:lib\` (BDS itself) to populate.`,
    );
  }
  return parseAllowlist(readFileSync(path, 'utf8'), opts);
}

/**
 * Locate the canonical tokens.css. Resolution order:
 *   1. Explicit CLI / opts argument
 *   2. node_modules/@brikdesigns/bds/dist/tokens.css (consumers)
 *   3. dist/tokens.css next to this script (BDS itself)
 */
export function resolveDefaultAllowlistPath(cwd = process.cwd()) {
  const consumerPath = resolve(cwd, 'node_modules/@brikdesigns/bds/dist/tokens.css');
  if (existsSync(consumerPath)) return consumerPath;
  const __dirname = dirname(fileURLToPath(import.meta.url));
  const selfPath = resolve(__dirname, '..', 'dist', 'tokens.css');
  if (existsSync(selfPath)) return selfPath;
  return consumerPath; // return canonical-shaped path even if missing — error message is clearer
}

// ── CSS comment stripping ────────────────────────────────────────────────

/**
 * Strip `/* … *​/` block comments and `// …` line comments from CSS / JS / TS
 * content. Block-comment support handles continuation lines that don't start
 * with `*` (e.g. an inline reference to `--color-grayscale-*` inside a
 * /​*  *​/ block was producing a false positive `--color-grayscale` because
 * the regex grabbed the prefix up to the last alphanumeric).
 *
 * Line-comment stripping is content-aware: the `//` must not be preceded by
 * `:` (URL prefix) or be inside a string. We approximate by only stripping
 * `//` when it appears at the start of a trimmed line — which is the common
 * "//-prefixed annotation" case that motivated the original token-audit
 * exemption.
 */
export function stripCssComments(input) {
  const lines = input.split(/\r?\n/);
  const out = [];
  let inBlock = false;

  for (let raw of lines) {
    let line = raw;
    while (line.length > 0) {
      if (inBlock) {
        const e = line.indexOf('*/');
        if (e === -1) { line = ''; break; }
        line = line.slice(e + 2);
        inBlock = false;
      }
      const s = line.indexOf('/*');
      if (s === -1) break;
      const rest = line.slice(s + 2);
      const e = rest.indexOf('*/');
      if (e === -1) {
        line = line.slice(0, s);
        inBlock = true;
        break;
      }
      line = line.slice(0, s) + ' ' + rest.slice(e + 2);
    }
    if (/^[ \t]*\/\//.test(line)) continue;
    if (line !== '') out.push(line);
  }
  return out.join('\n');
}

// ── Token extraction ─────────────────────────────────────────────────────

/** True when the line carries a `bds-lint-ignore` marker with a reason. */
function waivesLine(line) {
  return hasLintIgnore(line) && !isBareLintIgnore(line);
}

/**
 * Extract every token name in the allowed prefixes from a body of text.
 * Returns a Set for stable diff semantics.
 *
 * Honors the `bds-lint-ignore` comment directive on the shared grammar
 * (scripts/lib/bds-lint-ignore.cjs, also used by scripts/lint-tokens.js): a
 * line whose marker carries a reason is skipped before extraction. A bare
 * marker waives nothing (brik-bds#3470 §4 row 2). The TextInput component-
 * scoped `--text-input-focus-ring-width` CSS variable is the canonical
 * example of an intentionally non-canonical name annotated this way.
 */
export function extractTokenReferences(text, prefixes = DEFAULT_PREFIXES) {
  const filtered = text
    .split(/\r?\n/)
    .filter((line) => !waivesLine(line))
    .join('\n');
  const stripped = stripCssComments(filtered);
  const prefixGroup = prefixes.join('|');
  // The lookbehind keeps a BEM modifier (`.bds-tag--color-blue`) from reading
  // as a reference: a token's `--` never follows a name character.
  const re = new RegExp(`(?<![A-Za-z0-9_-])--(?:bds-)?(?:${prefixGroup})-[a-z0-9-]*[a-z0-9]`, 'g');
  const found = new Set();
  let match;
  while ((match = re.exec(stripped)) !== null) {
    found.add(match[0]);
  }
  return found;
}

/**
 * Extract every CSS custom property *declaration* (LHS of `--name:`) from a
 * CSS string, restricted to the configured prefixes. Used by `runtimeScan`
 * to validate generator output where every emitted definition must be
 * canonical.
 */
export function extractTokenDefinitions(css, prefixes = DEFAULT_PREFIXES) {
  const stripped = stripCssComments(css);
  const prefixGroup = prefixes.join('|');
  // Match on line-start, `{`, or `;` boundaries — handles both expanded
  // (one decl per line) and compact (`.foo { --x: y; }`) forms. Skips
  // `var(--x)` uses since `(` is not a declaration boundary.
  const re = new RegExp(`(?:^|[{;])\\s*(--(?:bds-)?(?:${prefixGroup})-[a-z0-9-]*[a-z0-9])\\s*:`, 'gm');
  const found = new Set();
  let match;
  while ((match = re.exec(stripped)) !== null) {
    found.add(match[1]);
  }
  return found;
}

// ── Path walking ─────────────────────────────────────────────────────────

function isExempted(path, excludePathPatterns) {
  for (const pat of excludePathPatterns) {
    if (typeof pat === 'string' && path.includes(pat)) return true;
    if (pat instanceof RegExp && pat.test(path)) return true;
  }
  return false;
}

function walkPath(root, opts, acc = []) {
  const {
    extensions = DEFAULT_SCAN_EXTENSIONS,
    excludePathPatterns = DEFAULT_EXCLUDE_PATH_PATTERNS,
  } = opts;

  let stat;
  try {
    stat = statSync(root);
  } catch {
    return acc; // path doesn't exist — caller is responsible for surfacing
  }

  if (stat.isFile()) {
    if (isExempted(root, excludePathPatterns)) return acc;
    if (extensions.some((e) => root.endsWith(e))) acc.push(root);
    return acc;
  }
  if (!stat.isDirectory()) return acc;

  for (const entry of readdirSync(root)) {
    const child = join(root, entry);
    if (isExempted(child, excludePathPatterns)) continue;
    walkPath(child, opts, acc);
  }
  return acc;
}

function isTokenExempt(token, exemptPatterns) {
  for (const pat of exemptPatterns) {
    if (typeof pat === 'string' && token === pat) return true;
    if (pat instanceof RegExp && pat.test(token)) return true;
  }
  return false;
}

// ── Public scan APIs ─────────────────────────────────────────────────────

/**
 * Scan filesystem paths for non-canonical token references.
 *
 * Returns a result object with the violation list, the source files each
 * violation appeared in, and counts. Does NOT throw — call sites decide how
 * to surface (CLI exits non-zero, vitest can use `assertCanonicalCss`).
 */
export function sourceScan(opts) {
  const {
    paths,
    allowlist,
    prefixes = DEFAULT_PREFIXES,
    extensions = DEFAULT_SCAN_EXTENSIONS,
    excludePathPatterns = DEFAULT_EXCLUDE_PATH_PATTERNS,
    exemptTokens = DEFAULT_EXEMPT_PATTERNS,
    // Files matching `bridgePaths` may also read `bridgeAllowlist` names — the
    // DevBar widgets, which ship to consumers still on bare names (#2678).
    bridgePaths = [],
    bridgeAllowlist = null,
  } = opts;

  if (!allowlist || allowlist.size === 0) {
    throw new Error('canonical-check.sourceScan: allowlist is empty');
  }

  const files = [];
  for (const p of paths) {
    walkPath(p, { extensions, excludePathPatterns }, files);
  }

  const tokenToFiles = new Map();
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    const refs = extractTokenReferences(text, prefixes);
    const bridged = bridgeAllowlist && bridgePaths.some((re) => re.test(file));
    for (const token of refs) {
      if (isTokenExempt(token, exemptTokens)) continue;
      if (allowlist.has(token)) continue;
      if (bridged && bridgeAllowlist.has(token)) continue;
      if (!tokenToFiles.has(token)) tokenToFiles.set(token, []);
      tokenToFiles.get(token).push(file);
    }
  }

  const violations = [...tokenToFiles.entries()]
    .map(([token, files]) => ({ token, files: [...new Set(files)].sort() }))
    .sort((a, b) => a.token.localeCompare(b.token));

  return {
    violations,
    scannedFiles: files.length,
    canonicalCount: allowlist.size,
  };
}

/**
 * Scan a CSS string (typically generator output) for non-canonical token
 * *definitions*. Stricter than `sourceScan` — every emitted `--name:` must
 * be in the allowlist (or exempt), regardless of whether the same name is
 * also defined in the allowlist source. This is the runtime gate for
 * theme-CSS generators.
 */
export function runtimeScan(opts) {
  const {
    css,
    allowlist,
    prefixes = ['text', 'surface', 'background', 'border'],
    exemptTokens = DEFAULT_EXEMPT_PATTERNS,
  } = opts;

  if (!allowlist || allowlist.size === 0) {
    throw new Error('canonical-check.runtimeScan: allowlist is empty');
  }

  const defs = extractTokenDefinitions(css, prefixes);
  const violations = [];
  for (const token of defs) {
    if (isTokenExempt(token, exemptTokens)) continue;
    if (!allowlist.has(token)) violations.push(token);
  }
  violations.sort();

  return { violations, emittedCount: defs.size };
}

/**
 * Vitest-friendly assertion. Throws on the first violation with a message
 * naming the offending tokens. Convenience wrapper around `runtimeScan` for
 * generator-output tests.
 */
export function assertCanonicalCss(css, opts = {}) {
  const allowlist = opts.allowlist
    ?? parseAllowlistFromFile(opts.allowlistPath ?? resolveDefaultAllowlistPath());
  const result = runtimeScan({ ...opts, css, allowlist });
  if (result.violations.length > 0) {
    throw new Error(
      `canonical-check: emitted CSS contains ${result.violations.length} non-canonical token name(s):\n  ` +
      result.violations.join('\n  ') +
      `\n\nSource of truth: https://design.brikdesigns.com/docs/foundation/color`,
    );
  }
}

// ── SARIF report ───────────────────────────────────────────────────────────

export const SARIF_VERSION = '2.1.0';
export const SARIF_SCHEMA =
  'https://raw.githubusercontent.com/oasis-tcs/sarif-spec/master/Schemata/sarif-schema-2.1.0.json';
export const SARIF_RULE_ID = 'non-canonical-token-name';
export const DEFAULT_SARIF_FILE = 'canonical-check.sarif';

const INFO_URI = 'https://design.brikdesigns.com/docs/foundation/color';

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Locate every *whole-token* occurrence of `token` in `text`, 1-based.
 * The negative lookahead prevents `--surface` matching inside
 * `--surface-primary`. Lines that are pure `//` comments or carry a reasoned
 * `bds-lint-ignore` directive are skipped, mirroring `extractTokenReferences`,
 * so the region we point at is a line the scanner actually counted.
 */
function locateTokenInText(text, token) {
  const re = new RegExp(escapeRegExp(token) + '(?![a-z0-9-])', 'g');
  const out = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^[ \t]*\/\//.test(line) || waivesLine(line)) continue;
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(line)) !== null) {
      out.push({ line: i + 1, startColumn: m.index + 1, endColumn: m.index + 1 + token.length });
    }
  }
  return out;
}

/**
 * Build a SARIF 2.1.0 log from a scan result. Opt-in via `--report`; does not
 * touch the md/json output paths. The scan itself is location-free (Sets, for
 * speed), so this re-reads the offending files to derive line/column regions.
 *
 * Emits exactly one SARIF `result` per violation (per non-canonical token),
 * whose `locations[]` lists every occurrence — so `results.length` equals the
 * violation count while every offending line still surfaces as an annotation.
 * A token whose only occurrences sit on skipped lines yields a location-less
 * result (still valid SARIF; GitHub attaches it to the run rather than a line).
 *
 * @param {{ result: object, mode: 'source'|'runtime', cssFile?: string, cwd?: string }} args
 * @returns {object} SARIF 2.1.0 log
 */
export function buildSarif({ result, mode, cssFile, cwd = process.cwd() }) {
  const base = resolve(cwd) + sep;
  const relUri = (p) => {
    const abs = resolve(cwd, p);
    return (abs.startsWith(base) ? abs.slice(base.length) : p).split(sep).join('/');
  };

  const locationsFor = (file, token) => {
    let text;
    try {
      text = readFileSync(file, 'utf8');
    } catch (err) {
      // The scan already read this file, so a failure here is unexpected (race,
      // permissions). Warn and emit a location-less result rather than crash the
      // whole report — the violation is still recorded, just without a line.
      process.stderr.write(`canonical-check: could not re-read ${file} for SARIF location — ${err.message}\n`);
      return [];
    }
    return locateTokenInText(text, token).map((pos) => ({
      physicalLocation: {
        artifactLocation: { uri: relUri(file) },
        region: { startLine: pos.line, startColumn: pos.startColumn, endColumn: pos.endColumn },
      },
    }));
  };

  const makeResult = (token, locations) => {
    const r = {
      ruleId: SARIF_RULE_ID,
      level: 'error',
      message: {
        text:
          `Non-canonical token name "${token}" — not defined in BDS dist/tokens.css. ` +
          `Add it to the canonical registry first; inline aliases are not accepted. ` +
          `Source of truth: ${INFO_URI}`,
      },
      partialFingerprints: { tokenName: token },
    };
    if (locations.length > 0) r.locations = locations;
    return r;
  };

  const results =
    mode === 'source'
      ? result.violations.map(({ token, files }) =>
          makeResult(token, files.flatMap((f) => locationsFor(f, token))),
        )
      : result.violations.map((token) =>
          makeResult(token, cssFile ? locationsFor(cssFile, token) : []),
        );

  return {
    version: SARIF_VERSION,
    $schema: SARIF_SCHEMA,
    runs: [
      {
        tool: {
          driver: {
            name: 'canonical-check',
            informationUri: INFO_URI,
            rules: [
              {
                id: SARIF_RULE_ID,
                name: 'NonCanonicalTokenName',
                shortDescription: {
                  text: 'Token name is not in the canonical BDS registry (dist/tokens.css).',
                },
                helpUri: INFO_URI,
                defaultConfiguration: { level: 'error' },
              },
            ],
          },
        },
        results,
      },
    ],
  };
}

// ── CLI ──────────────────────────────────────────────────────────────────

const USAGE = `canonical-check — Canonical token-name enforcement for @brikdesigns/bds

Usage:
  canonical-check <path...>           Scan paths for non-canonical names
  canonical-check --css <file>        Scan a CSS file for non-canonical
                                      definitions (runtime mode — strict)
  canonical-check --allowlist <file>  Override allowlist source
                                      (default: node_modules/@brikdesigns/bds/dist/tokens.css)
  canonical-check --no-bridge         Ignore the compat-alias section of the allowlist
  canonical-check --bridge-paths <re> With --no-bridge: matching files may still read
                                      compat-alias names (comma-separated regexes)
  canonical-check --prefixes <list>   Comma-separated prefixes to scan
                                      (default: text,surface,background,border,color)
  canonical-check --exempt <patterns> Comma-separated regex of tokens to skip
  canonical-check --format md|json    Output format (default: md for TTY, json otherwise)
  canonical-check --report [file]     Also write a SARIF 2.1.0 report for GitHub
                                      code-scanning (default: canonical-check.sarif)
  canonical-check --help              Show this message

Exit codes:
  0  Clean — no non-canonical names detected
  1  Violations found
  2  Bad invocation (missing args, unreadable allowlist)

Source of truth: https://design.brikdesigns.com/docs/foundation/color
`;

function parseCliArgs(argv) {
  const opts = {
    paths: [],
    cssFile: null,
    allowlistPath: null,
    prefixes: null,
    exemptPatterns: null,
    format: null,
    reportPath: null,
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--css') opts.cssFile = argv[++i];
    else if (a === '--allowlist') opts.allowlistPath = argv[++i];
    else if (a === '--no-bridge') opts.noBridge = true;
    else if (a === '--bridge-paths') opts.bridgePaths = argv[++i].split(',').map((s) => new RegExp(s));
    else if (a === '--prefixes') opts.prefixes = argv[++i].split(',').map((s) => s.trim()).filter(Boolean);
    else if (a === '--exempt') opts.exemptPatterns = argv[++i].split(',').map((s) => new RegExp(s));
    else if (a.startsWith('--format=')) opts.format = a.slice('--format='.length);
    else if (a === '--format') opts.format = argv[++i];
    else if (a.startsWith('--report=')) opts.reportPath = a.slice('--report='.length);
    else if (a === '--report') {
      // Optional path. Only consume the next token when it looks like a report
      // file (`.sarif`/`.json`) — otherwise it's a scan path, so default the name.
      const next = argv[i + 1];
      if (next && !next.startsWith('-') && /\.(sarif|json)$/.test(next)) opts.reportPath = argv[++i];
      else opts.reportPath = DEFAULT_SARIF_FILE;
    }
    else if (a.startsWith('-')) {
      process.stderr.write(`canonical-check: unknown flag ${a}\n`);
      process.exit(2);
    }
    else opts.paths.push(a);
  }
  if (!opts.format) opts.format = process.stdout.isTTY ? 'md' : 'json';
  return opts;
}

function renderMarkdown(result, mode) {
  if (result.violations.length === 0) {
    return `canonical-check: clean — ${mode === 'runtime' ? result.emittedCount + ' definitions' : result.scannedFiles + ' files'} scanned, 0 non-canonical names\n`;
  }
  const lines = [];
  lines.push(`canonical-check: ${result.violations.length} non-canonical token name(s) — parallel taxonomy drift`);
  lines.push(`  Source of truth: https://design.brikdesigns.com/docs/foundation/color`);
  if (mode === 'source') {
    lines.push(`  Scanned ${result.scannedFiles} files against ${result.canonicalCount} canonical tokens`);
    lines.push('');
    for (const { token, files } of result.violations) {
      const where = files.slice(0, 3).map((f) => f.split(sep).slice(-3).join('/')).join(', ');
      lines.push(`  ${token}   (${where}${files.length > 3 ? `, +${files.length - 3} more` : ''})`);
    }
  } else {
    lines.push(`  Inspected ${result.emittedCount} emitted definitions`);
    lines.push('');
    for (const token of result.violations) lines.push(`  ${token}`);
  }
  lines.push('');
  lines.push('  If a name is canonical, add it to BDS dist/tokens.css first.');
  lines.push('  Inline aliases for non-canonical names are not accepted.');
  return lines.join('\n') + '\n';
}

function renderJson(result, mode) {
  return JSON.stringify({ mode, ...result }, null, 2) + '\n';
}

function writeSarifReport(path, sarif) {
  writeFileSync(path, JSON.stringify(sarif, null, 2) + '\n', 'utf8');
  process.stderr.write(`canonical-check: SARIF report written to ${path}\n`);
}

function main() {
  const opts = parseCliArgs(process.argv.slice(2));

  if (opts.help) {
    process.stdout.write(USAGE);
    process.exit(0);
  }

  const allowlistPath = opts.allowlistPath ?? resolveDefaultAllowlistPath();
  let allowlist;
  try {
    allowlist = parseAllowlistFromFile(allowlistPath, { includeBridge: !opts.noBridge });
  } catch (err) {
    process.stderr.write(`${err.message}\n`);
    process.exit(2);
  }

  if (allowlist.size < 20) {
    process.stderr.write(
      `canonical-check: allowlist parse returned only ${allowlist.size} names from ${allowlistPath}\n` +
      `  Expected 50+ canonical entries. Verify the file format.\n`,
    );
    process.exit(2);
  }

  const exemptTokens = opts.exemptPatterns ?? DEFAULT_EXEMPT_PATTERNS;
  const prefixes = opts.prefixes ?? DEFAULT_PREFIXES;

  if (opts.cssFile) {
    if (!existsSync(opts.cssFile)) {
      process.stderr.write(`canonical-check: --css file not found: ${opts.cssFile}\n`);
      process.exit(2);
    }
    const css = readFileSync(opts.cssFile, 'utf8');
    const result = runtimeScan({ css, allowlist, prefixes, exemptTokens });
    process.stdout.write(opts.format === 'json' ? renderJson(result, 'runtime') : renderMarkdown(result, 'runtime'));
    if (opts.reportPath) writeSarifReport(opts.reportPath, buildSarif({ result, mode: 'runtime', cssFile: opts.cssFile }));
    process.exit(result.violations.length > 0 ? 1 : 0);
  }

  if (opts.paths.length === 0) {
    process.stderr.write(USAGE);
    process.exit(2);
  }

  const bridgeAllowlist = opts.noBridge && opts.bridgePaths
    ? parseAllowlistFromFile(allowlistPath, { includeBridge: true })
    : null;
  const result = sourceScan({
    paths: opts.paths, allowlist, prefixes, exemptTokens,
    bridgePaths: opts.bridgePaths ?? [], bridgeAllowlist,
  });
  process.stdout.write(opts.format === 'json' ? renderJson(result, 'source') : renderMarkdown(result, 'source'));
  if (opts.reportPath) writeSarifReport(opts.reportPath, buildSarif({ result, mode: 'source' }));
  process.exit(result.violations.length > 0 ? 1 : 0);
}

// Entry-point detection — ESM doesn't have `require.main === module`. Compare
// the resolved file path of this module against argv[1]. Wrapped because exotic
// loaders (http imports, REPL) can make `fileURLToPath` throw on a non-file
// URL; if that happens, surface it on stderr rather than swallowing — silent
// "failed to detect entry" would mean main() never runs and the CLI looks dead.
const isCliEntry = (() => {
  try {
    // realpath, not resolve(): a bin run through a node_modules/.bin symlink has an
    // unresolved argv[1] while import.meta.url is already resolved (#2732).
    return !!process.argv[1] && existsSync(process.argv[1]) && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1]);
  } catch (err) {
    process.stderr.write(`canonical-check: could not determine CLI entry — ${err.message}\n`);
    return false;
  }
})();

if (isCliEntry) main();
