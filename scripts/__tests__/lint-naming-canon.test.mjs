/**
 * Proof that lint-naming-canon actually fails, one planted violation per rule.
 *
 * ADR-033 § Enforcement requires exactly this: "Each rule below must be
 * demonstrated failing on a planted violation. A rule that only passes on the
 * current tree is not evidence it works." Every rule therefore gets a sabotage
 * case, and the fixture is asserted clean first so a failure can only come from
 * the sabotage.
 *
 * Four cases are regression guards for over-reach found while building the gate,
 * and they matter as much as the sabotage cases — a gate that flags correct code
 * gets suppressed, and a suppressed gate enforces nothing:
 *   • `--color-blue-light`   rule 1 does not judge a colour tail (§ 3); rule 7 does
 *   • `--font-weight-bold`   `bold` is font-weight's CSS keyword, not a step
 *   • `--border-width-thin`  longest-match: a property slot, NOT the `border`
 *                            colour purpose — this one silently vanished from a
 *                            passing run mid-build
 *   • `--font-family-body`   `Poppins` vs `Poppins, sans-serif` is one type
 */

import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const GATE = path.join(HERE, '..', 'lint-naming-canon.mjs');
const REPO = path.join(HERE, '..', '..');

/**
 * A registry that is clean under all five rules. Deliberately includes the
 * shapes the gate must NOT flag, so an over-reach shows up as a fixture failure
 * rather than as a passing test with a quiet false positive.
 */
const CLEAN_TOKENS = `:root {
  /* Colour Primitive — color-{family}-{step}, numeric steps (ADR-043 § 4). */
  --bds-color-blue-500: #2f6fed;
  --bds-color-blue-300: #9dbcf7;
  --bds-color-blue-800: #17408f;
  --bds-background-brand-primary: var(--bds-color-blue-500);
  --bds-text-negative: #b3261e;
  --bds-border-neutral: #d8d8d8;

  /* Property scales — numeric at Primitive. */
  --bds-font-size-100: 16px;
  --bds-space-400: 16px;
  --bds-border-width-100: 1px;
  --bds-border-width-md: 2px;
  --bds-duration-200: 200ms;

  /* CSS keyword families — no numeric or t-shirt step, so § 3 does not reach
     them and \`wide\` stays legal. Weight and line-height are CLOSED word
     scales (familySteps, #3429): \`bold\` / \`light\` / \`normal\` are on the
     list, a role word is not. */
  --bds-font-weight-bold: 700;
  --bds-font-weight-light: 300;
  --bds-font-line-height-normal: 1.5;
  --bds-letter-spacing-wide: 0.05em;
  --bds-breakpoint-wide: 1440px;

  /* Semantic roles — t-shirt at Semantic, plus a reset. */
  --bds-gap-none: 0;
  --bds-gap-xs: var(--bds-space-400);
  --bds-gap-md: var(--bds-space-400);
  --bds-gap-huge: var(--bds-space-400);
  --bds-icon-tiny: var(--bds-font-size-100);
  --bds-shadow-md: 0px 4px 12px rgba(0, 0, 0, 0.12);

  /* § Named exceptions — a shape constant, a role, a CSS keyword. */
  --bds-border-radius-100: 4px;
  --bds-border-radius-pill: 999px;
  --bds-content-width-md: 800px;
  --bds-content-width-full: 100%;
  --bds-shadow-overlay: 0px 4px 32px rgba(0, 0, 0, 0.24);
  --bds-iteration-infinite: infinite;
  --bds-aspect-16-9: 16 / 9;
  --bds-aspect-square: 1 / 1;

  /* One name, two spellings of ONE type — not a rule-2 collision. */
  --bds-font-family-body: Poppins;
  --bds-font-family-body: Poppins, sans-serif;
}
`;

const CLEAN_TSX = `export type BadgeTone = 'negative' | 'positive' | 'warning' | 'info' | 'neutral';
export type BadgeEmphasis = 'neutral' | 'brand' | 'accent';
export type BadgeAppearance = 'solid' | 'subtle' | 'outline';
export type BadgeDensity = 'comfortable' | 'compact';
// \`variant\` and \`status\` are per-component by § 2, so rule 5 must not reach them.
export type CardVariant = 'outlined' | 'elevated' | 'borderless';
export type AvatarStatus = 'online' | 'offline' | 'busy' | 'away';
`;

const CLEAN_CSS = `.bds-badge--tone-negative { color: var(--bds-text-negative); }
.bds-badge--tone-positive { color: var(--bds-text-negative); }
.bds-badge--emphasis-brand { color: var(--bds-text-negative); }
.bds-badge--appearance-solid { color: var(--bds-text-negative); }
.bds-badge--density-compact { color: var(--bds-text-negative); }
.bds-card--variant-outlined { color: var(--bds-text-negative); }
.bds-card__body--gap-md { gap: var(--bds-gap-md); }
.bds-card--disabled { opacity: 0.5; }
.bds-card--loading { opacity: 0.5; }
`;

/**
 * Rule 6 reads a separate tree (the CONSUMPTION side), so the fixture needs its
 * own. Clean means: canonical references, plus the two shapes the rule must not
 * flag — prose that names the retired family, which the ADR and the migration
 * notes both have to be able to do.
 */
const CLEAN_REFS = `/* The --*-status-* family was deleted in #1958; do not re-add one. */
.bds-badge--tone-negative { background: var(--bds-background-negative); }
.bds-badge--tone-info { background: var(--bds-surface-info); }
`;

/**
 * The service-line fixture. `information` is the case #1982 was filed for: it
 * is a service LINE, and rule 4 used to read it as the retired valence word and
 * print `--tone-info` — a migration that unmatches the selector from the class
 * ServiceTag.tsx actually emits.
 */
const CLEAN_SERVICE_CONFIG = `export type ServiceLine = 'brand' | 'marketing' | 'information' | 'product' | 'back-office' | 'service';
`;
const CLEAN_SERVICE_TSX = `import type { ServiceLine } from './service-config';
export interface ServiceTagProps { category: ServiceLine }
export function ServiceTag({ category }: ServiceTagProps) {
  return <span className={\`bds-service-tag--\${category}\`} />;
}
`;
const CLEAN_SERVICE_CSS = `.bds-service-tag--information { background: var(--bds-background-service-information); }
.bds-service-tag--marketing { background: var(--bds-background-service-marketing); }
.bds-service-tag--brand { background: var(--bds-background-service-brand); }
`;

/**
 * Run the gate over a fixture tree. `--no-baseline` by default so a case is
 * judged on its own, not against the repo's live baseline. `--refs` is always
 * pointed at the fixture too: left to its default it would scan the real
 * `components/`, `docs-site/`, … and every case would then depend on repo state.
 * `--figma` likewise: it defaults to the fixture's own tokens file, so every
 * name counts as Figma-born and only a rule-9 case (which passes `figma`) can
 * trip rule 9.
 */
function run({
  tokens = CLEAN_TOKENS, tsx = CLEAN_TSX, css = CLEAN_CSS, refs = CLEAN_REFS, refsDir,
  serviceConfig = CLEAN_SERVICE_CONFIG, serviceTsx = CLEAN_SERVICE_TSX, serviceCss = CLEAN_SERVICE_CSS,
  baseline, figma, args = [],
} = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'naming-canon-'));
  const tokensPath = path.join(dir, 'tokens.css');
  const componentsDir = path.join(dir, 'ui', 'Badge');
  fs.mkdirSync(componentsDir, { recursive: true });
  fs.writeFileSync(tokensPath, tokens);
  fs.writeFileSync(path.join(componentsDir, 'Badge.tsx'), tsx);
  fs.writeFileSync(path.join(componentsDir, 'Badge.css'), css);

  // Rule 4's carve-out sources its value list from this exact path, so every
  // fixture needs it — a missing one is a SCAN FAILED, which is the point.
  const serviceDir = path.join(dir, 'ui', 'ServiceTag');
  fs.mkdirSync(serviceDir, { recursive: true });
  if (serviceConfig !== null) fs.writeFileSync(path.join(serviceDir, 'service-config.ts'), serviceConfig);
  if (serviceTsx !== null) fs.writeFileSync(path.join(serviceDir, 'ServiceTag.tsx'), serviceTsx);
  if (serviceCss !== null) fs.writeFileSync(path.join(serviceDir, 'ServiceTag.css'), serviceCss);

  const refsPath = path.join(dir, 'refs');
  fs.mkdirSync(refsPath, { recursive: true });
  fs.writeFileSync(path.join(refsPath, 'consumer.css'), refs);

  const figmaPath = path.join(dir, 'figma-tokens.css');
  if (figma !== undefined && figma !== null) fs.writeFileSync(figmaPath, figma);

  const argv = [
    GATE, '--tokens', tokensPath, '--components', path.join(dir, 'ui'),
    '--refs', refsDir === undefined ? refsPath : refsDir, ...args,
  ];
  if (!args.includes('--figma')) argv.push('--figma', figma === undefined ? tokensPath : figmaPath);
  if (baseline === undefined) {
    argv.push('--no-baseline');
  } else {
    const bPath = path.join(dir, 'baseline.json');
    fs.writeFileSync(bPath, JSON.stringify(baseline));
    argv.push('--baseline', bPath);
  }
  // Findings go to stderr (stderr-for-progress, per brik-script-standards), so
  // stdout alone is empty on a passing run.
  const res = spawnSync('node', argv, { encoding: 'utf8', cwd: REPO });
  if (res.error) throw res.error;
  return { code: res.status, out: `${res.stdout ?? ''}${res.stderr ?? ''}` };
}

