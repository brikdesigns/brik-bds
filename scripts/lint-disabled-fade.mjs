#!/usr/bin/env node

/**
 * Disabled-treatment check — every disabled control paints with the Figma
 * disabled trio, and nothing fades.
 *
 * ADR-028 once allowed two mechanisms: the **token swap**
 * (`--bds-background-disabled` / `--bds-text-disabled` / `--bds-border-disabled`)
 * for a control that paints its own fill, and an **opacity fade** on the
 * hand-written `--bds-state-disabled-opacity` for one that does not. #3338
 * retired the fade:
 *
 *   OPERATOR CHOSE 2026-11-29: Disabled → "Swap all to -disabled trio"
 *   (brik-bds#3338, issuecomment-7260935134).
 *
 * `-state` is not a naming segment (token-anatomy.mdx § formula), and the trio
 * is Figma-generated, so the swap is now the only mechanism. This gate holds
 * that line:
 *
 *   RULE A `disabled-opacity`      — any `opacity` in a disabled-scoped rule.
 *                                    The fade is gone, so a literal, a token
 *                                    and a `var()` fallback are all the fade.
 *   RULE A `muted-text-swap`       — `color: var(--bds-text-muted)` with no trio
 *                                    token: the fade's failure mode by hand
 *                                    (ADR-028 pt-4).
 *   RULE B `no-disabled-mechanism` — a component whose disabled-scoped rules
 *                                    never read the trio.
 *
 * The visual gate cannot see any of this: ADR-010 Q2 makes `disabled` an
 * `argTypes` control rather than a story, so most disabled states have no
 * baseline to move (#1697).
 *
 * Classification is selector-scoped: `:not(…)` groups are stripped before the
 * selector is tested, so `:hover:not(:disabled)` is an ENABLED rule and its
 * `opacity: 0.5` is not a disabled fade. TabBar carries six of those.
 *
 * Verdicts are per component (per CSS file), not per rule. A disabled-scoped
 * rule that only sets `cursor: not-allowed` or suppresses a hover is
 * SUPPORTING — it needs no mechanism of its own, because the mechanism lives on
 * another rule in the same file.
 *
 * Usage:
 *   node scripts/lint-disabled-fade.mjs           # gate; exit 1 on a violation
 *   node scripts/lint-disabled-fade.mjs --report  # full inventory, always exit 0
 *   node scripts/lint-disabled-fade.mjs --json    # machine-readable verdicts
 *   node scripts/lint-disabled-fade.mjs --root <dir>   # point at a fixture tree
 *
 * Escape hatch: `bds-lint-ignore disabled-fade — <reason>` on the offending
 * declaration line. A bare marker is rejected (#1469) — an ungated bypass of a
 * gate is not a gate.
 *
 * brik-bds#1697, #3338 (ADR-028 § Amendment 2026-11-29).
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import lintIgnore from './lib/bds-lint-ignore.cjs';

const { isBareLintIgnore, lintIgnoreReason, BARE_IGNORE_MESSAGE } = lintIgnore;

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/** `--flag value` override, so the suite can point the gate at fixtures. */
function argValue(flag) {
  const i = process.argv.indexOf(flag);
  return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : null;
}

const SCAN_ROOT = argValue('--root') ?? join(ROOT, 'components', 'ui');
const reportMode = process.argv.includes('--report');
const jsonMode = process.argv.includes('--json');

const RED = '\x1b[31m';
const YELLOW = '\x1b[33m';
const GREEN = '\x1b[32m';
const DIM = '\x1b[2m';
const NC = '\x1b[0m';

/** The Figma-generated disabled trio — the only disabled mechanism (#3338). */
const SWAP_TOKENS = [
  '--bds-background-disabled',
  '--bds-text-disabled',
  '--bds-border-disabled',
];

/** `.css` files under the scan root, one component per directory. */
function cssFiles(root) {
  const out = [];
  for (const entry of readdirSync(root).sort()) {
    const dir = join(root, entry);
    if (!statSync(dir).isDirectory()) continue;
    for (const file of readdirSync(dir).sort()) {
      if (file.endsWith('.css')) out.push({ component: entry, path: join(dir, file) });
    }
  }
  return out;
}