/** Append declarations inside the fixture's `:root` block. */
function withTokens(...decls) {
  return CLEAN_TOKENS.replace(/}\n$/, `${decls.map((d) => `  ${d}\n`).join('')}}\n`);
}

describe('lint-naming-canon — fixture', () => {
  it('the clean fixture passes all seven rules', () => {
    const { code, out } = run();
    expect(out).toMatch(/clean — 0 live violation/);
    expect(code).toBe(0);
  });
});

describe('rule 1 — step vocabulary (ADR-033 § 3)', () => {
  it('fails on a retired step word, and names the migration target', () => {
    const { code, out } = run({ tokens: withTokens('--bds-content-width-narrow: 640px;') });
    expect(code).toBe(1);
    expect(out).toMatch(/--bds-content-width-narrow — step `narrow` is retired for --bds-content-width-\* → `sm`/);
  });

  it('fails on a step word with no retirement entry — § 3 is default-deny', () => {
    const { code, out } = run({ tokens: withTokens('--bds-gap-gigantic: 99px;') });
    expect(code).toBe(1);
    expect(out).toMatch(/--bds-gap-gigantic — step `gigantic` is outside --bds-gap-\*'s vocabulary/);
  });

  // `tiny`/`huge`/`xxl` were this test's exemplars until #2594 un-retired them
  // (§ Amendments — ❖ Brik Foundations names those rungs). `standard` carries the
  // same per-family shape: deleted outright for --border-width-*, renamed elsewhere.
  it('per-family migration target — `standard` is deleted for --border-width-* but `md` elsewhere', () => {
    const out = run({ tokens: withTokens('--gap-standard: 2px;', '--border-width-standard: 2px;') }).out;
    expect(out).toMatch(/--gap-standard .*→ `md`/);
    expect(out).toMatch(/--border-width-standard .*deleted, not renamed/);
  });

  // § Amendments (#1285): `nano` admits three fixed rungs below `tiny`, for
  // --padding-* ONLY. The admit and the scope are both planted, so a gate that
  // drops the word or leaks it to every family goes red.
  it('admits the `nano` rungs on --padding-* (ADR-033 § Amendments, #1285)', () => {
    const { code, out } = run({ tokens: withTokens(
      '--bds-padding-tiny: var(--bds-space-400);',
      '--bds-padding-3nano: var(--bds-space-400);',
      '--bds-padding-2nano: var(--bds-space-400);',
      '--bds-padding-nano: var(--bds-space-400);',
    ) });
    expect(out).toMatch(/clean — 0 live violation/);
    expect(code).toBe(0);
  });

  it('denies the `nano` rungs outside --padding-* — the word is padding-only', () => {
    const { code, out } = run({ tokens: withTokens('--bds-gap-nano: var(--bds-space-400);', '--bds-icon-2nano: 4px;') });
    expect(code).toBe(1);
    expect(out).toMatch(/--bds-gap-nano — step `nano` is outside --bds-gap-\*'s vocabulary/);
    expect(out).toMatch(/--bds-icon-2nano — step `2nano` is outside --bds-icon-\*'s vocabulary/);
  });

  // § Amendments (#3058): the Figma `elevation` depths are --shadow-* steps.
  // The fixture already carries the t-shirt `--bds-shadow-md`, the same mixed
  // family the deprecated aliases leave for one minor, so this is the hard case.
  it('admits the shadow depths on --shadow-* (ADR-033 § Amendments, #3058)', () => {
    const { code, out } = run({ tokens: withTokens(
      '--bds-shadow-sunken: inset 0 2px 4px 0 rgba(0, 0, 0, 0.06);',
      '--bds-shadow-flat: 0 0 0 0 rgba(0, 0, 0, 0);',
      '--bds-shadow-subtle: 0 2px 4px 0 rgba(0, 0, 0, 0.06);',
      '--bds-shadow-raised: 0 4px 12px 0 rgba(0, 0, 0, 0.12);',
      '--bds-shadow-lifted: 0 4px 16px 0 rgba(0, 0, 0, 0.12);',
      '--bds-shadow-dramatic: 0 4px 32px 0 rgba(0, 0, 0, 0.24);',
    ) });
    expect(out).toMatch(/clean — 0 live violation/);
    expect(code).toBe(0);
  });

  it('denies the shadow depths outside --shadow-* — the words are shadow-only', () => {
    const { code, out } = run({ tokens: withTokens('--bds-gap-raised: var(--bds-space-400);') });
    expect(code).toBe(1);
    expect(out).toMatch(/--bds-gap-raised — step `raised` is outside --bds-gap-\*'s vocabulary/);
  });

  it('a § Named exception is not a step violation', () => {
    // `--content-width-full` and `--border-radius-pill` are in the clean fixture
    // inside families that DO take steps, so only the exception list keeps them green.
    const { code, out } = run();
    expect(out).not.toMatch(/content-width-full/);
    expect(out).not.toMatch(/border-radius-pill/);
    expect(code).toBe(0);
  });

  it('rule 1 does NOT judge a colour ramp rung — rule 7 does', () => {
    // Regression guard. Grouping by family puts `--bds-color-blue-500` (numeric)
    // beside `--bds-color-blue-light` (word), so without the colour carve-out ramp
    // rungs read as step-word violations under rule 1. The word step is still
    // red, but as rule 7 (ADR-043 § 4), never as a rule 1 step finding.
    const { code, out } = run({ tokens: withTokens('--bds-color-blue-light: #9dbcf7;') });
    expect(out).not.toMatch(/Rule 1/);
    expect(out).toMatch(/Rule 7/);
    expect(code).toBe(1);
  });

  it('does NOT flag a CSS keyword in a family that takes no steps', () => {
    // `--letter-spacing-wide` / `--breakpoint-wide` use a word § 3 retires as a
    // STEP word, but neither family ships a single numeric or t-shirt step, so
    // § 3 does not reach them.
    const { code, out } = run();
    expect(out).not.toMatch(/letter-spacing-wide|breakpoint-wide/);
    expect(code).toBe(0);
  });

  // #3429 (ADR-029 § Amendment): weight and line-height are keyed in
  // `familySteps`, so rule 1 judges them as a CLOSED list even though no
  // member is numeric or t-shirt. #3584 admits the four weight role aliases;
  // line height still carries none, and an unlisted word fails on either.
  it('judges a familySteps word scale as closed — listed words pass, any other fails (#3429, #3584)', () => {
    const clean = run({ tokens: withTokens(
      '--bds-font-weight-medium: 500;',
      '--bds-font-weight-semibold: 600;',
      '--bds-font-weight-label: var(--bds-font-weight-semibold);',
      '--bds-font-line-height-snug: 1.25;',
      '--bds-font-line-height-tight: 1.1;',
    ) });
    expect(clean.out).not.toMatch(/font-weight-|font-line-height-/);
    expect(clean.code).toBe(0);

    const { code, out } = run({ tokens: withTokens(
      '--bds-font-weight-zzlabel: var(--bds-font-weight-medium);',
      '--bds-font-line-height-heading: var(--bds-font-line-height-snug);',
    ) });
    expect(code).toBe(1);
    expect(out).toMatch(/--bds-font-weight-zzlabel — step `zzlabel` is outside --bds-font-weight-\*'s closed scale \(light \| regular \| medium \| semibold \| bold \| extrabold \| black \| display \| heading \| label \| body\)/);
    expect(out).toMatch(/--bds-font-line-height-heading — step `heading` is outside --bds-font-line-height-\*'s closed scale/);
  });

  it('longest slot wins — --border-width-thin is a property step, not a colour', () => {
    // Regression guard for the sharpest failure found while building this gate.
    // Keying the colour carve-out on the FIRST segment lets the `border` colour
    // purpose swallow `--border-width-*`, and the four violations ADR-033 § 3
    // names explicitly vanish from a green run.
    const { code, out } = run({ tokens: withTokens('--border-width-thin: 1px;') });
    expect(code).toBe(1);
    expect(out).toMatch(/--border-width-thin — step `thin` is retired/);
  });
});

describe('rule 2 — one name, two value types (ADR-033 § 5)', () => {
  it('fails on the --bds-box-shadow-md class: a length and a shadow list', () => {
    const { code, out } = run({
      tokens: withTokens('--bds-box-shadow-md: 8px;', '--bds-box-shadow-md: var(--bds-shadow-md);'),
    });
    expect(code).toBe(1);
    expect(out).toMatch(/--bds-box-shadow-md — defined with 2 value types — length at :\d+, list at :\d+/);
  });

  it('resolves var() to classify — skipping the ref hides the collision entirely', () => {
    // `var(--shadow-md)` is a shadow LIST, not a reference. A gate that treats a
    // ref as its own type sees one type and reports clean, which is exactly why
    // lint-token-shadowing cannot substitute for this rule.
    const json = JSON.parse(run({
      tokens: withTokens('--bds-box-shadow-md: 8px;', '--bds-box-shadow-md: var(--bds-shadow-md);'),
      args: ['--json'],
    }).out);
    const f = json.live.find((x) => x.rule === 2 && x.id === '--bds-box-shadow-md');
    expect(f).toBeDefined();
    expect(f.detail).toContain('list');
  });

  it('a bds-lint-ignore does NOT rescue a type collision', () => {
    // This is the whole boundary against lint-token-shadowing, which accepts the
    // marker. A marked override of a VALUE is a decision; a marked override of a
    // TYPE is one name carrying two concepts, and the marker cannot license it.
    const { code, out } = run({
      tokens: withTokens(
        '--bds-box-shadow-md: 8px;',
        '--bds-box-shadow-md: var(--bds-shadow-md); /* bds-lint-ignore — load-bearing override */',
      ),
    });
    expect(code).toBe(1);
    expect(out).toMatch(/--bds-box-shadow-md — defined with 2 value types/);
  });

  it('same type twice is not a collision', () => {
    const { code } = run({ tokens: withTokens('--bds-gap-md: 12px;') });
    expect(code).toBe(0);
  });

  it('does NOT manufacture a collision from a bare keyword', () => {
    // Regression guard: the clean fixture declares `--font-family-body` as
    // `Poppins` and as `Poppins, sans-serif`. One font stack, one with a
    // fallback — counting `keyword` as a distinct type made this a finding.
    const { code, out } = run();
    expect(out).not.toMatch(/font-family-body/);
    expect(code).toBe(0);
  });
});

describe('rule 3 — a union carries one axis (ADR-033 § 2)', () => {
  it('fails on a retired valence word, and names the canonical one', () => {
    const { code, out } = run({
      tsx: `${CLEAN_TSX}export type ToastVariant = 'success' | 'error' | 'info';\n`,
    });
    expect(code).toBe(1);
    expect(out).toMatch(/ToastVariant — retired valence word\(s\).*`error` → `negative`/);
    expect(out).toMatch(/`success` → `positive`/);
  });

  it('fails on a union mixing two closed axes', () => {
    // Badge's real shape: valence members plus a `brand` that belongs to emphasis.
    const { code, out } = run({
      tsx: `${CLEAN_TSX}export type BadgeStatus = 'positive' | 'warning' | 'brand';\n`,
    });
    expect(code).toBe(1);
    expect(out).toMatch(/BadgeStatus#mixed — mixes 2 axes \(emphasis \+ tone\)/);
  });

  it('fails on a retired axis value, and names the axis it moves to', () => {
    const { code, out } = run({
      tsx: `${CLEAN_TSX}export type SocialIconTone = 'grayscale' | 'brand';\n`,
    });
    expect(code).toBe(1);
    expect(out).toMatch(/retired axis value\(s\) `grayscale` → emphasis="neutral"/);
  });

  it('fails on a snake_case union value, read from the grammar casing rule (#3315)', () => {
    // StatusList's real shape before #3315.
    const { code, out } = run({
      tsx: `${CLEAN_TSX}export type StatusListStatus = 'complete' | 'in_progress' | 'on_hold';\n`,
    });
    expect(code).toBe(1);
    expect(out).toMatch(/StatusListStatus#casing — value\(s\) not lowercase kebab-case: `in_progress` → `in-progress`, `on_hold` → `on-hold`/);
  });

  it('does NOT judge casing on a quoted prop key inside a type expression', () => {
    const { code, out } = run({
      tsx: `${CLEAN_TSX}export type InputProps = Omit<Base, 'iconAfter' | 'iconBefore'> & { masked?: boolean };\n`,
    });
    expect(out).not.toMatch(/InputProps#casing/);
    expect(code).toBe(0);
  });

  it('fails on a valence word in a status union (#3315)', () => {
    // Card's real shape before #3315: `negative` where the lifecycle word is `failed`.
    const { code, out } = run({
      tsx: `${CLEAN_TSX}export type CardControlConnectionStatus = 'connected' | 'synced' | 'negative';\n`,
    });
    expect(code).toBe(1);
    expect(out).toMatch(/CardControlConnectionStatus#status-valence — valence word\(s\) `negative` in a status union/);
  });

  it('does NOT judge valence in a union that is not a status union', () => {
    // BadgeTone in the clean fixture is all valence words and stays clean.
    const { code, out } = run();
    expect(out).not.toMatch(/#status-valence/);
    expect(code).toBe(0);
  });

  it('fails on a retired step word in a size union, and names the rung (#3315)', () => {
    const { code, out } = run({
      tsx: `${CLEAN_TSX}export type PanelWidth = 'narrow' | 'md' | 'wide';\n`,
    });
    expect(code).toBe(1);
    expect(out).toMatch(/PanelWidth#step — retired step word\(s\) `narrow` → `sm`, `wide` → `lg`/);
  });

  it('a per-component variant or status union is not a mixed union', () => {
    // § 2 leaves `variant` (form) and `status` (presence/lifecycle) open
    // per-component, so neither rule 3 nor rule 5 may judge their members.
    const { code, out } = run();
    expect(out).not.toMatch(/CardVariant|AvatarStatus/);
    expect(code).toBe(0);
  });
});

describe('rule 3 — the name-identified orientation axis (§ Amendments, #2001)', () => {
  it('fails on a retired prop NAME even when the values are canonical', () => {
    // Stack's real shape: `horizontal`/`vertical` are already right, so only the
    // type name `direction` carries the drift — the value-based path is blind.
    const { code, out } = run({
      tsx: `${CLEAN_TSX}export type StackDirection = 'horizontal' | 'vertical';\n`,
    });
    expect(code).toBe(1);
    expect(out).toMatch(/StackDirection#name — type name carries the retired orientation word `direction` → `orientation`/);
  });

  it('fails on a retired value in a union the axis names', () => {
    const { code, out } = run({
      tsx: `${CLEAN_TSX}export type FieldLayout = 'stacked' | 'inline';\n`,
    });
    expect(code).toBe(1);
    expect(out).toMatch(/FieldLayout#name — type name carries the retired orientation word `layout` → `orientation`/);
    expect(out).toMatch(/FieldLayout#values — retired orientation value\(s\) `stacked` → `vertical`, `inline` → `horizontal`/);
  });

  it('does NOT flag a homonym whose values are not the axis (value-corroboration)', () => {
    // `SortDirection = 'asc' | 'desc' | 'none'` shares the word `direction` but
    // is not the orientation axis — the member check keeps it out.
    const { code, out } = run({
      tsx: `${CLEAN_TSX}export type SortDirection = 'asc' | 'desc' | 'none';\n`,
    });
    expect(out).not.toMatch(/SortDirection/);
    expect(code).toBe(0);
  });

  it('does NOT flag a canonically-named union with canonical values', () => {
    const { code, out } = run({
      tsx: `${CLEAN_TSX}export type DividerOrientation = 'horizontal' | 'vertical';\n`,
    });
    expect(out).not.toMatch(/DividerOrientation/);
    expect(code).toBe(0);
  });

  it('does NOT retire `inline` on an unrelated per-component axis', () => {
    // `SheetEditTarget = 'inline' | 'page'` — `inline` means edit-in-place, not
    // orientation. Scoping the retirement to name-identified unions leaves it be.
    const { code, out } = run({
      tsx: `${CLEAN_TSX}export type SheetEditTarget = 'inline' | 'page';\n`,
    });
    expect(out).not.toMatch(/SheetEditTarget/);
    expect(code).toBe(0);
  });
});

describe('rule 4 — a BEM modifier carries its axis prefix (ADR-033 § 4)', () => {
  it('fails on a bare modifier', () => {
    const { code, out } = run({ css: `${CLEAN_CSS}.bds-badge--marketing { color: red; }\n` });
    expect(code).toBe(1);
    expect(out).toMatch(/--marketing — bare modifier — needs its axis prefix/);
  });

  it('names the axis when the bare value belongs to a closed list', () => {
    // `.bds-badge--positive` beside `.bds-banner--tone-negative` is the defect
    // ADR-033 § 4 exists to close: one concept, two class shapes.
    const { code, out } = run({ css: `${CLEAN_CSS}.bds-badge--positive { color: red; }\n` });
    expect(code).toBe(1);
    expect(out).toMatch(/--positive — bare modifier — `--tone-positive`, needs its axis prefix/);
  });

  it('fails on a retired word even when the prefix is present', () => {
    const { code, out } = run({ css: `${CLEAN_CSS}.bds-banner--tone-error { color: red; }\n` });
    expect(code).toBe(1);
    expect(out).toMatch(/--tone-error — retired valence word `error` → `negative`/);
  });

  it('a boolean state adjective is not an axis value — `collapsible`', () => {
    // Regression guard for #1961, which turned `main` red. Breadcrumb applies
    // `--collapsible` on a predicate (`isIntermediate && collapses`,
    // Breadcrumb.tsx:104) — a boolean state, ADR-008 § 3's territory, not a
    // choice along an axis. Baselining it would have recorded correct code as
    // debt. `collapsed` was already on the list; the adjective form was not.
    const { code, out } = run({ css: `${CLEAN_CSS}.bds-breadcrumb__item--collapsible { opacity: 0; }\n` });
    expect(out).not.toMatch(/--collapsible/);
    expect(code).toBe(0);
  });

  it('a boolean state modifier is not an axis value', () => {
    // `--disabled` is the presence of a state, not a choice along an axis, so
    // ADR-008 § 3 governs it and § 4 does not reach it. Both are in the fixture.
    const { code, out } = run();
    expect(out).not.toMatch(/--disabled|--loading/);
    expect(code).toBe(0);
  });

  it('admits the boolean-sourced modifiers #1927 kind A classified', () => {
    // Each is emitted from a boolean prop or predicate on every block that uses
    // it: `highlighted && …` (PricingCard.tsx:73), `isClickable ? … : …--non-clickable`
    // (ProgressStepper.tsx:305), `wrap ? …--wrap : …--nowrap` (TagGroup.tsx:38),
    // `Boolean(iconBefore) && …` (TextInput.tsx:118). All 27 were rule-4 findings
    // before the set grew, so this fails against the old list.
    const admitted = [
      'clickable', 'non-clickable', 'exiting', 'flash', 'highlighted',
      'indeterminate', 'interactive', 'sortable', 'today', 'placeholder', 'last',
      'origin', 'pulse', 'full-width', 'auto-width', 'icon-only', 'no-border', 'bordered', 'wrap',
      'nowrap', 'has-dot', 'has-errors', 'has-icon', 'has-icon-after',
      'has-icon-before', 'has-media', 'has-tabs', 'has-trailing', 'with-control', 'with-description',
    ];
    const css = CLEAN_CSS + admitted.map((m) => `.bds-badge--${m} { opacity: 1; }\n`).join('');
    const { code, out } = run({ css });
    for (const m of admitted) expect(out).not.toMatch(new RegExp(`--${m} — `));
    expect(code).toBe(0);
  });

  it('does NOT admit a word one block emits from an axis value', () => {
    // The set is keyed by word, so it holds only words that are boolean
    // everywhere. `with-pricing-card` is a Hero `layout` value, `scroll` is a
    // TabBar `overflow` value, and `pulse` was one of Badge's three CSS-only
    // animations until #1927 moved them onto `--motion-*`. A `has-` / `with-` prefix rule would have hidden the first.
    const css = `${CLEAN_CSS}.bds-badge--with-pricing-card { color: red; }\n`
      + '.bds-badge--scroll { color: red; }\n';
    const { code, out } = run({ css });
    expect(code).toBe(1);
    expect(out).toMatch(/--with-pricing-card — bare modifier/);
    expect(out).toMatch(/--scroll — bare modifier/);
  });
});

describe('rule 4 — the service-line carve-out (§ Named exceptions, #1982)', () => {
  it('does NOT flag a service line on a block that emits from a ServiceLine value', () => {
    // The whole bug: `--information` is the Information service line, and the
    // gate used to print `--tone-info` for it.
    const { code, out } = run();
    expect(out).not.toMatch(/--information/);
    expect(out).toMatch(/clean — 0 live violation/);
    expect(code).toBe(0);
  });

  it('AC #2 — the same value on a NON-service block still fails', () => {
    const { code, out } = run({ css: `${CLEAN_CSS}\n.bds-badge--information { color: red; }` });
    expect(code).toBe(1);
    expect(out).toMatch(/✗ --information/);
    expect(out).toMatch(/Badge\.css/);
  });

  it('one non-service occurrence keeps the whole file reportable', () => {
    // Two blocks in one file, one of them not a service emitter. Exempting the
    // (mod, file) pair on the strength of the service block alone would hide it.
    const { code, out } = run({
      serviceCss: `${CLEAN_SERVICE_CSS}\n.bds-service-legend--information { color: red; }`,
    });
    expect(code).toBe(1);
    expect(out).toMatch(/✗ --information/);
  });

  it('importing ServiceLine is not enough — the block must emit from it (the Card case)', () => {
    // Card imports ServiceLine and derives a type from it, but paints
    // `.bds-card--brand` from an unrelated `variant`. A directory- or
    // import-level test would exempt that and hide a real § 4 finding.
    const { code, out } = run({
      tsx: `import type { ServiceLine } from '../ServiceTag/service-config';
export type CardServiceLine = Exclude<ServiceLine, 'service'>;
export type CardVariant = 'brand' | 'plain';
export interface CardProps { variant: CardVariant; serviceLine?: CardServiceLine }
export function Card({ variant }: CardProps) {
  return <div className={\`bds-card--\${variant}\`} />;
}`,
      css: '.bds-card--brand { border: 1px solid red; }',
    });
    expect(code).toBe(1);
    expect(out).toMatch(/✗ --brand/);
  });

  it('the value list is SOURCED — a renamed ServiceLine type is a SCAN FAILURE', () => {
    const { code, out } = run({ serviceConfig: 'export type ServiceCategory = \'brand\';' });
    expect(out).toMatch(/SCAN FAILED/);
    expect(out).toMatch(/ServiceLine/);
    expect(code).toBe(2);
  });

  it('a carve-out that matches nothing never reads as clean', () => {
    // The silent-failure mode: the emission regex stops matching, no block is
    // exempt, and the carve-out is gone. It must fail on the denominator, not
    // quietly re-flag every service line as a naming violation.
    const { code, out } = run({ serviceTsx: 'export const nothing = 1;' });
    expect(out).toMatch(/SCAN FAILED/);
    expect(out).toMatch(/service-line blocks/);
    expect(code).toBe(2);
  });
});

describe('rule 5 — default-deny (ADR-033 § 6)', () => {
  it('fails on a novel word in a governed union', () => {
    const { code, out } = run({
      tsx: `${CLEAN_TSX}export type AlertTone = 'negative' | 'catastrophic';\n`,
    });
    expect(code).toBe(1);
    expect(out).toMatch(/AlertTone\.catastrophic — `catastrophic` is on no closed list for the tone axis/);
    expect(out).toMatch(/needs a § 6 amendment/);
  });

  it('fails on a novel word behind a governed modifier prefix', () => {
    const { code, out } = run({ css: `${CLEAN_CSS}.bds-badge--tone-emergency { color: red; }\n` });
    expect(code).toBe(1);
    expect(out).toMatch(/--tone-emergency — `emergency` is on no closed list for the tone axis/);
  });

  it('does not double-report a word rule 3 already retired', () => {
    const json = JSON.parse(run({
      tsx: `${CLEAN_TSX}export type AlertTone = 'negative' | 'error';\n`,
      args: ['--json'],
    }).out);
    expect(json.live.filter((f) => f.rule === 3 && f.id === 'AlertTone')).toHaveLength(1);
    expect(json.live.filter((f) => f.rule === 5 && f.id.startsWith('AlertTone'))).toHaveLength(0);
  });

  it('every word on the closed list passes', () => {
    // The fixture's BadgeTone / BadgeEmphasis / BadgeAppearance / BadgeDensity
    // unions are exactly § 1 and § 2's lists.
    const { code } = run();
    expect(code).toBe(0);
  });
});

describe('rule 5 — colour role default-deny (#3478)', () => {
  it('fails on --bds-background-section-1: `section` is a non-colour role', () => {
    // The #3478 repro: an agent proposed this name and every rule passed it.
    const { code, out } = run({
      tokens: CLEAN_TOKENS.replace(':root {', ':root {\n  --bds-background-section-1: var(--bds-color-blue-300);'),
    });
    expect(code).toBe(1);
    expect(out).toMatch(/--bds-background-section-1 — colour role `section` is on no closed list/);
  });

  it('fails on an invented role under each colour purpose', () => {
    const json = JSON.parse(run({
      tokens: CLEAN_TOKENS.replace(':root {', ':root {\n  --bds-text-section-2: #000;\n  --bds-surface-band-1: #fff;'),
      args: ['--json'],
    }).out);
    const ids = json.live.filter((f) => f.rule === 5).map((f) => f.id);
    expect(ids).toEqual(expect.arrayContaining(['--bds-text-section-2', '--bds-surface-band-1']));
  });

  it('does NOT judge a property slot that shares a colour purpose\'s prefix', () => {
    // --bds-border-width-* keys to the `border-width` slot, longest match first.
    const json = JSON.parse(run({ args: ['--json'] }).out);
    expect(json.live.filter((f) => f.rule === 5 && f.id.startsWith('--bds-border-width'))).toHaveLength(0);
  });

  it('every colour Semantic in the real Figma-generated files passes', () => {
    // The list is derived from these files; a word Figma emits must never fail.
    const figma = ['figma-tokens.css', 'figma-tokens-dark.css']
      .map((f) => fs.readFileSync(path.join(REPO, 'tokens', f), 'utf8')).join('\n');
    const json = JSON.parse(run({ tokens: `${CLEAN_TOKENS}\n${figma}`, args: ['--json', '--rule', '5'] }).out);
    expect(json.live.filter((f) => f.id.startsWith('--bds-'))).toEqual([]);
  });
});

describe('rule 5 — `inverse` on the emphasis axis (§ Amendments, #2279)', () => {
  it('admits `inverse` in a governed emphasis union', () => {
    // #2274's real shape. Before the amendment this was the finding that
    // blocked it: `inverse` is on no closed list for the emphasis axis.
    const { code, out } = run({
      tsx: `${CLEAN_TSX}export type SocialIconEmphasis = 'neutral' | 'brand' | 'accent' | 'inverse';\n`,
    });
    expect(out).not.toMatch(/SocialIconEmphasis/);
    expect(code).toBe(0);
  });

  it('admits it behind the governed modifier prefix too', () => {
    const { code, out } = run({
      css: `${CLEAN_CSS}.bds-social-icon--emphasis-inverse { background-color: red; }\n`,
    });
    expect(out).not.toMatch(/emphasis-inverse/);
    expect(code).toBe(0);
  });

  it('still denies a neighbouring word the amendment did NOT admit', () => {
    // `on-color` was the neighbour here until #1983 gave it a caller and a § 6
    // amendment. Default-deny has to keep holding for any other word, or the
    // amendments read as "open the axis".
    const { code, out } = run({
      tsx: `${CLEAN_TSX}export type ChipEmphasis = 'neutral' | 'knockout';\n`,
    });
    expect(code).toBe(1);
    expect(out).toMatch(/ChipEmphasis\.knockout — `knockout` is on no closed list for the emphasis axis/);
    expect(out).toMatch(/needs a § 6 amendment/);
  });

  it('makes a variant union\'s emphasis + tone mixing visible to rule 3', () => {
    // The shape #2279 surfaced on Button — planted on a non-exempt name so the
    // gate keeps catching it. Before `inverse` was on a closed list, only
    // `negative`/`positive` were claimed — one axis, so mixedAxes() returned
    // null and the union read as clean.
    const { code, out } = run({
      tsx: `${CLEAN_TSX}export type ChipVariant = 'primary' | 'ghost' | 'inverse' | 'negative';\n`,
    });
    expect(code).toBe(1);
    expect(out).toMatch(/ChipVariant#mixed — mixes 2 axes \(emphasis \+ tone\)/);
  });
});

describe('rule 3 — Button\'s curated style list (§ Amendments, #3275)', () => {
  it('skips the mixed-axis check for ButtonVariant only', () => {
    const { code, out } = run({
      tsx: `${CLEAN_TSX}export type ButtonVariant = 'primary' | 'outline' | 'inverse' | 'on-color' | 'negative' | 'negative-outline' | 'positive';\n`,
    });
    expect(out).not.toMatch(/ButtonVariant#mixed/);
    expect(code).toBe(0);
  });

  it('still runs the retired-word check on ButtonVariant', () => {
    const { code, out } = run({
      tsx: `${CLEAN_TSX}export type ButtonVariant = 'primary' | 'error';\n`,
    });
    expect(code).toBe(1);
    expect(out).toMatch(/ButtonVariant — retired valence word/);
  });
});

describe('rule 3 — Dialog and Modal confirm styles (§ Amendments, #3317)', () => {
  // Positive control: the same members under a name outside the set are
  // flagged (the ChipVariant case above), so a pass here is the set, not blindness.
  it.each(['DialogVariant', 'ModalConfirmVariant'])('skips the mixed-axis check for %s', (name) => {
    const { code, out } = run({
      tsx: `${CLEAN_TSX}export type ${name} = 'primary' | 'ghost' | 'inverse' | 'negative';\n`,
    });
    expect(out).not.toMatch(new RegExp(`${name}#mixed`));
    expect(code).toBe(0);
  });

  it('still runs the retired-word check on DialogVariant', () => {
    const { code, out } = run({
      tsx: `${CLEAN_TSX}export type DialogVariant = 'default' | 'destructive';\n`,
    });
    expect(code).toBe(1);
    expect(out).toMatch(/DialogVariant — retired valence word/);
  });
});

describe('rule 4 + 5 — the `span` axis (§ Amendments, #2930)', () => {
  it('admits the axis-prefixed modifier Field emits for span="full"', () => {
    // Before the amendment this was `✗ --span-full — bare modifier`: `span` was
    // on no axis list, so the gate could not tell it from an invented prefix.
    const { code, out } = run({
      css: `${CLEAN_CSS}.bds-field--span-full { grid-column: 1 / -1; }\n`,
    });
    expect(out).not.toMatch(/span-full/);
    expect(code).toBe(0);
  });

  it('admits `full` in a governed span union', () => {
    const { code, out } = run({
      tsx: `${CLEAN_TSX}export type FieldSpan = 'full';\n`,
    });
    expect(out).not.toMatch(/FieldSpan/);
    expect(code).toBe(0);
  });

  it('does not read `full` on an unrelated union as span', () => {
    // PageHeaderVariant's real shape, `full` meaning "every slot renders". With
    // `full` claimed by value, rule 3 read this as `density + span` and failed
    // code this amendment does not touch.
    const { code, out } = run({
      tsx: `${CLEAN_TSX}export type HeaderVariant = 'full' | 'compact' | 'tabs-only';\n`,
    });
    expect(out).not.toMatch(/HeaderVariant/);
    expect(code).toBe(0);
  });

  it('still denies a bare `--full` — the prefix is what the amendment admits', () => {
    const { code, out } = run({
      css: `${CLEAN_CSS}.bds-field--full { grid-column: 1 / -1; }\n`,
    });
    expect(code).toBe(1);
    expect(out).toMatch(/--full — bare modifier/);
  });

  it('still denies a neighbouring value the amendment did NOT admit', () => {
    // `half` is the same axis by the same reasoning and has no caller; the axis
    // is closed to `full`, or the amendment read as "open the axis".
    const { code, out } = run({
      tsx: `${CLEAN_TSX}export type ChipSpan = 'full' | 'half';\n`,
    });
    expect(code).toBe(1);
    expect(out).toMatch(/ChipSpan\.half/);
  });
});

describe('rule 4 — the `ratio` axis (§ Amendments, #2037)', () => {
  it('admits the axis-prefixed modifiers Split and Frame emit from `ratio`', () => {
    const { code, out } = run({
      css: `${CLEAN_CSS}.bds-split--ratio-60-40 { grid-template-columns: 3fr 2fr; }\n.bds-frame--ratio-square { aspect-ratio: 1; }\n`,
    });
    expect(out).not.toMatch(/ratio-/);
    expect(code).toBe(0);
  });

  it('still denies a bare ratio value — the prefix is what the amendment admits', () => {
    const { code, out } = run({
      css: `${CLEAN_CSS}.bds-split--60-40 { grid-template-columns: 3fr 2fr; }\n`,
    });
    expect(code).toBe(1);
    expect(out).toMatch(/--60-40 — bare modifier/);
  });
});

describe('rule 4 + 5 — the fit · anchor · resize · marker · underline · measure axes (§ Amendments, #1927)', () => {
  it('admits the axis-prefixed modifiers components already emit', () => {
    // Every one was a baselined `bare modifier` until the axes were admitted:
    // the prefix was right, the gate just had no axis list to read it against.
    const { code, out } = run({
      css: `${CLEAN_CSS}.bds-frame--fit-cover { object-fit: cover; }
.bds-frame--anchor-height { height: 100%; }
.bds-text-area--resize-vertical { resize: vertical; }
.bds-bullet-list--marker-decimal { list-style: decimal; }
.bds-text-link--underline-hover { text-decoration: none; }
.bds-section-header--measure-md { max-width: 60ch; }
`,
    });
    expect(out).not.toMatch(/--(fit|anchor|resize|marker|underline|measure)-/);
    expect(code).toBe(0);
  });

  it('still denies a value the amendment did NOT admit', () => {
    const { code, out } = run({ css: `${CLEAN_CSS}.bds-frame--fit-stretch { object-fit: fill; }\n` });
    expect(code).toBe(1);
    expect(out).toMatch(/--fit-stretch — `stretch` is on no closed list for the fit axis/);
  });

  it('still denies a novel member in a governed union', () => {
    const { code, out } = run({
      tsx: `${CLEAN_TSX}export type ListMarker = 'disc' | 'square';\n`,
    });
    expect(code).toBe(1);
    expect(out).toMatch(/ListMarker\.square — `square` is on no closed list for the marker axis/);
  });

  it('does not read shared values on an unrelated union as these axes', () => {
    // DividerSpacing's real shape. `none` and `sm/md/lg` are on the resize,
    // measure and marker lists too; claiming them by value would make rule 3
    // read this as mixed.
    const { code, out } = run({
      tsx: `${CLEAN_TSX}export type DividerSpacing = 'none' | 'sm' | 'md' | 'lg';\n`,
    });
    expect(out).not.toMatch(/DividerSpacing/);
    expect(code).toBe(0);
  });
});

describe('rule 4 + 5 — the `columns` axis (§ Amendments, #1927)', () => {
  it('admits the axis-prefixed modifiers Grid and FieldGrid emit from `columns`', () => {
    const { code, out } = run({
      css: `${CLEAN_CSS}.bds-grid--columns-3 { grid-template-columns: repeat(3, 1fr); }
.bds-grid--columns-auto-fit { grid-template-columns: repeat(auto-fit, 1fr); }
.bds-field-grid--columns-2 { container-type: inline-size; }
`,
    });
    expect(out).not.toMatch(/columns-/);
    expect(code).toBe(0);
  });

  it('still denies the retired `cols` spelling and a bare auto-sizing keyword', () => {
    const { code, out } = run({
      css: `${CLEAN_CSS}.bds-grid--cols-3 { grid-template-columns: repeat(3, 1fr); }\n.bds-grid--auto-fit { grid-template-columns: repeat(auto-fit, 1fr); }\n`,
    });
    expect(code).toBe(1);
    expect(out).toMatch(/--cols-3 — bare modifier/);
    expect(out).toMatch(/--auto-fit — bare modifier/);
  });

  it('still denies a count the amendment did NOT admit', () => {
    const { code, out } = run({ css: `${CLEAN_CSS}.bds-grid--columns-7 { grid-template-columns: repeat(7, 1fr); }\n` });
    expect(code).toBe(1);
    expect(out).toMatch(/--columns-7 — `7` is on no closed list for the columns axis/);
  });

  it('still denies a novel member in a governed union', () => {
    const { code, out } = run({
      tsx: `${CLEAN_TSX}export type TileColumns = 'auto-fit' | 'masonry';\n`,
    });
    expect(code).toBe(1);
    expect(out).toMatch(/TileColumns\.masonry — `masonry` is on no closed list for the columns axis/);
  });
});

describe('rule 4 + 5 — the `spacing` axis (§ Amendments, #1927)', () => {
  it('admits the axis-prefixed modifiers Divider, DataSection and SheetSection emit from `spacing`', () => {
    const { code, out } = run({
      css: `${CLEAN_CSS}.bds-divider--spacing-sm { margin-top: 8px; }
.bds-data-section--spacing-lg + .bds-data-section { margin-top: 24px; }
.bds-sheet-section--spacing-md + .bds-sheet-section { margin-top: 16px; }
`,
    });
    expect(out).not.toMatch(/spacing-/);
    expect(code).toBe(0);
  });

  it('still denies a rung the amendment did NOT admit', () => {
    const { code, out } = run({ css: `${CLEAN_CSS}.bds-divider--spacing-xl { margin-top: 32px; }\n` });
    expect(code).toBe(1);
    expect(out).toMatch(/--spacing-xl — `xl` is on no closed list for the spacing axis/);
  });

  it('still denies a novel member in a governed union', () => {
    const { code, out } = run({
      tsx: `${CLEAN_TSX}export type PanelSpacing = 'md' | 'loose';\n`,
    });
    expect(code).toBe(1);
    expect(out).toMatch(/PanelSpacing\.loose — `loose` is on no closed list for the spacing axis/);
  });
});

describe('rule 4 + 5 — the `corner` axis (§ Amendments, #1927)', () => {
  it('admits the axis-prefixed modifiers TaskConsole emits from `position` as `corner`', () => {
    const { code, out } = run({
      css: `${CLEAN_CSS}.bds-task-console--corner-bottom-right { bottom: 16px; right: 16px; }
.bds-task-console--corner-bottom-left { bottom: 16px; left: 16px; }
`,
    });
    expect(out).not.toMatch(/corner-/);
    expect(code).toBe(0);
  });

  it('still denies the bare corner modifier', () => {
    const { code, out } = run({ css: `${CLEAN_CSS}.bds-task-console--bottom-right { bottom: 16px; }\n` });
    expect(code).toBe(1);
    expect(out).toMatch(/--bottom-right/);
  });

  it('still denies a corner the amendment did NOT admit', () => {
    const { code, out } = run({ css: `${CLEAN_CSS}.bds-task-console--corner-top-left { top: 16px; }\n` });
    expect(code).toBe(1);
    expect(out).toMatch(/--corner-top-left — `top-left` is on no closed list for the corner axis/);
  });

  it('still denies a novel member in a governed union', () => {
    const { code, out } = run({
      tsx: `${CLEAN_TSX}export type ConsoleCorner = 'bottom-right' | 'top-left';\n`,
    });
    expect(code).toBe(1);
    expect(out).toMatch(/ConsoleCorner\.top-left — `top-left` is on no closed list for the corner axis/);
  });
});

describe('rule 4 + 5 — the `service-line` axis (§ Amendments, #1927)', () => {
  it('admits the five service-line modifiers Card emits from `serviceLine`, `information` included', () => {
    const { code, out } = run({
      css: `${CLEAN_CSS}.bds-card--service-line-brand { color: red; }
.bds-card--service-line-marketing { color: red; }
.bds-card--service-line-information { color: red; }
.bds-card--service-line-product { color: red; }
.bds-card--service-line-back-office { color: red; }
`,
    });
    expect(out).not.toMatch(/service-line-/);
    expect(code).toBe(0);
  });

  it('still flags `information` as retired valence on an axis whose list does not hold it', () => {
    const { code, out } = run({ css: `${CLEAN_CSS}.bds-alert--tone-information { color: red; }\n` });
    expect(code).toBe(1);
    expect(out).toMatch(/--tone-information — retired valence word `information` → `info`/);
  });

  it('denies the retired `--tint-*` spelling', () => {
    const { code, out } = run({ css: `${CLEAN_CSS}.bds-card--tint-brand { color: red; }\n` });
    expect(code).toBe(1);
    expect(out).toMatch(/--tint-brand/);
  });

  it('denies a service line the amendment did NOT admit (the deprecated `service` alias)', () => {
    const { code, out } = run({ css: `${CLEAN_CSS}.bds-card--service-line-service { color: red; }\n` });
    expect(code).toBe(1);
    expect(out).toMatch(/--service-line-service — `service` is on no closed list for the service-line axis/);
  });
});

describe('rule 6 — the deleted --*-status-* family cannot come back (§ Token families)', () => {
  it('fails on a var() reference to a deleted name', () => {
    const { code, out } = run({ refs: '.x { background: var(--surface-status-warning); }' });
    expect(code).toBe(1);
    expect(out).toMatch(/Rule 6/);
    expect(out).toMatch(/--surface-status-warning/);
  });

  it('routes a retired valence word through § 1 — negative, never `error`', () => {
    const { out } = run({ refs: '.x { background: var(--background-status-error); }' });
    expect(out).toMatch(/→ `--bds-background-negative`/);
    // The derived target is the dangerous one: dropping the `status-` segment
    // yields `--background-error`, which is not a token. #1982 is the same
    // failure one rule over — a gate printing a migration that breaks the build.
    expect(out).not.toMatch(/--background-error/);
  });

  it('fails on the docs-site cssVar form, which no var()-shaped grep finds', () => {
    const { code, out } = run({
      refs: "export const S = [{ name: 'p', cssVar: '--background-status-purple' }];",
    });
    expect(code).toBe(1);
    expect(out).toMatch(/reference is a cssVar/);
    expect(out).toMatch(/→ `--bds-background-accent-purple`/);
  });

  it('does NOT flag prose that names the retired family — the ADR has to be writable', () => {
    const { code, out } = run({
      refs: `/* --background-status-error was deleted; use --bds-background-negative. */
.x { background: var(--bds-background-negative); }`,
    });
    expect(out).toMatch(/clean — 0 live violation/);
    expect(code).toBe(0);
  });

  it('a novel `status-` name gets no invented migration target', () => {
    const { code, out } = run({ refs: '.x { color: var(--text-status-catastrophic); }' });
    expect(code).toBe(1);
    expect(out).toMatch(/no migration target/);
  });

  it('a reference dir that does not exist is a SCAN FAILURE, not an empty scan', () => {
    const { code, out } = run({ refsDir: 'does-not-exist' });
    expect(out).toMatch(/SCAN FAILED/);
    expect(out).toMatch(/does-not-exist/);
    expect(code).toBe(2);
  });
});

describe('rule 7 — a colour Primitive is color-{family}-{step} (ADR-043 § 2, § 4)', () => {
  it('fails on a family outside the grammar: --color-foo-500', () => {
    const { code, out } = run({ tokens: withTokens('--color-foo-500: #000;') });
    expect(code).toBe(1);
    expect(out).toMatch(/Rule 7/);
    expect(out).toMatch(/--color-foo-500 — `--color-foo-500` does not parse as `--color-\{family\}-\{step\}`/);
  });

  it('fails on a word step, and names the retirement: --color-poppy-lightest', () => {
    const { code, out } = run({ tokens: withTokens('--color-poppy-lightest: #fde;') });
    expect(code).toBe(1);
    expect(out).toMatch(/--color-poppy-lightest — word step `lightest` is retired \(ADR-043 § 4\).*#2670/);
  });

  it('fails on a numeric step outside 50-950', () => {
    const { code, out } = run({ tokens: withTokens('--color-poppy-550: #fde;') });
    expect(code).toBe(1);
    expect(out).toMatch(/--color-poppy-550 — .*does not parse/);
  });

  it('parses the --bds- spelling too: --bds-color-poppy-lightest (#2670)', () => {
    const { code, out } = run({ tokens: withTokens('--bds-color-poppy-lightest: #fde;') });
    expect(code).toBe(1);
    expect(out).toMatch(/--bds-color-poppy-lightest — word step `lightest` is retired/);
  });

  it('passes on --color-poppy-500', () => {
    const { code, out } = run({ tokens: withTokens('--color-poppy-500: #e35335;') });
    expect(out).not.toMatch(/Rule 7/);
    expect(code).toBe(0);
  });

  it('passes the registered named families and endpoints (#2677)', () => {
    const { code, out } = run({
      tokens: withTokens('--color-system-red-500: #f00; --color-system-blue-800: #036; --color-annotation-light-pink: #fde; --color-grayscale-black: #000;'),
    });
    expect(out).not.toMatch(/Rule 7/);
    expect(code).toBe(0);
  });

  it('passes social marks and the transparent/lightbox named exceptions (#2689)', () => {
    const { code, out } = run({
      tokens: withTokens('--bds-color-social-youtube: #f00; --bds-color-system-transparent: #0000; --bds-color-system-lightbox: #000a;'),
    });
    expect(out).not.toMatch(/Rule 7/);
    expect(code).toBe(0);
  });

  it('fails a social mark left under system: --color-system-youtube (#2689)', () => {
    const { code, out } = run({ tokens: withTokens('--color-system-youtube: #f00;') });
    expect(code).toBe(1);
    expect(out).toMatch(/--color-system-youtube — .*does not parse/);
  });

  it('fails an unregistered name in a named family: --color-system-teal, --color-annotation-annotation-pink', () => {
    const { code, out } = run({
      tokens: withTokens('--color-system-teal: #0aa; --color-annotation-annotation-pink: #fde;'),
    });
    expect(code).toBe(1);
    expect(out).toMatch(/--color-system-teal — .*does not parse/);
    expect(out).toMatch(/--color-annotation-annotation-pink — .*does not parse/);
  });
});

describe('rule 8 — no banned segment in a --bds-* name (#3088)', () => {
  it('fails on an abbreviation: --bds-surface-nav', () => {
    const { code, out } = run({ tokens: withTokens('--bds-surface-nav: #fff;') });
    expect(code).toBe(1);
    expect(out).toMatch(/Rule 8/);
    expect(out).toMatch(/--bds-surface-nav — `nav` is a banned abbreviation — write `navigation`/);
  });

  it('fails on a run-on component name: --bds-pageheader-top', () => {
    const { code, out } = run({ tokens: withTokens('--bds-pageheader-top: 0;') });
    expect(code).toBe(1);
    expect(out).toMatch(/--bds-pageheader-top — `pageheader` is a run-on component name — write `page-header`/);
  });

  it('passes the spelled-out names and the declared short forms', () => {
    const { code, out } = run({
      tokens: withTokens('--bds-surface-navigation: #fff; --bds-page-header-top: 0; --bds-hero-gap-x: 0; --bds-cta-gap: 0;'),
      // Rule 8 only: `page` leads, so ADR-043 § 5 parses --bds-page-header-top as
      // a colour Semantic, and rule 5 rejects its role `header` (#3478).
      args: ['--rule', '8'],
    });
    expect(out).not.toMatch(/Rule 8/);
    expect(code).toBe(0);
  });
});

describe('rule 9 — every name is born in Figma (#3240)', () => {
  // The Figma sync wrote CLEAN_TOKENS; the bundle then gains one hand-written name.
  const planted = { tokens: withTokens('--bds-background-info-light: var(--bds-color-blue-300);'), figma: CLEAN_TOKENS };

  it('fails on a name no Figma-generated file declares', () => {
    const { code, out } = run(planted);
    expect(code).toBe(1);
    expect(out).toMatch(/Rule 9 — name with no Figma variable behind it \(#3240\): 1 live/);
    expect(out).toMatch(/--bds-background-info-light — declared in no Figma-generated file/);
  });

  it('passes once the Figma sync declares the name', () => {
    const { code, out } = run({ tokens: planted.tokens, figma: planted.tokens });
    expect(out).not.toMatch(/Rule 9/);
    expect(code).toBe(0);
  });

  it('a frozen name is green, and its entry goes stale when the name is promoted or deleted', () => {
    const baseline = { rules: { 9: { '--bds-background-info-light': 3239 } } };
    expect(run({ ...planted, baseline }).code).toBe(0);
    const { code, out } = run({ figma: CLEAN_TOKENS, baseline });
    expect(code).toBe(1);
    expect(out).toMatch(/rule 9: --bds-background-info-light/);
  });

  it('reads a pulled Brand Kit as its variables, not as compiled CSS', () => {
    const kit = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'naming-canon-kit-')), 'kit.json');
    fs.writeFileSync(kit, JSON.stringify({
      $metadata: {}, 'color/light': { background: { 'info-light': { $value: '{color.blue.300}' } } },
    }));
    const tokensFile = path.join(path.dirname(kit), 'figma.css');
    fs.writeFileSync(tokensFile, CLEAN_TOKENS);
    const withKit = run({ tokens: planted.tokens, args: ['--figma', `${tokensFile},${kit}`] });
    expect(withKit.out).not.toMatch(/Rule 9/);
    expect(withKit.code).toBe(0);
    expect(run({ tokens: planted.tokens, args: ['--figma', tokensFile] }).code).toBe(1);
  });

  it('exit 2 when a Figma-generated file is missing or declares nothing', () => {
    expect(run({ figma: null }).code).toBe(2);
    const { code, out } = run({ figma: ':root {\n}\n' });
    expect(code).toBe(2);
    expect(out).toMatch(/parsed 0 Figma-generated names/);
  });
});

describe('the baseline can only shrink', () => {
  const planted = { tokens: withTokens('--bds-content-width-narrow: 640px;') };

  it('a baselined violation is green', () => {
    const { code, out } = run({
      ...planted,
      baseline: { rules: { 1: { '--bds-content-width-narrow': 1923 } } },
    });
    expect(out).toMatch(/clean — 0 live violation\(s\), 1 baselined/);
    expect(code).toBe(0);
  });

  it('a STALE entry fails — an entry cannot outlive its fix', () => {
    // This is what makes the baseline a countdown rather than a carve-out. Drop
    // it and the file becomes a permanent suppression list with no owner.
    const { code, out } = run({
      baseline: { rules: { 1: { '--bds-content-width-narrow': 1923 } } },
    });
    expect(code).toBe(1);
    expect(out).toMatch(/1 STALE baseline entr\(ies\)/);
    expect(out).toMatch(/rule 1: --bds-content-width-narrow/);
  });

  it('an entry with no issue number is not a disposition', () => {
    const { code, out } = run({
      ...planted,
      baseline: { rules: { 1: { '--bds-content-width-narrow': true } } },
    });
    expect(code).toBe(1);
    expect(out).toMatch(/--bds-content-width-narrow — baseline entry is `true`, not an issue number/);
  });

  it('--census shows baselined findings with their issue', () => {
    const { out } = run({
      ...planted,
      baseline: { rules: { 1: { '--bds-content-width-narrow': 1923 } } },
      args: ['--census'],
    });
    expect(out).toMatch(/· --bds-content-width-narrow —.*\(baselined, #1923\)/);
  });
});

describe('the repo baseline', () => {
  it('is valid JSON and every entry carries an integer issue number', () => {
    const file = path.join(REPO, 'tokens', 'naming-canon-baseline.json');
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    const entries = Object.entries(parsed.rules).flatMap(
      ([rule, ids]) => Object.entries(ids).map(([id, issue]) => ({ rule, id, issue }))
    );
    expect(entries.length).toBeGreaterThan(0);
    for (const e of entries) {
      expect(Number.isInteger(e.issue), `${e.rule}:${e.id} → ${JSON.stringify(e.issue)}`).toBe(true);
    }
  });
});

describe('a broken scan never reads as clean', () => {
  it('exit 2 when a denominator is zero', () => {
    const { code, out } = run({ tokens: ':root {\n}\n' });
    expect(code).toBe(2);
    expect(out).toMatch(/A zero denominator is a broken scan/);
  });

  it('exit 2 when the registry file is missing', () => {
    const res = spawnSync('node', [GATE, '--tokens', path.join(os.tmpdir(), 'no-such.css')], {
      encoding: 'utf8', cwd: REPO,
    });
    expect(res.status).toBe(2);
    expect(`${res.stdout}${res.stderr}`).toMatch(/build:dist-tokens/);
  });

  it('exit 2 on a bad --rule', () => {
    const { code, out } = run({ args: ['--rule', '10'] });
    expect(code).toBe(2);
    expect(out).toMatch(/--rule must be 1-9/);
  });
});

describe('rule 4 + 5 — the `placement` axis (§ Amendments, #1927)', () => {
  it('admits the axis-prefixed modifiers Tooltip and Menu emit from `placement`', () => {
    const { code, out } = run({
      css: `${CLEAN_CSS}.bds-menu--placement-top { bottom: 100%; }
.bds-tooltip__arrow--placement-bottom { top: -4px; }
.bds-tooltip__arrow--placement-left { right: -4px; }
.bds-tooltip__arrow--placement-right { left: -4px; }
`,
    });
    expect(out).not.toMatch(/placement-/);
    expect(code).toBe(0);
  });

  it('still denies the bare placement modifier', () => {
    const { code, out } = run({ css: `${CLEAN_CSS}.bds-menu--top { bottom: 100%; }\n` });
    expect(code).toBe(1);
    expect(out).toMatch(/--top/);
  });

  it('still denies a placement the amendment did NOT admit', () => {
    const { code, out } = run({ css: `${CLEAN_CSS}.bds-menu--placement-center { top: 0; }\n` });
    expect(code).toBe(1);
    expect(out).toMatch(/--placement-center — `center` is on no closed list for the placement axis/);
  });

  it('still denies a novel member in a governed union', () => {
    const { code, out } = run({
      tsx: `${CLEAN_TSX}export type MenuPlacement = 'top' | 'bottom' | 'center';\n`,
    });
    expect(code).toBe(1);
    expect(out).toMatch(/MenuPlacement\.center — `center` is on no closed list for the placement axis/);
  });
});

describe('rule 4 + 5 — the `side` axis and Pagination on `align` (§ Amendments, #1927)', () => {
  it('admits the axis-prefixed modifiers Sheet and Pagination emit', () => {
    const { code, out } = run({
      css: `${CLEAN_CSS}.bds-sheet--side-right { right: 0; }
.bds-sheet--side-left { left: 0; }
.bds-sheet--side-bottom { bottom: 0; }
.bds-pagination--align-center { justify-content: center; }
`,
    });
    expect(out).not.toMatch(/--side-|--align-/);
    expect(code).toBe(0);
  });

  it('still denies the bare side modifier', () => {
    const { code, out } = run({ css: `${CLEAN_CSS}.bds-sheet--left { left: 0; }\n` });
    expect(code).toBe(1);
    expect(out).toMatch(/--left/);
  });

  it('still denies a side the amendment did NOT admit', () => {
    const { code, out } = run({ css: `${CLEAN_CSS}.bds-sheet--side-top { top: 0; }\n` });
    expect(code).toBe(1);
    expect(out).toMatch(/--side-top — `top` is on no closed list for the side axis/);
  });
});

describe('rule 4 + 5 — the `motion` axis (§ Amendments, #1927)', () => {
  it('admits the axis-prefixed animation modifiers Badge ships', () => {
    const { code, out } = run({
      css: `${CLEAN_CSS}.bds-badge--motion-enter { opacity: 1; }
.bds-badge--motion-shake { opacity: 1; }
.bds-badge--motion-pulse { opacity: 1; }
`,
    });
    expect(out).not.toMatch(/motion-/);
    expect(code).toBe(0);
  });

  it('still denies the bare animation modifier and a motion the amendment did NOT admit', () => {
    const { code, out } = run({
      css: `${CLEAN_CSS}.bds-badge--shake { opacity: 1; }\n.bds-badge--motion-bounce { opacity: 1; }\n`,
    });
    expect(code).toBe(1);
    expect(out).toMatch(/--shake — bare modifier/);
    expect(out).toMatch(/--motion-bounce — `bounce` is on no closed list for the motion axis/);
  });
});

describe('rule 4 + 5 — the `type` axis (§ Amendments, #1927)', () => {
  it('admits the axis-prefixed mark rendering modifiers SocialIcon and ContactIcon ship', () => {
    const { code, out } = run({
      css: `${CLEAN_CSS}.bds-social-icon--type-badge { opacity: 1; }
.bds-contact-icon--type-glyph { opacity: 1; }
`,
    });
    expect(out).not.toMatch(/type-/);
    expect(code).toBe(0);
  });

  it('still denies the bare modifier and a type the amendment did NOT admit', () => {
    const { code, out } = run({
      css: `${CLEAN_CSS}.bds-social-icon--glyph { opacity: 1; }\n.bds-social-icon--type-ring { opacity: 1; }\n`,
    });
    expect(code).toBe(1);
    expect(out).toMatch(/--glyph — bare modifier/);
    expect(out).toMatch(/--type-ring — `ring` is on no closed list for the type axis/);
  });
});

describe('rule 4 + 5 — the `overflow` axis (§ Amendments, #1927)', () => {
  it('admits the axis-prefixed overflow modifier TabBar ships', () => {
    const { code, out } = run({ css: `${CLEAN_CSS}.bds-tab-bar--overflow-scroll { opacity: 1; }\n` });
    expect(out).not.toMatch(/overflow-/);
    expect(code).toBe(0);
  });

  it('still denies an overflow the amendment did NOT admit', () => {
    const { code, out } = run({
      css: `${CLEAN_CSS}.bds-tab-bar--overflow-clip { opacity: 1; }\n`,
    });
    expect(code).toBe(1);
    expect(out).toMatch(/--overflow-clip — `clip` is on no closed list for the overflow axis/);
  });
});

describe('rule 4 + 5 — the `relation` axis (§ Amendments, #1927)', () => {
  it('admits the axis-prefixed relation modifiers Meter and TextInput ship', () => {
    const { code, out } = run({
      css: `${CLEAN_CSS}.bds-meter__label--relation-above { opacity: 1; }
.bds-meter__label--relation-below { opacity: 1; }
.bds-text-input__icon--relation-before { opacity: 1; }
.bds-text-input__icon--relation-after { opacity: 1; }
`,
    });
    expect(out).not.toMatch(/relation-/);
    expect(code).toBe(0);
  });

  it('still denies the bare modifier and a relation the amendment did NOT admit', () => {
    const { code, out } = run({
      css: `${CLEAN_CSS}.bds-meter__label--above { opacity: 1; }\n.bds-meter__label--relation-beside { opacity: 1; }\n`,
    });
    expect(code).toBe(1);
    expect(out).toMatch(/--above — bare modifier/);
    expect(out).toMatch(/--relation-beside — `beside` is on no closed list for the relation axis/);
  });
});