/**
 * A selector is disabled-scoped when the token `disabled` survives stripping
 * `:not(…)` groups. Without the strip, `:hover:not(:disabled)` reads as a
 * disabled rule and every enabled hover opacity in TabBar looks like a fade.
 */
function isDisabledScoped(selector) {
  const bare = selector.replace(/:not\([^)]*\)/g, '');
  return /:disabled|\[disabled\]|aria-disabled|--disabled/.test(bare);
}

/** 1-indexed line of `index` within `source`. */
function lineOf(source, index) {
  return source.slice(0, index).split('\n').length;
}

/**
 * Flat top-level rule scan. Declaration blocks in this repo's component CSS are
 * never nested (no native CSS nesting; `@media` wraps whole rules), so a
 * non-greedy `{…}` match is sufficient and needs no parser dependency.
 */
function disabledRules(css) {
  const rules = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(css)) !== null) {
    const selector = m[1].replace(/\/\*[\s\S]*?\*\//g, '').trim();
    if (!selector || selector.startsWith('@')) continue;
    if (!isDisabledScoped(selector)) continue;
    rules.push({
      selector: selector.split('\n').map((s) => s.trim()).filter(Boolean).join(' '),
      body: m[2],
      line: lineOf(css, m.index + m[1].length),
    });
  }
  return rules;
}

/**
 * Classify one disabled-scoped declaration block:
 *   `opacity`    — any opacity below 1; the fade #3338 retired (RULE A
 *                  violation). `opacity: 1` is a reset, not a fade.
 *   `swap`       — repaints with the disabled trio ✓
 *   `muted`      — `color: var(--text-muted)` and no trio token (pt-4 drift)
 *   `supporting` — cursor / hover suppression; no mechanism owed
 * Order matters: an opacity is a violation even alongside a swap.
 */
function classify(body) {
  const decls = body
    .split(';')
    .map((d) => d.trim())
    .filter(Boolean);

  for (const decl of decls) {
    const opacity = /^opacity\s*:\s*(.+)$/i.exec(
      decl.replace(/\/\*[\s\S]*?\*\//g, '').trim(),
    );
    // `opacity: 1` undoes an enabled-state dim (TabBar's on-color text
    // variants sit at 0.6) so the disabled grey reads true. It fades nothing.
    if (opacity && !/^1(\.0+)?$/.test(opacity[1].trim())) {
      return { kind: 'opacity', decl, value: opacity[1].trim() };
    }
  }

  if (SWAP_TOKENS.some((t) => body.includes(`var(${t})`))) {
    return { kind: 'swap' };
  }
  if (/color\s*:\s*var\(--bds-text-muted\)/.test(body)) {
    return { kind: 'muted' };
  }
  return { kind: 'supporting' };
}

/** The `bds-lint-ignore` line covering a declaration, if any. */
function ignoreFor(css, rule, decl) {
  const lines = css.split('\n');
  // Search the rule's own lines for the declaration, then read its ignore.
  for (let i = rule.line - 1; i < lines.length; i += 1) {
    const line = lines[i];
    if (decl && line.includes(decl.split(':')[0].trim()) && line.includes('bds-lint-ignore')) {
      return { line: i + 1, reason: lintIgnoreReason(line), bare: isBareLintIgnore(line) };
    }
    if (line.includes('}')) break;
  }
  return null;
}

const files = cssFiles(SCAN_ROOT);
/** component → { mechanisms:Set, rules:[{…, kind}] } */
const inventory = new Map();
const violations = [];

for (const { component, path } of files) {
  const css = readFileSync(path, 'utf8');
  const rel = relative(ROOT, path);
  for (const rule of disabledRules(css)) {
    const verdict = classify(rule.body);
    const entry = inventory.get(component) ?? { mechanisms: new Set(), rules: [] };
    entry.rules.push({ ...rule, ...verdict, file: rel });
    if (verdict.kind === 'swap') entry.mechanisms.add('swap');
    inventory.set(component, entry);

    if (verdict.kind === 'opacity' || verdict.kind === 'muted') {
      const ignore = verdict.decl ? ignoreFor(css, rule, verdict.decl) : null;
      if (ignore && !ignore.bare) {
        // A reasoned hatch exempts the component from RULE B as well. Without
        // this the hatch is not a hatch: suppressing the opacity leaves the
        // component with no mechanism, and the next rule fires on it anyway.
        entry.mechanisms.add('exempt');
        continue;
      }
      violations.push({
        rule: verdict.kind === 'opacity' ? 'disabled-opacity' : 'muted-text-swap',
        component,
        file: rel,
        line: rule.line,
        selector: rule.selector,
        detail:
          verdict.kind === 'opacity'
            ? `opacity: ${verdict.value}`
            : 'color: var(--bds-text-muted) with no disabled-trio token',
        bareIgnore: Boolean(ignore?.bare),
      });
    }
  }
}

// RULE B — a component with disabled-scoped CSS must read the trio.
// Supporting rules alone are not a treatment: they style a disabled control
// that nothing actually marks as disabled.
for (const [component, entry] of [...inventory].sort()) {
  if (entry.mechanisms.size > 0) continue;
  // An opacity or a muted swap already reported on this component is the same
  // root cause; a second line about the missing mechanism is noise.
  if (violations.some((v) => v.component === component)) continue;
  const first = entry.rules[0];
  violations.push({
    rule: 'no-disabled-mechanism',
    component,
    file: first.file,
    line: first.line,
    selector: first.selector,
    detail: `${entry.rules.length} disabled-scoped rule(s), none reading the ${SWAP_TOKENS.join(' / ')} trio`,
    bareIgnore: false,
  });
}

const swapCohort = [...inventory]
  .filter(([, e]) => e.mechanisms.has('swap'))
  .map(([c]) => c)
  .sort();

if (jsonMode) {
  console.log(JSON.stringify({ swapCohort, violations }, null, 2));
  process.exit(violations.length > 0 ? 1 : 0);
}

if (reportMode) {
  console.log('\n♿ Disabled treatments by component (ADR-028, #3338)\n');
  console.log(`  ── disabled trio ── ${DIM}${swapCohort.length} component(s)${NC}`);
  for (const component of swapCohort) {
    const rules = inventory.get(component).rules.filter((r) => r.kind === 'swap');
    console.log(`   ${GREEN}✓${NC} ${component} ${DIM}${rules.map((r) => `${r.file}:${r.line}`).join(', ')}${NC}`);
  }
  console.log('');
}

if (violations.length === 0) {
  console.log(
    `${GREEN}✓${NC} lint-disabled-fade: ${swapCohort.length} component(s), every disabled rule on the disabled trio.`,
  );
  process.exit(0);
}

console.log(`\n${RED}✗ lint-disabled-fade: ${violations.length} violation(s)${NC}\n`);
for (const v of violations) {
  console.log(`  ${v.file}:${v.line}  ${RED}${v.rule}${NC}  ${DIM}${v.component}${NC}`);
  console.log(`      ${DIM}selector:${NC} ${v.selector}`);
  console.log(`      ${v.detail}`);
  if (v.bareIgnore) console.log(`      ${YELLOW}${BARE_IGNORE_MESSAGE}${NC}`);
}
console.log(
  `\n${YELLOW}  A disabled state has no pixel baseline to move: ADR-010 Q2 makes \`disabled\`${NC}\n` +
    `${YELLOW}  an argTypes control, not a story, so the visual gate cannot see any of this${NC}\n` +
    `${YELLOW}  (#1697).${NC}\n\n` +
    `  Fix: paint the disabled state with the ${SWAP_TOKENS.join(' / ')}\n` +
    '  trio — text on the label, border on any outline, background only where the\n' +
    '  control paints a fill when enabled. No opacity (#3338). If the rule needs\n' +
    '  neither, add `bds-lint-ignore disabled-fade — <reason>` on the declaration.\n',
);
process.exit(1);
