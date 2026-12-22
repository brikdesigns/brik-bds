#!/usr/bin/env node
/**
 * lint-naming-canon — enforce ADR-033's vocabulary: one word per concept, one
 * prop name per axis, one step vocabulary per tier.
 *
 * ── Why this exists ────────────────────────────────────────────────────────
 *
 * ADR-008/017/030 govern the *shape* of a name and token-anatomy governs its
 * *structure*. Nothing governed the *words*, so every component and token was
 * free to invent a synonym for a concept the system already had a word for —
 * and every existing gate passed, because the shape was correct. `negative` has
 * four spellings (`error`, `negative`, `danger`, `destructive`),
 * `--box-shadow-md` is a blur length at one line and a shadow list at another,
 * and `.bds-banner--tone-error` sits beside `.bds-badge--error`.
 *
 * ADR-033 closes those lists. This gate is what stops them re-opening — it is
 * #1910 AC #5, and ADR-033 § Enforcement is its spec.
 *
 * ── The nine rules (rules 1-6: ADR-033 § Enforcement; rule 7: ADR-043) ─────
 *
 *   1  step        A token's step falls outside its family's vocabulary (§ 3)
 *                  and is not a § Named exception. Reads dist/tokens.css.
 *   2  type        One name defined twice with different value TYPES (§ 5's
 *                  `--box-shadow-md` class). Reads dist/tokens.css.
 *   3  union       A prop union mixes axes from § 2's table, or carries a
 *                  § Retired valence word, a value off the grammar's `casing`,
 *                  a valence word in a `*Status` union, or a retired step word
 *                  in a `*Size`/`*Width`/`*Tier` union (#3315).
 *                  Reads components/ui/**\/*.tsx.
 *   4  modifier    A BEM modifier with no axis prefix (§ 4), or a retired
 *                  word. Reads components/ui/**\/*.css. Exempts a bare
 *                  service-line modifier on a block that emits from a
 *                  `ServiceLine` value — § 4's named exception, #1982.
 *   5  vocabulary  A word in a governed axis position that is on no closed
 *                  list — § 6's default-deny. Reads both.
 *   6  reference   A `var(--*-status-*)` consumption of the family § Token
 *                  families retired and #1958 deleted. Reads components/,
 *                  content-system/, lib/, docs-site/.
 *   7  color body  A `--color-*` token that does not parse as
 *                  `color-{family}-{step}` against tokens/naming-grammar.json
 *                  (ADR-043 § 2, § 4: closed families, numeric steps 50-950).
 *                  Word steps (`-light`, `-darkest`, …) retire in #2670. Reads
 *                  dist/tokens.css.
 *   8  segment     A `--bds-*` name with a banned abbreviation (`bg`, `pad`, `nav`, …)
 *                  or a run-on component name (`subnav`) in any segment, per
 *                  tokens/naming-grammar.json § segments (#3088). Reads
 *                  dist/tokens.css and the Primitive/Semantic names components/ui
 *                  CSS declares. A Tier 4 hook is judged by lint-tokens.js
 *                  (`tier4-shape`); a name kept as a TIER4_ALIASES alias is exempt.
 *   9  provenance  A name in dist/tokens.css that no Figma-generated file
 *                  declares (#3240). Figma is the only place a token name is
 *                  born: Style Dictionary and generate-modes-css write it into
 *                  FIGMA_GENERATED, and dist/tokens.css also bundles the
 *                  hand-written files, so a name invented there reads as canon
 *                  to every consumer. The hand-written set is frozen at the
 *                  baseline and sorted in #3241 — promote in Figma, or delete.
 *
 * ── Why rule 6 reads references, when 1-5 read names ───────────────────────
 *
 * Rules 1-5 judge a name at the site that DECLARES it, which is the right unit
 * for a word that is merely wrong. It is the wrong unit for a word that is
 * gone. Deleting `--background-status-error` does not break a build: an
 * unresolvable custom property is not a CSS error, so `background: var(--back
 * ground-status-error)` renders transparent and ships. #1958 deleted twenty
 * such names, and the only thing that can catch the twenty-first typo is a gate
 * reading the consumption side.
 *
 * ── Why rule 2 is not lint-token-shadowing ─────────────────────────────────
 *
 * `lint-token-shadowing` asks "is one name declared twice with different
 * values", is type-blind, and ACCEPTS a `bds-lint-ignore` marker on the winner.
 * That is why `--box-shadow-md` is green there: the override is deliberate and
 * marked. Rule 2 asks the narrower, harder question — do the two declarations
 * have different value *types* — and does NOT honour the marker, because a
 * consumer reading line 329 concludes `--box-shadow-md` is a length and is
 * wrong no matter how deliberate the override is. A marked override of a value
 * is a decision; a marked override of a *type* is a name carrying two concepts.
 *
 * Rule 2 therefore resolves `var()` transitively before classifying. Skipping
 * refs is what makes the exemplar invisible: `--box-shadow-md: 8px` (length) vs
 * `--box-shadow-md: var(--shadow-md)` reads as one type until the ref resolves
 * to `0px 4px 12px 0px rgba(...)`.
 *
 * ── Sibling gates, and why this is none of them ────────────────────────────
 *
 * ADR-033 § Enforcement names the five this must not duplicate:
 *   - lint-token-purpose-slots  → does the SLOT ship documented (structure).
 *   - lint-token-shadowing      → one name declared twice (value, type-blind).
 *   - slot-pattern-check        → modifier SHAPE, by regex, not vocabulary.
 *   - lint-component-props      → docs match source.
 *   - lint-mdx-tokens           → phantom token names in docs.
 * This one governs the WORDS, which none of them read.
 *
 * ── The baseline, and why it can only shrink ────────────────────────────────
 *
 * All five rules are red on `main` today — 22 step words, 6 type collisions, 17
 * mixed-or-retired unions, 197 bare-or-retired modifiers, 4 default-deny words.
 * A gate that fails `main` on merge is not shippable, so all 246 are listed in
 * `tokens/naming-canon-baseline.json`, each keyed to the remediation issue that
 * burns it down (#1909, #1910, #1923–#1927).
 *
 * The baseline is a countdown, not a carve-out. A stale entry — one that no
 * longer violates — is itself a failure, so an entry cannot outlive its fix and
 * the file can only shrink. That is the difference between an allowlist with an
 * owner and the drift this ADR exists to stop.
 *
 * ── The baseline is a SNAPSHOT, and that races the merge queue ──────────────
 *
 * A violation absent from the baseline fails, which is the point — but the
 * baseline is generated against one commit. If another PR lands a new violation
 * between generation and merge, both PRs are individually green and `main` goes
 * red on the merge, with no conflict to block it. That is #1961: #1952's branch
 * was cut before #1953 landed two bare Breadcrumb modifiers, so its baseline
 * never listed them.
 *
 * The fix is branch protection — require branches up to date before merging, so
 * this gate re-runs against the merge RESULT. Do not "fix" it by downgrading an
 * unbaselined violation to a warning: that lets a genuinely new violation reach
 * `main` unnoticed, which is the whole failure the gate exists to prevent.
 *
 * ── CLI ────────────────────────────────────────────────────────────────────
 *   node scripts/lint-naming-canon.mjs              all nine rules
 *   node scripts/lint-naming-canon.mjs --rule 3     one rule
 *   node scripts/lint-naming-canon.mjs --json       machine-readable
 *   node scripts/lint-naming-canon.mjs --census     every finding, baselined too
 *   node scripts/lint-naming-canon.mjs --no-baseline  ignore the baseline
 *   node scripts/lint-naming-canon.mjs --tokens <f> --components <dir>
 *   node scripts/lint-naming-canon.mjs --figma <f,f>  rule 9's generated files
 *
 * Exit 0 = clean, 1 = a violation or a stale baseline entry, 2 = the check
 * broke. Exit 2 matters: a parse that finds nothing must never read as clean
 * (`gate-scanned-nothing-reports-clean`), so every denominator is asserted.
 *
 * Issue: brikdesigns/brik-bds#1936 (#1910 AC #5)
 * Spec:  docs/adrs/ADR-033-naming-canon-one-word-per-concept.md § Enforcement
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { SLOT_REGISTRY } from './lint-token-purpose-slots.mjs';
import { ID } from './lib/bds-prefix.mjs';

// Every closed vocabulary below is DATA in tokens/naming-grammar.json (#2669),
// so the lint, the docs check and the hook read one list. The rationale for
// each list stays beside its binding here.
const GRAMMAR = JSON.parse(
  fs.readFileSync(new URL('../tokens/naming-grammar.json', import.meta.url), 'utf8'),
);

// ── Vocabulary — every list closed by ADR-033 ───────────────────────────────

/** § 1. The valence axis, in the token layer's words. */
const VALENCE = new Set(GRAMMAR.valence.words);

/** § Retired vocabulary → Valence words. retired → canonical. */
const RETIRED_VALENCE = GRAMMAR.valence.retired;

/**
 * § 2. One word per axis, and each word names exactly one axis.
 *
 * `values: null` means the list is closed per-component, not library-wide —
 * `variant` (form) and `status` (presence/lifecycle) are both legitimately
 * per-subject, so rule 5 cannot default-deny their members. The axes with a
 * library-wide closed list are the ones rule 5 polices.
 */
/** § 2. The orientation axis (#2001 amendment). Shared so the name-identified
 * check below reads the same closed value list rule 5 does. */
const ORIENTATION_VALUES = new Set(GRAMMAR.axes.orientation.values);

// Axis comments (ADR-033 § 2) - the per-axis amendments:
//   • `inverse` on emphasis: admitted by § Amendments (#2279) - a near-black
//     inverted palette, already BDS's word for it on Button and Footer.
//   • `layout` (ADR-038, #2459): a component's arrangement of one shared slot
//     set (Card: stack / row / metric / control). Per-subject like
//     `variant`/`status` (`values: null`), so rule 5 does not default-deny its
//     members. Distinct from `orientation` (horizontal/vertical DIRECTION).
const AXES = Object.fromEntries(
  Object.entries(GRAMMAR.axes).map(([axis, a]) => [
    axis,
    {
      concept: a.concept,
      values: a.valuesFrom === 'valence' ? VALENCE
        : axis === 'orientation' ? ORIENTATION_VALUES
        : a.values ? new Set(a.values) : null,
    },
  ]),
);

/**
 * § 2 axes a union carries in its TYPE NAME, not only in its member values.
 *
 * The orientation axis (#2001) is the first, and needed a mechanism the
 * value-based rule-3 path could not supply, for two reasons the audit measured:
 *
 *   1. A retired PROP NAME with CANONICAL values. `StackDirection` and
 *      `FormLayout` are `'horizontal' | 'vertical'` — the values are already
 *      right, so nothing in rule 3/5 can see that `direction`/`layout` is the
 *      wrong word. Only the type name carries the drift.
 *   2. A retired VALUE that collides with an unrelated per-component union.
 *      Field spells the axis `'stacked' | 'inline'`, but `inline` also means
 *      "edit in place" on `SheetEditTarget = 'inline' | 'page'` — so `inline`
 *      cannot be retired the library-wide way a valence word is, or Sheet's
 *      legitimate value fails. Scoping the retirement to unions this axis
 *      actually NAMES leaves Sheet alone.
 *
 * The value-corroboration guard (every member ∈ the axis vocabulary) is what
 * keeps `SortDirection = 'asc' | 'desc' | 'none'` — a real `direction` that is
 * not this axis — out of the finding set.
 */
const NAME_IDENTIFIED_AXES = {
  orientation: {
    canonical: 'orientation',
    retiredNames: { direction: 'orientation', layout: 'orientation' },
    values: ORIENTATION_VALUES,
    retiredValues: { stacked: 'vertical', inline: 'horizontal' },
  },
};

/** § Retired vocabulary → Axis words. Value-level retirements, with their axis. */
const RETIRED_AXIS_VALUES = {
  grayscale: { to: 'neutral', axis: 'emphasis' },
  announcement: { to: 'brand', axis: 'emphasis' },
};

/**
 * § 3 as amended by #2594. The t-shirt step vocabulary — twelve rungs, closed.
 *
 * `tiny`, `xxl` and `huge` are rungs, not retired step words. ❖ Brik Foundations
 * is the source of truth for the Foundations families
 * (`docs-site/content/docs/foundation/index.mdx:12`) and every one of its
 * ladders is worded — `tiny · xs · sm · md · lg · xl · (xxl) · huge`, no numeric
 * rung anywhere. `3xs`/`2xs`/`2xl`/`3xl` stay in the set: the 13 names #2229
 * minted ship one more minor as deprecated aliases. (The `--icon-2xs` /
 * `--icon-2xl` gap-fill rungs were retired onto `--bds-size-*` by #3338.)
 *
 * Ordering, low to high: tiny · 3xs · 2xs · xs · sm · md · lg · xl · 2xl · xxl · 3xl · huge.
 * `--padding-*` alone extends below `tiny` with `3nano · 2nano · nano` (FAMILY_STEPS).
 */
const T_SHIRT = new Set(GRAMMAR.steps.tShirt);

/**
 * A null/reset step is orthogonal to the scale beside it — every scale needs
 * one, so `--gap-none` next to `--gap-md` is not a second vocabulary. Same
 * carve-out lint-token-purpose-slots makes, for the same reason.
 */
const RESET_STEPS = new Set(GRAMMAR.steps.reset);

/**
 * § Amendments (#1285) → step words legal in ONE family only, keyed by the same
 * body-keyed family string stepFindings groups by. `nano` names three fixed
 * rungs below `--padding-tiny` (`3nano · 2nano · nano`); on any other family it
 * is still a rule-1 finding, which is why it is not in T_SHIRT.
 */
const FAMILY_STEPS = Object.fromEntries(
  Object.entries(GRAMMAR.steps.familySteps ?? {})
    .filter(([family]) => !family.startsWith('$'))
    .map(([family, steps]) => [family, new Set(steps)]),
);

/**
 * § 3 + § Retired vocabulary → Step words. Retired as STEP words, with the
 * migration target the ADR measured per family. A family absent here still
 * fails rule 1 if it uses the word as a step — the table records where the
 * migration target is already known, not the closed set of affected families
 * (§ 3's prose retires the words generally; its table is the measured mapping).
 */
const RETIRED_STEPS = GRAMMAR.steps.retired;

/**
 * The one casing rule (ADR-033:145), declared once in the grammar file (#3315).
 * Rule 3 judges every pure string-literal prop union against it, so a
 * snake_case value (`in_progress`) fails where it is declared.
 */
const CASING = new RegExp(GRAMMAR.casing.pattern);

/** The kebab-case spelling of a value that fails CASING — the fix the finding names. */
function toKebab(v) {
  return v
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
}

/**
 * Type names whose union rule 3 reads as a lifecycle or a scale (#3315).
 * A `*Status` union holds lifecycle words, so a valence word in it is the
 * `tone` axis leaking in (ADR-033:123, :131). A `*Size` / `*Width` / `*Tier`
 * union holds rungs, so a retired step word in it is § 3's drift on the
 * component side, where rule 1 (token names only) cannot see it.
 */
const STATUS_UNION = /Status$/;
const STEP_UNION = /(Size|Width|Tier)$/;

/**
 * NOT retired: `tiny`, `huge`, `xxl` (#2594).
 *
 * ADR-033 § 3 retired all three and this table carried their migration targets.
 * The rename landed in the repo only (#2229, `20c5d83f`); the paired write to
 * ❖ Brik Foundations (#2227) never landed, so the gate spent 26 days enforcing
 * a vocabulary the design source does not use. Figma is the source of truth for
 * Foundations (`docs-site/content/docs/foundation/index.mdx:12`) and its ladder
 * is `tiny · xs · sm · md · lg · xl · (xxl) · huge` — no numeric rungs in any
 * Foundations family. § 3 is superseded for those 13 variables; the words are
 * canon again and the numeric names ship as deprecated aliases until next minor.
 *
 * `standard`/`thin`/`bold` (deleted outright) and the `duration` /
 * `content-width` word ladders are NOT Figma-backed, so they stay retired.
 */

/**
 * § Named exceptions — not retired. A shape constant, a CSS keyword, or a role
 * has no position on a linear scale, so a step vocabulary cannot express it.
 */
const NAMED_EXCEPTIONS = new Set(GRAMMAR.steps.namedExceptions);

/**
 * § 4. The axis prefixes a BEM modifier may carry. `variant-` and `preset-` are
 * the counter-example ADR-033 § "The same modifier value is spelled two ways"
 * measures: 13 prefixed values, zero bare twins, already internally consistent.
 */
const MODIFIER_AXES = new Set([
  ...Object.keys(AXES), 'gap', 'padding', 'align', 'preset', 'size', 'justify', 'constrain',
]);

/**
 * Modifiers that are not axis values at all — a state or a structural boolean,
 * which ADR-008 § 3 governs and § 4 does not reach. `--disabled` is not "the
 * disabled value of some axis"; it is the presence of a state.
 *
 * Kept deliberately short. A value that names a *choice along an axis* belongs
 * behind a prefix; only a boolean belongs here.
 *
 * The set is keyed by word, not by block, so a word joins only when EVERY block
 * that emits it does so from a boolean prop or predicate (#1927 kind A). That is
 * why `scroll` (PageContent's boolean, but a `TabBar` `overflow` value) is absent.
 * `has-*` / `with-*` are listed word by word rather than admitted as a prefix:
 * `--with-pricing-card` is a Hero `layout` value, and a prefix rule would hide it.
 */
const BOOLEAN_MODIFIERS = new Set([
  'disabled', 'active', 'selected', 'open', 'closed', 'loading', 'readonly',
  'required', 'checked', 'expanded', 'collapsed', 'collapsible', 'sticky',
  'unread', 'empty', 'hidden', 'visible', 'focused', 'hovered', 'pressed',
  'dragging', 'drag-over', 'invalid', 'current',
  // States and predicates (#1927 kind A).
  'clickable', 'non-clickable', 'exiting', 'flash', 'highlighted',
  'indeterminate', 'interactive', 'sortable', 'today', 'placeholder', 'last',
  'origin', 'link', 'pulse',
  // Structural booleans (#1927 kind A).
  'content-fit', 'full-width', 'auto-width', 'icon-only', 'no-border', 'bordered', 'wrap', 'nowrap',
  'has-dot', 'has-errors', 'has-icon', 'has-icon-after', 'has-icon-before', 'has-media',
  'has-tabs', 'has-trailing', 'with-control', 'with-description',
]);

/**
 * The colour intent formula's purpose slots, imported rather than re-listed so
 * there is one source of truth for which slots are colours.
 *
 * ADR-033 § 3 governs the STEP of the two non-colour formulas —
 * `--{property}-{step}` at Primitive, `--{role}-{step}` at Semantic. A colour
 * token's tail is a ROLE, not a step: `--color-blue-light` and
 * `--background-brand-primary` name a rung of a hue ramp and a brand role, and
 * § 3's t-shirt/numeric vocabulary cannot express either.
 *
 * This matters because the ramps would otherwise dominate rule 1. Grouping by
 * family puts `--color-blue-500` (numeric) beside `--color-blue-light` (word) in
 * one family, so the measured "takes steps" test fires and 57 ramp rungs across
 * 10 hues read as step-word violations. The two vocabularies were dispositioned
 * by ADR-043 § 4 (numeric only), recorded as an ADR-033 § Amendments entry
 * (brik-bds#1949), and rule 7 judges the colour Primitive instead.
 */
const SLOTS_BY_LENGTH = [...SLOT_REGISTRY].sort((a, b) => b.slot.length - a.slot.length);

/**
 * The registry entry a token name belongs to, LONGEST MATCH FIRST — so
 * `--border-width-thin` keys to the `border-width` property slot and not to the
 * `border` colour purpose. Getting this backwards silently exempts every
 * `--border-width-*` and `--border-radius-*` token from rule 1, which is how the
 * four `--border-width-{thin,standard,bold,huge}` violations ADR-033 § 3 names
 * explicitly disappeared from a passing run mid-build.
 */
function slotFor(name) {
  const bare = bodyOf(name);
  return SLOTS_BY_LENGTH.find((e) => bare === e.slot || bare.startsWith(`${e.slot}-`)) ?? null;
}

/** `--bds-gap-md` -> `gap-md`. The grammar's slots and steps are keyed by the body (ADR-043). */
function bodyOf(name) {
  return name.replace(/^--/, '').replace(new RegExp(`^${ID}-`), '');
}

function isColorToken(name) {
  return slotFor(name)?.family === 'color';
}

const DEFAULT_TOKENS = path.join('dist', 'tokens.css');
const DEFAULT_COMPONENTS = path.join('components', 'ui');
const BASELINE_PATH = path.join('tokens', 'naming-canon-baseline.json');
const ADR = 'docs/adrs/ADR-033-naming-canon-one-word-per-concept.md';

// ── CSS parsing ─────────────────────────────────────────────────────────────

/** Strip comments but keep byte offsets stable so line numbers stay true. */
function blankComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
}

function lineOf(src, index) {
  return src.slice(0, index).split('\n').length;
}

/**
 * Every custom-property declaration in the file, in source order, grouped by
 * name. Declarations only — a `var()` reference is a consumption, not a claim
 * on the name.
 */
function collectDeclarations(cssPath) {
  // The canonical registry only — the compat bridge re-declares retired bare names.
  const raw = fs.readFileSync(cssPath, 'utf8');
  const clean = blankComments(raw);
  const byName = new Map();
  let declarations = 0;

  for (const m of clean.matchAll(/(--[A-Za-z0-9_-]+)\s*:\s*([^;}]+)[;}]/g)) {
    declarations += 1;
    const name = m[1];
    if (!byName.has(name)) byName.set(name, []);
    byName.get(name).push({
      value: m[2].trim().replace(/\s+/g, ' '),
      line: lineOf(clean, m.index),
    });
  }
  return { byName, declarations };
}

/**
 * The value type a declaration resolves to, following `var()` to the last
 * declaration of the referenced name (which is the one that wins the cascade).
 *
 * Following the ref is the whole of rule 2: `--box-shadow-md: var(--shadow-md)`
 * is a shadow list, not a reference, and treating it as its own type is what
 * hides the collision with the `8px` at line 329.
 */
function resolveType(value, byName, seen = new Set()) {
  const v = value.trim();
  const ref = v.match(/^var\(\s*(--[A-Za-z0-9_-]+)\s*(?:,[\s\S]*)?\)$/);
  if (ref) {
    const target = ref[1];
    if (seen.has(target)) return 'cycle';
    const decls = byName.get(target);
    if (!decls || decls.length === 0) return 'unresolved';
    seen.add(target);
    // The LAST declaration wins the cascade, so that is the one a consumer gets.
    return resolveType(decls[decls.length - 1].value, byName, seen);
  }
  return classifyLiteral(v);
}

/**
 * Classify a literal CSS value. Coarse on purpose: rule 2 asks whether two
 * declarations of one name are the same KIND of thing, not whether they are
 * equal. `4px` and `8px` are one type; `8px` and `0 4px 12px rgba(...)` are two.
 */
function classifyLiteral(v) {
  if (/^(#[0-9a-fA-F]{3,8}|rgba?\(|hsla?\()/.test(v)) return 'color';
  if (/^(none|0)$/.test(v)) return 'reset';
  if (/^-?[\d.]+(px|rem|em|ch|vh|vw|vmin|vmax|%)$/.test(v)) return 'length';
  if (/^-?[\d.]+m?s$/.test(v)) return 'time';
  if (/^-?[\d.]+$/.test(v)) return 'number';
  if (/^(cubic-bezier|steps)\(/.test(v) || /^(linear|ease|ease-in|ease-out|ease-in-out)$/.test(v)) return 'easing';
  if (/^-?[\d.]+\s*\/\s*-?[\d.]+$/.test(v)) return 'ratio';
  // A shadow list, a font stack, a gradient — any multi-part value.
  if (/,/.test(v) || /\s/.test(v)) return 'list';
  return 'keyword';
}

// ── Rule 1 — step vocabulary ────────────────────────────────────────────────

/**
 * Which step vocabulary a tail is drawn from, under ADR-033 § 3's lists. Note
 * this is NOT lint-token-purpose-slots' `stepVocabulary`: that one's T_SHIRT set
 * includes `tiny`, `huge`, and `xxl`, which § 3 retires. Reusing it would make
 * every rule-1 violation classify as a legal t-shirt step and the rule would
 * find nothing.
 */
function stepVocabulary(tail) {
  if (tail === '') return 'bare';
  if (RESET_STEPS.has(tail)) return 'reset';
  if (/^\d+$/.test(tail)) return 'numeric';
  if (/^\d+-\d+$/.test(tail)) return 'ratio';
  if (T_SHIRT.has(tail)) return 't-shirt';
  return 'word';
}

/**
 * Group tokens into families by everything before the last segment, so
 * `--gap-md` and `--gap-tiny` share the family `--gap-` while
 * `--background-brand-primary` keys to `--background-brand-`.
 *
 * A family TAKES STEPS if it is measured to carry at least one numeric or
 * t-shirt step. Measured, not declared: a declared list of step-taking families
 * is a second source of truth, and two sources for one fact is how the docs came
 * to disagree with the registry. It is also what keeps `--letter-spacing-wide`
 * green — `wide` is a CSS keyword value of that property, and the family ships
 * no numeric or t-shirt step, so it takes none and § 3 does not reach it.
 *
 * The one declared exception: a family keyed in FAMILY_STEPS carries a CLOSED
 * word scale (`--font-weight-`, `--font-line-height-`, `--shadow-`), so it
 * takes steps whether or not a numeric rung is present. Without this a
 * word-only family was invisible to rule 1, which is how `--font-weight-label`
 * sat beside `--font-weight-medium` for three months (#3429).
 */
/** Body-keyed family -> the System-ID-led spelling a reader sees. */
const shown = (family) => `--${ID}-${family.slice(2)}`;

function stepFindings(byName) {
  const families = new Map();
  for (const name of byName.keys()) {
    const segments = bodyOf(name).split('-');
    if (segments.length < 2) continue;
    // § 3 governs the two non-colour formulas only — a colour token's tail is a
    // role, not a step. See isColorToken.
    if (isColorToken(name)) continue;
    const tail = segments[segments.length - 1];
    const family = `--${segments.slice(0, -1).join('-')}-`; // body-keyed, as the grammar is
    if (!families.has(family)) families.set(family, []);
    families.get(family).push({ name, tail, vocab: stepVocabulary(tail) });
  }

  const findings = [];
  for (const [family, members] of families) {
    const closedScale = Object.prototype.hasOwnProperty.call(FAMILY_STEPS, family);
    const takesSteps =
      closedScale || members.some((m) => m.vocab === 'numeric' || m.vocab === 't-shirt');
    if (!takesSteps) continue;
    for (const m of members) {
      if (m.vocab !== 'word') continue;
      if (NAMED_EXCEPTIONS.has(`--${bodyOf(m.name)}`)) continue;
      if (FAMILY_STEPS[family]?.has(m.tail)) continue;
      const retired = RETIRED_STEPS[m.tail];
      const to = retired ? (retired[family] ?? retired.default) : null;
      findings.push({
        rule: 1,
        id: m.name,
        detail: retired
          ? `step \`${m.tail}\` is retired for ${shown(family)}* → \`${to}\``
          : closedScale
            ? `step \`${m.tail}\` is outside ${shown(family)}*'s closed scale (${[...FAMILY_STEPS[family]].join(' | ')})`
            : `step \`${m.tail}\` is outside ${shown(family)}*'s vocabulary (numeric | t-shirt | none)`,
      });
    }
  }
  return findings;
}

// ── Rule 2 — one name, two value types ─────────────────────────────────────

function typeFindings(byName) {
  const findings = [];
  for (const [name, decls] of byName) {
    if (decls.length < 2) continue;
    const types = new Map();
    for (const d of decls) {
      const t = resolveType(d.value, byName, new Set([name]));
      // An unresolvable or cyclic ref is not evidence of a second type. Nor is a
      // bare `keyword`, which is whatever did not parse as a known category, so
      // it carries no category information to collide with. Counting it manufactured
      // five findings that are not type collisions at all: `--font-family-body`
      // (`Poppins` at :149 vs `Poppins, sans-serif` at :843 — one font stack, one
      // with a fallback) and `--border-on-color-dark` (`white` at :836 vs a
      // resolved `#fff` at :471 — one colour, two spellings).
      if (t === 'unresolved' || t === 'cycle' || t === 'keyword') continue;
      if (!types.has(t)) types.set(t, d.line);
    }
    if (types.size < 2) continue;
    const shown = [...types.entries()].map(([t, line]) => `${t} at :${line}`).join(', ');
    findings.push({
      rule: 2,
      id: name,
      detail: `defined with ${types.size} value types — ${shown}`,
    });
  }
  return findings;
}

// ── Component source parsing ────────────────────────────────────────────────

function walk(dir, ext, acc = []) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return acc;
  }
  for (const e of entries) {
    const child = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === '__tests__' || e.name === 'node_modules') continue;
      walk(child, ext, acc);
    } else if (e.name.endsWith(ext) && !/\.(stories|test)\./.test(e.name)) {
      acc.push(child);
    }
  }
  return acc;
}

/**
 * Every exported string-literal union in a component's source, with its member
 * list. A union of one member is not a vocabulary, so it cannot mix axes.
 */
function collectUnions(componentsDir) {
  const unions = [];
  const files = walk(componentsDir, '.tsx');
  for (const file of files) {
    const src = fs.readFileSync(file, 'utf8');
    for (const m of src.matchAll(/export type (\w+)\s*=\s*([^;]+);/g)) {
      const members = [...m[2].matchAll(/'([^']+)'/g)].map((x) => x[1]);
      if (members.length < 2) continue;
      // A union with a non-literal member (a referenced type, a template) is a
      // composition, not a closed vocabulary this gate can judge.
      unions.push({
        file, name: m[1], members,
        // Only a union of bare literals is a value vocabulary the casing check
        // may judge; `Omit<Props, 'iconAfter'>` quotes a prop KEY, not a value.
        literal: /^\s*\|?\s*'[^']+'(\s*\|\s*'[^']+')*\s*$/.test(m[2]),
        line: src.slice(0, m.index).split('\n').length,
      });
    }
  }
  return { unions, files: files.length };
}

/**
 * `span` (#2930 amendment) is judged by its PREFIX, never by its value. Its one
 * value, `full`, is also a form value on `PageHeaderVariant` and a rung on
 * `ModalSize`, so claiming it in `axesOf` would read `'full' | 'compact'` as
 * span + density and fail a union that is not about grid extent. Rule 5 still
 * default-denies any other `--span-*` / `*Span` member through `spec.values`.
 *
 * The #1927 axes join it for the same reason. Their values are CSS keywords
 * and t-shirt rungs (`none`, `md`, `horizontal`) that other unions share, so
 * `DividerSpacing = 'none' | 'sm' | 'md' | 'lg'` would read as marker +
 * measure and fail rule 3. `spacing` (#1927) is that union's own axis, and its
 * values are the same shared rungs, so it is prefix-judged too. `service-line`
 * (#1927) shares `brand` with emphasis, so a `'brand' | 'positive'` union would
 * read as three axes instead of emphasis + tone. `placement` (#1927) shares
 * `top`, `left` and `right` with Sheet's `side` and Pagination's `position`
 * unions, which are other concepts, so a value match would misread those. `side`
 * (#1927) is Sheet's own axis and shares `left`, `right` and `bottom` with `placement`.
 */
const PREFIX_JUDGED_AXES = new Set(['span', 'fit', 'anchor', 'resize', 'marker', 'underline', 'measure', 'spacing', 'service-line', 'placement', 'side', 'type']);

/**
 * Every axis whose closed list claims this member. A SET, not one axis: ADR-033
 * puts `neutral` on § 1's valence list *and* on § 2's emphasis list, so a member
 * can be legal on more than one axis and a single-valued lookup gets it wrong.
 *
 * That is not a hypothetical. With `axisOf` returning the first match,
 * `BadgeEmphasis = 'neutral' | 'brand' | 'accent'` — verbatim § 2 — read as
 * valence + emphasis and failed rule 3, and so did `TextLinkTone`, whose values
 * ADR-033 § 2 records as "already correct". A gate that rejects the ADR's own
 * example is worse than no gate.
 *
 * An empty set is the common case and is not a finding: a `variant` or `status`
 * union is legitimately per-component (§ 2 leaves both lists open).
 */
function axesOf(member) {
  const axes = new Set();
  // `tone` IS the valence axis (§ 2's table), so it is named once. Adding a
  // separate `valence` entry double-counts it — `positive` then reported as two
  // axes on its own, and every valence union read as mixed.
  if (Object.prototype.hasOwnProperty.call(RETIRED_VALENCE, member)) axes.add('tone');
  if (Object.prototype.hasOwnProperty.call(RETIRED_AXIS_VALUES, member)) {
    axes.add(RETIRED_AXIS_VALUES[member].axis);
  }
  for (const [axis, spec] of Object.entries(AXES)) {
    if (PREFIX_JUDGED_AXES.has(axis)) continue;
    if (spec.values && spec.values.has(member)) axes.add(axis);
  }
  return axes;
}

/**
 * A union is mixed when NO single axis can account for every member that any
 * closed list claims — i.e. the intersection of those members' axis sets is
 * empty. Unclaimed members are per-component values and place no constraint.
 *
 * Badge's `positive | warning | brand` is mixed: {valence} ∩ {emphasis} = ∅.
 * `neutral | brand | accent` is not: {valence,emphasis} ∩ {emphasis} = {emphasis}.
 */
function mixedAxes(members) {
  const sets = members.map(axesOf).filter((s) => s.size > 0);
  if (sets.length < 2) return null;
  let common = null;
  for (const s of sets) {
    common = common === null ? new Set(s) : new Set([...common].filter((a) => s.has(a)));
  }
  if (common.size > 0) return null;
  return [...new Set(sets.flatMap((s) => [...s]))].sort();
}

// ── Rule 3 — a union carries one axis ──────────────────────────────────────

/**
 * Unions that are a curated list of complete styles, not one axis — ADR-033
 * § Amendments, "Button's `variant` is a curated style list" (#3275). Each
 * member names one finished look (`negative-outline` is one style, not
 * `outline` + `negative`), so the rule 3 axis-mixing check is skipped for
 * them. The retired-word checks still run. A name joins this set only by
 * its own amendment. DialogVariant and ModalConfirmVariant joined by the
 * "Dialog's and Modal's confirm styles" amendment (#3317): each picks the
 * confirm Button's variant.
 */
const CURATED_STYLE_UNIONS = new Set(['ButtonVariant', 'DialogVariant', 'ModalConfirmVariant']);

function unionFindings(unions) {
  const findings = [];
  for (const u of unions) {
    const retired = u.members.filter((v) => Object.prototype.hasOwnProperty.call(RETIRED_VALENCE, v));
    const retiredAxis = u.members.filter((v) => Object.prototype.hasOwnProperty.call(RETIRED_AXIS_VALUES, v));
    const mixed = CURATED_STYLE_UNIONS.has(u.name) ? null : mixedAxes(u.members);
    const id = `${u.name}`;

    if (retired.length > 0) {
      findings.push({
        rule: 3,
        id,
        where: `${u.file}:${u.line}`,
        detail: `retired valence word(s) ${retired.map((v) => `\`${v}\` → \`${RETIRED_VALENCE[v]}\``).join(', ')}`,
      });
    }
    if (retiredAxis.length > 0) {
      findings.push({
        rule: 3,
        id: `${id}#axis`,
        where: `${u.file}:${u.line}`,
        detail: `retired axis value(s) ${retiredAxis.map((v) => `\`${v}\` → ${RETIRED_AXIS_VALUES[v].axis}="${RETIRED_AXIS_VALUES[v].to}"`).join(', ')}`,
      });
    }
    // No single axis accounts for every claimed member — Badge's
    // `positive|warning|error|info|progress|brand|neutral` is valence + emphasis.
    if (mixed) {
      findings.push({
        rule: 3,
        id: `${id}#mixed`,
        where: `${u.file}:${u.line}`,
        detail: `mixes ${mixed.length} axes (${mixed.join(' + ')}) — split the union`,
      });
    }

    const miscased = u.literal ? u.members.filter((v) => !CASING.test(v)) : [];
    if (miscased.length > 0) {
      findings.push({
        rule: 3,
        id: `${id}#casing`,
        where: `${u.file}:${u.line}`,
        detail: `value(s) not ${GRAMMAR.casing.rule}: ${miscased.map((v) => `\`${v}\` → \`${toKebab(v)}\``).join(', ')} (ADR-033:145)`,
      });
    }

    const valence = STATUS_UNION.test(u.name) ? u.members.filter((v) => VALENCE.has(v)) : [];
    if (valence.length > 0) {
      findings.push({
        rule: 3,
        id: `${id}#status-valence`,
        where: `${u.file}:${u.line}`,
        detail: `valence word(s) ${valence.map((v) => `\`${v}\``).join(', ')} in a status union — status holds lifecycle words (e.g. \`failed\`); valence belongs on \`tone\` (ADR-033:131)`,
      });
    }

    const steps = STEP_UNION.test(u.name)
      ? u.members.filter((v) => Object.prototype.hasOwnProperty.call(RETIRED_STEPS, v))
      : [];
    if (steps.length > 0) {
      findings.push({
        rule: 3,
        id: `${id}#step`,
        where: `${u.file}:${u.line}`,
        detail: `retired step word(s) ${steps.map((v) => `\`${v}\` → \`${RETIRED_STEPS[v].default}\``).join(', ')} (§ 3)`,
      });
    }
  }
  return findings;
}

// ── Rule 3 (name-identified axes) — a retired PROP NAME, or a retired value
//    on a union this axis names (§ 2, #2001) ──────────────────────────────────

/**
 * A union carries a name-identified axis when its type name ends in the axis's
 * canonical word OR one of its retired words, AND every member belongs to the
 * axis's vocabulary — the second half is what excludes a homonym like
 * `SortDirection`. A canonically-named union with canonical values (e.g.
 * `DividerOrientation`) is correct and produces nothing.
 */
function nameIdentifiedAxisFindings(unions) {
  const findings = [];
  for (const u of unions) {
    const lowered = u.name.toLowerCase();
    for (const [axis, spec] of Object.entries(NAME_IDENTIFIED_AXES)) {
      const retiredName = Object.keys(spec.retiredNames).find((n) => lowered.endsWith(n));
      const usesCanonical = lowered.endsWith(spec.canonical);
      if (!retiredName && !usesCanonical) continue;

      // Corroborate before asserting the axis: a shared word is not the axis.
      const vocab = new Set([...spec.values, ...Object.keys(spec.retiredValues)]);
      if (!u.members.every((m) => vocab.has(m))) continue;

      if (retiredName) {
        findings.push({
          rule: 3,
          id: `${u.name}#name`,
          where: `${u.file}:${u.line}`,
          detail: `type name carries the retired ${axis} word \`${retiredName}\` → \`${spec.canonical}\` (§ 2)`,
        });
      }
      const retiredVals = u.members.filter(
        (m) => Object.prototype.hasOwnProperty.call(spec.retiredValues, m)
      );
      if (retiredVals.length > 0) {
        findings.push({
          rule: 3,
          id: `${u.name}#values`,
          where: `${u.file}:${u.line}`,
          detail: `retired ${axis} value(s) ${retiredVals
            .map((v) => `\`${v}\` → \`${spec.retiredValues[v]}\``)
            .join(', ')}`,
        });
      }
    }
  }
  return findings;
}

// ── Rule 4 — a BEM modifier carries its axis prefix ────────────────────────

/**
 * Every BEM modifier authored in component CSS, with the files it appears in.
 * Reads CSS only: a modifier built from a runtime value in TSX
 * (`` `bds-x--${tone}` ``) has no static spelling to judge, which is the same
 * blind spot slot-pattern-check documents.
 */
function collectModifiers(componentsDir) {
  const files = walk(componentsDir, '.css');
  const mods = new Map();
  const occurrences = [];
  for (const file of files) {
    const src = fs.readFileSync(file, 'utf8');
    // The block is captured lazily so `.bds-service-tag__dot--sm` yields block
    // `service-tag`, not `service`: a greedy block would swallow the element
    // separator, and rule 4's service-line carve-out is keyed on the block.
    for (const m of src.matchAll(/\.bds-([a-z0-9-]+?)(?:__[a-z0-9-]+)?--([a-z0-9-]+)/g)) {
      const [, block, mod] = m;
      if (!mods.has(mod)) mods.set(mod, new Set());
      mods.get(mod).add(file);
      occurrences.push({ block, mod, file });
    }
  }
  return { mods, occurrences, files: files.length };
}

// ── Rule 4's service-line carve-out (§ Named exceptions) ───────────────────

/**
 * The six service lines, read from the type that defines them rather than
 * re-listed here. A second copy is a second thing to forget: `back-office` was
 * renamed from `service` once already, and the alias is still in the union
 * pending a major.
 */
function serviceLines(componentsDir) {
  const config = path.join(componentsDir, 'ServiceTag', 'service-config.ts');
  const src = fs.readFileSync(config, 'utf8');
  const m = /export type ServiceLine\s*=\s*([^;]+);/.exec(src);
  if (!m) throw new Error(`${config} no longer declares \`export type ServiceLine\` — the carve-out cannot be sourced`);
  const values = new Set([...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]));
  if (values.size === 0) throw new Error(`${config} declares ServiceLine with no string members`);
  return values;
}

/**
 * The BEM blocks that emit a modifier from a `ServiceLine`-typed value. Both
 * halves are required: the identifier has to be annotated `ServiceLine`, AND
 * the block has to interpolate that identifier. Card is why — it imports
 * `ServiceLine` and derives `CardServiceLine` from it, but emits its service
 * surface as the prefixed `bds-card--service-line-${serviceLine}` while
 * `.bds-card--variant-brand` is an
 * unrelated variant. A directory-level "imports ServiceLine" test would exempt
 * that variant and hide a real § 4 finding.
 */
function serviceLineBlocks(componentsDir) {
  const blocks = new Set();
  for (const file of walk(componentsDir, '.tsx')) {
    const src = fs.readFileSync(file, 'utf8');
    const idents = new Set(
      [...src.matchAll(/(\w+)\??\s*:\s*ServiceLine\b(?!\w)/g)].map((m) => m[1])
    );
    if (idents.size === 0) continue;
    for (const m of src.matchAll(/`bds-([a-z0-9-]+?)--\$\{(\w+)\}`/g)) {
      if (idents.has(m[2])) blocks.add(m[1]);
    }
  }
  return blocks;
}

/**
 * `exempt(mod, file)` — true when every occurrence of `mod` in `file` sits on a
 * service-line-emitting block. "Every" is the load-bearing word: one file can
 * declare two blocks, and a single non-service occurrence has to keep the whole
 * (mod, file) pair reportable, or the carve-out becomes the blanket allowlist
 * #1982 AC #2 forbids.
 */
function serviceLineExemption(occurrences, lines, blocks) {
  const byPair = new Map();
  for (const { block, mod, file } of occurrences) {
    const key = `${mod}\0${file}`;
    if (!byPair.has(key)) byPair.set(key, []);
    byPair.get(key).push(block);
  }
  return (mod, file) => {
    if (!lines.has(mod)) return false;
    const seen = byPair.get(`${mod}\0${file}`);
    return Array.isArray(seen) && seen.length > 0 && seen.every((b) => blocks.has(b));
  };
}

function modifierFindings(mods, exempt = () => false) {
  const findings = [];
  for (const [mod, files] of mods) {
    const live = [...files].filter((f) => !exempt(mod, f)).sort();
    if (live.length === 0) continue;
    const where = live[0];
    const prefix = [...MODIFIER_AXES].find((a) => mod.startsWith(`${a}-`));

    if (prefix) {
      // Prefixed — the axis is explicit, so the VALUE is judgeable.
      const value = mod.slice(prefix.length + 1);
      // A word on this axis's own closed list is canonical here, whatever it
      // means on another axis: `information` is retired as a valence (→ `info`)
      // but is the service line's name on `service-line` (#1927).
      const onOwnList = Boolean(AXES[prefix]?.values?.has(value));
      if (!onOwnList && Object.prototype.hasOwnProperty.call(RETIRED_VALENCE, value)) {
        findings.push({
          rule: 4, id: `--${mod}`, where,
          detail: `retired valence word \`${value}\` → \`${RETIRED_VALENCE[value]}\``,
        });
      } else if (Object.prototype.hasOwnProperty.call(RETIRED_AXIS_VALUES, value)) {
        findings.push({
          rule: 4, id: `--${mod}`, where,
          detail: `retired axis value \`${value}\` → ${RETIRED_AXIS_VALUES[value].axis}-${RETIRED_AXIS_VALUES[value].to}`,
        });
      }
      continue;
    }

    if (BOOLEAN_MODIFIERS.has(mod)) continue;

    // A bare value may be legal on more than one axis (`neutral` is valence and
    // emphasis), and that ambiguity is precisely what § 4's prefix removes — so
    // name every candidate rather than guessing one.
    const axes = [...axesOf(mod)].sort();
    const retired = Object.prototype.hasOwnProperty.call(RETIRED_VALENCE, mod);
    findings.push({
      rule: 4,
      id: `--${mod}`,
      where,
      detail: retired
        ? `bare modifier carrying retired word \`${mod}\` → \`--tone-${RETIRED_VALENCE[mod]}\``
        : axes.length > 0
          ? `bare modifier — ${axes.map((a) => `\`--${a}-${mod}\``).join(' or ')}, needs its axis prefix`
          : 'bare modifier — needs its axis prefix (§ 4)',
    });
  }
  return findings;
}

// ── Rule 5 — § 6's default-deny ────────────────────────────────────────────

/**
 * A word standing in a GOVERNED axis position that is on no closed list. The
 * scope is deliberately narrow: § 6 closes the lists the ADR closes, so
 * default-deny reaches a `tone`/`emphasis`/`appearance`/`density` union member
 * and a modifier already carrying one of those prefixes. It does NOT reach
 * `variant` or `status`, whose lists § 2 leaves open per-component, nor an
 * arbitrary CSS keyword value.
 *
 * This is what catches the NOVEL word — `tone="catastrophic"`,
 * `--tone-emergency` — which rules 3 and 4 cannot, because they only know the
 * words already retired. A new word is legal only via a § 6 amendment.
 */
function vocabularyFindings(unions, mods) {
  const findings = [];
  const governed = Object.entries(AXES).filter(([, spec]) => spec.values);

  for (const u of unions) {
    // A union names its axis through its type name — `BannerTone` → tone.
    const lowered = u.name.toLowerCase();
    // `type` governs `--type-*` modifiers only: `*Type` is also the HTML input-type
    // concept (`AddableEntryPrimaryInputType`), so a type-name match would misjudge it.
    const match = governed.find(([axis]) => axis !== 'type' && lowered.endsWith(axis));
    if (!match) continue;
    const [axis, spec] = match;
    for (const member of u.members) {
      if (spec.values.has(member)) continue;
      // Already reported by rule 3 as a named retirement; not a novel word.
      if (Object.prototype.hasOwnProperty.call(RETIRED_VALENCE, member)) continue;
      if (Object.prototype.hasOwnProperty.call(RETIRED_AXIS_VALUES, member)) continue;
      findings.push({
        rule: 5,
        id: `${u.name}.${member}`,
        where: `${u.file}:${u.line}`,
        detail: `\`${member}\` is on no closed list for the ${axis} axis (${[...spec.values].join(' · ')}) — needs a § 6 amendment`,
      });
    }
  }

  for (const [mod, files] of mods) {
    const match = governed.find(([axis]) => mod.startsWith(`${axis}-`));
    if (!match) continue;
    const [axis, spec] = match;
    const value = mod.slice(axis.length + 1);
    if (spec.values.has(value)) continue;
    if (Object.prototype.hasOwnProperty.call(RETIRED_VALENCE, value)) continue;
    if (Object.prototype.hasOwnProperty.call(RETIRED_AXIS_VALUES, value)) continue;
    findings.push({
      rule: 5,
      id: `--${mod}`,
      where: [...files].sort()[0],
      detail: `\`${value}\` is on no closed list for the ${axis} axis (${[...spec.values].join(' · ')}) — needs a § 6 amendment`,
    });
  }
  return findings;
}

/**
 * The same default-deny, applied to a colour Semantic's ROLE (#3478): the first
 * word after its purpose must be on tokens/naming-grammar.json
 * `tiers.semantic.colorRoles`. Without it `--bds-background-section-1` parsed
 * as purpose + role, because `section` sits on the NON-colour `roles` list, and
 * every rule passed it. The purpose is the colour slot slotFor() picks, longest
 * match first, so `--bds-border-width-*` keys to its property slot and is not
 * judged here. Reads dist/tokens.css.
 *
 * One finding per name, as vocabularyFindings defers to rule 3: a name with no
 * Figma variable is rule 9's (`--bds-text-transform-*` lives in gap-fills.css),
 * and a banned segment in the role position is rule 8's (`nav` → `navigation`).
 */
const COLOR_ROLES = new Set(GRAMMAR.tiers.semantic.colorRoles.values);

function colorRoleFindings(names, figmaNames) {
  const findings = [];
  for (const name of names) {
    const slot = slotFor(name);
    if (slot?.family !== 'color' || slot.tier !== 'semantic') continue;
    const role = bodyOf(name).slice(slot.slot.length + 1).split('-')[0];
    if (!role || COLOR_ROLES.has(role)) continue;
    if (!figmaNames.has(name) || BANNED_SEGMENTS.has(role)) continue;
    findings.push({
      rule: 5,
      id: name,
      detail: `colour role \`${role}\` is on no closed list (tokens/naming-grammar.json `
        + '`tiers.semantic.colorRoles`) — reuse an existing role, or add the Figma variable first',
    });
  }
  return findings;
}

// ── Rule 6 — the deleted family must not come back ─────────────────────────

/**
 * Every directory in this repo where a reference to a deleted token can live.
 * `components/` + `content-system/` are the published surface, `stories/` +
 * `.storybook/` render it, `tokens/` can alias one name to another, and
 * `docs-site/` is where both of the live references #1958 found actually were —
 * #1956 had cleared `components/ui`, and no gate had ever read the docs site.
 *
 * #1958's AC also named `lib/`, from the `@/lib/tokens` import path in
 * CLAUDE.md. That path is a CONSUMER-repo alias; brik-bds has no root `lib/`
 * (`find . -maxdepth 3 -type d -name lib` returns only `docs-site/lib`, already
 * covered here, and `scripts/lib`, which is tooling). Listing it would have
 * been a silently-empty scan, which is why a named-but-missing directory is a
 * hard failure below rather than an empty walk.
 */
const REFERENCE_DIRS = ['components', 'content-system', 'docs-site', 'stories', 'tokens', '.storybook'];
const REFERENCE_EXTS = ['.css', '.ts', '.tsx', '.mdx'];
const REFERENCE_SKIP_DIRS = new Set(['node_modules', '__tests__', '.next', 'dist', 'out', 'build']);

/**
 * The two shapes a reference takes. Prose ABOUT the retired family is legal —
 * this ADR, this file, and the migration notes all have to be able to name it —
 * so matching a bare token name would make the gate un-documentable. Both
 * patterns therefore require the syntax that makes the name load-bearing.
 */
const REFERENCE_PATTERNS = [
  // The CSS consumption. This is the form that renders nothing once the name is
  // deleted, and the form the AC names.
  { re: /var\(\s*(--(?:[a-z0-9-]+-)?status-[a-z0-9-]+)/g, form: 'var()' },
  // The docs-site ColorGrid form: the name is a data string the component wraps
  // in var() at render time, so a stale one paints a blank swatch and no
  // var()-shaped grep finds it. Both `status-` swatches in color.mdx were live
  // in this form when #1958 started, and the handoff that scoped the issue read
  // them as zero consumers because it grepped for `var(`.
  { re: /cssVar:\s*'(--(?:[a-z0-9-]+-)?status-[a-z0-9-]+)'/g, form: 'cssVar' },
];

function walkExts(dir, exts, acc = []) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return acc;
  }
  for (const e of entries) {
    const child = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (REFERENCE_SKIP_DIRS.has(e.name)) continue;
      walkExts(child, exts, acc);
    } else if (exts.some((x) => e.name.endsWith(x))) {
      // Stories and tests are IN scope here, unlike walk(): a story that paints
      // itself with a deleted token is a broken story, and there is no
      // vocabulary judgement to be blind to — the name either exists or it does
      // not.
      acc.push(child);
    }
  }
  return acc;
}

function collectReferences(dirs) {
  const byName = new Map();
  let files = 0;
  for (const dir of dirs) {
    // A directory that moved or was renamed must not read as a directory with
    // nothing in it. walkExts() swallows ENOENT so one bad entry cannot abort
    // the others; the coverage claim is asserted here instead.
    if (!fs.existsSync(dir)) {
      throw new Error(`reference dir ${dir} does not exist — fix REFERENCE_DIRS or pass --refs`);
    }
    for (const file of walkExts(dir, REFERENCE_EXTS)) {
      files += 1;
      const src = fs.readFileSync(file, 'utf8');
      for (const { re, form } of REFERENCE_PATTERNS) {
        for (const m of src.matchAll(re)) {
          const name = m[1];
          if (!byName.has(name)) byName.set(name, []);
          byName.get(name).push({ where: `${file}:${lineOf(src, m.index)}`, form });
        }
      }
    }
  }
  return { byName, files };
}

/**
 * What each deleted name actually resolved to, transcribed from the block
 * #1958 removed from `tokens/gap-fills.css` rather than derived from the name.
 *
 * Deriving it is what makes a gate print a target that breaks the thing it was
 * asked to fix — #1982's failure mode, one rule over. Three of these are not
 * "drop the `status-` segment": the `-subtle` names fold into `surface`
 * (the purpose already means the subtle tint, #1909 § D), `status-neutral`
 * aliased `--surface-neutral` and NOT `--background-neutral` (the saturated
 * #363636 is a different colour from the #d4d4d4 it shipped), and a retired
 * valence word has to route through § 1 — `--background-status-error` is
 * `--background-negative`, never `--background-error`, which does not exist.
 */
const REFERENCE_TARGETS = {
  '--background-status-error': '--bds-background-negative',
  '--background-status-error-subtle': '--bds-surface-negative',
  '--background-status-success': '--bds-background-positive',
  '--background-status-success-subtle': '--bds-surface-positive',
  '--background-status-warning': '--bds-background-warning',
  '--background-status-warning-subtle': '--bds-surface-warning',
  '--text-status-error': '--bds-text-negative',
  '--text-status-success': '--bds-text-positive',
  '--text-status-warning': '--bds-text-warning',
  '--surface-status-error': '--bds-surface-negative',
  '--surface-status-success': '--bds-surface-positive',
  '--surface-status-warning': '--bds-surface-warning',
  '--background-status-info': '--bds-background-info',
  '--background-status-info-subtle': '--bds-surface-info',
  '--text-status-info': '--bds-text-info',
  '--surface-status-info': '--bds-surface-info',
  '--background-status-neutral': '--bds-surface-neutral',
  '--text-status-neutral': '--bds-text-neutral',
  '--background-status-purple': '--bds-background-accent-purple',
  '--background-status-orange': '--bds-background-accent-orange',
};

/**
 * A name outside the twenty is a novel `status-` spelling, not a stale
 * reference — nothing was deleted that it could point at. Say so instead of
 * guessing a target, because the guess is the dangerous half.
 */
function referenceTarget(name) {
  return Object.prototype.hasOwnProperty.call(REFERENCE_TARGETS, name)
    ? REFERENCE_TARGETS[name]
    : null;
}

function referenceFindings(refs) {
  const findings = [];
  for (const [name, sites] of refs.byName) {
    const target = referenceTarget(name);
    const extra = sites.length > 1 ? ` (+${sites.length - 1} more site(s))` : '';
    findings.push({
      rule: 6,
      id: name,
      where: sites[0].where,
      detail: target
        ? `\`${name}\` was deleted with the status family (#1958) → \`${target}\`; `
          + `reference is a ${sites[0].form}${extra}`
        : `\`${name}\` uses the retired \`status-\` segment (§ Token families) and was never `
          + `a token — no migration target; reference is a ${sites[0].form}${extra}`,
    });
  }
  return findings;
}

// ── Rule 7 — a colour Primitive parses as color-{family}-{step} ────────────

const COLOR_GRAMMAR = GRAMMAR.tiers.primitive.color;
const COLOR_FAMILIES = new Set(COLOR_GRAMMAR.families);
const COLOR_STEPS = new Set(COLOR_GRAMMAR.steps);
const RETIRED_WORD_STEPS = new Set(COLOR_GRAMMAR.retiredWordSteps);
// Non-numeric families and named endpoints (#2677): closed lists, still read from the grammar file.
const { $comment: _nf, $purposes: _nfp, ...COLOR_NAMED_FAMILIES } = COLOR_GRAMMAR.namedFamilies;
const { $comment: _ns, $purposes: _nsp, ...COLOR_NAMED_STEPS } = COLOR_GRAMMAR.namedSteps;
// Single colour names that are not a family member at all (#2689): `transparent`, `lightbox`.
const COLOR_NAMED_EXCEPTIONS = new Set(GRAMMAR.steps.namedExceptions);

/**
 * ADR-043 § 2/§ 4 declare ONE colour Primitive body, `color-{family}-{step}`,
 * with a closed family list and numeric steps. Rule 1 deliberately skips colour
 * (a colour tail was a role under ADR-033 § 3), so nothing judged the colour
 * ramps until this rule. Families and steps are read from the grammar file.
 */
function colorBodyFindings(byName) {
  const findings = [];
  for (const name of byName.keys()) {
    const body = bodyOf(name); // `--bds-color-*` and a bare `--color-*` both parse (#2670)
    if (!body.startsWith('color-')) continue;
    const parts = body.slice('color-'.length).split('-');
    const step = parts[parts.length - 1];
    const family = parts.slice(0, -1).join('-');
    if (parts.length === 2 && COLOR_FAMILIES.has(family) && COLOR_STEPS.has(step)) continue;
    if (parts.length === 2 && COLOR_NAMED_STEPS[family]?.includes(step)) continue;
    if (COLOR_NAMED_FAMILIES[parts[0]]?.includes(parts.slice(1).join('-'))) continue;
    if (COLOR_NAMED_EXCEPTIONS.has(`--${body}`)) continue;
    findings.push({
      rule: 7,
      id: name,
      detail: parts.length === 2 && COLOR_FAMILIES.has(family) && RETIRED_WORD_STEPS.has(step)
        ? `word step \`${step}\` is retired (ADR-043 § 4) — numeric \`${COLOR_GRAMMAR.steps[0]}\`-`
          + `\`${COLOR_GRAMMAR.steps[COLOR_GRAMMAR.steps.length - 1]}\` only; removed in #2670`
        : `\`${name}\` does not parse as \`--${COLOR_GRAMMAR.body}\` `
          + `(families: ${COLOR_GRAMMAR.families.join(' | ')}; steps: numeric ${COLOR_GRAMMAR.steps[0]}-`
          + `${COLOR_GRAMMAR.steps[COLOR_GRAMMAR.steps.length - 1]})`,
    });
  }
  return findings;
}

// ── Rule 8 — no banned segment in a --bds-* name (#3088) ───────────────────

const SEGMENT_RULES = GRAMMAR.segments;
const ALLOWED_ABBREVIATIONS = new Set(SEGMENT_RULES.allowedAbbreviations);
const BANNED_SEGMENTS = new Set(SEGMENT_RULES.bannedSegments.filter((w) => !ALLOWED_ABBREVIATIONS.has(w)));
const JOINED_STEMS = Object.fromEntries(Object.entries(SEGMENT_RULES.bannedJoinedStems).filter(([k]) => k !== '$comment'));
const TIER4_REGISTRY = path.join('manifest', 'tier4-hooks.json');

/** The old spellings TIER4_ALIASES keeps for one minor — the existing alias mechanism, mirrored in the registry. */
function tier4AliasNames() {
  if (!fs.existsSync(TIER4_REGISTRY)) return new Set();
  return new Set(Object.keys(JSON.parse(fs.readFileSync(TIER4_REGISTRY, 'utf8')).aliases ?? {}));
}

/**
 * Names the gate judges: every `--bds-*` declared in dist/tokens.css, plus any
 * Primitive/Semantic name (one on a registry slot) a component stylesheet
 * declares. A component-scoped Tier 4 hook has no slot, so it is lint-tokens'.
 */
function collectSegmentNames(tokenNames, componentsDir) {
  const names = new Map();
  for (const name of tokenNames) if (name.startsWith(`--${ID}-`)) names.set(name, 'dist/tokens.css');
  for (const file of walk(componentsDir, '.css')) {
    for (const m of blankComments(fs.readFileSync(file, 'utf8')).matchAll(/(--[A-Za-z0-9_-]+)\s*:/g)) {
      if (m[1].startsWith(`--${ID}-`) && slotFor(m[1]) && !names.has(m[1])) names.set(m[1], file);
    }
  }
  return names;
}

function segmentFindings(names, aliases) {
  const findings = [];
  for (const [name, where] of names) {
    if (aliases.has(name)) continue;
    for (const seg of new Set(bodyOf(name).split('-'))) {
      const joined = JOINED_STEMS[seg];
      if (!joined && !BANNED_SEGMENTS.has(seg)) continue;
      const fix = joined ?? SEGMENT_RULES.suggestions[seg];
      findings.push({
        rule: 8,
        id: name,
        where,
        detail: `\`${seg}\` is ${joined ? 'a run-on component name' : 'a banned abbreviation'} — `
          + `${fix ? `write \`${fix}\`` : 'spell the full word'} (tokens/naming-grammar.json § segments)`,
      });
    }
  }
  return findings;
}

// ── Rule 9 — every name is born in Figma (#3240) ───────────────────────────

/**
 * The files the Figma sync writes: Style Dictionary (figma-tokens*) and
 * generate-modes-css (modes-*, layout-fluid), all from design-tokens/.
 * dist-assemble.mjs bundles these WITH the hand-written files (gap-fills,
 * ratios, fluid-type, animations) — a name only those declare has no Figma
 * variable behind it.
 *
 * The Brik Brand Kit is read as its pulled variables (brik.json), NOT as the
 * compiled theme-brand-brik.generated.css: compileClientTheme re-emits
 * hand-written names beside the kit's own (a name with no matching Figma
 * variable), so the compiled file would launder them into canon.
 */
const FIGMA_GENERATED = [
  ...[
    'figma-tokens.css', 'figma-tokens-dark.css',
    'modes-borderwidth.css', 'modes-spacing.css', 'modes-typography.css', 'modes-borderradius.css',
    'modes-width.css', 'layout-fluid.css',
  ].map((f) => path.join('tokens', f)),
  path.join('design-tokens', 'brand-kits', 'brik.json'),
];

/** A pulled Figma variable set: `{ "<collection/mode>": { group: { name: { $value } } } }` → `--bds-group-name`. */
function variableNames(node, segments, names) {
  if (node === null || typeof node !== 'object') return;
  if ('$value' in node || 'value' in node) {
    names.add(`--${ID}-${segments.join('-').replace(/[/\s]+/g, '-').toLowerCase()}`);
    return;
  }
  for (const [key, child] of Object.entries(node)) variableNames(child, [...segments, key], names);
}

function collectFigmaNames(files) {
  const names = new Set();
  for (const file of files) {
    if (!fs.existsSync(file)) throw new Error(`${file} does not exist (rule 9 reads the Figma-generated files)`);
    if (file.endsWith('.json')) {
      for (const [key, collection] of Object.entries(JSON.parse(fs.readFileSync(file, 'utf8')))) {
        if (!key.startsWith('$')) variableNames(collection, [], names);
      }
      continue;
    }
    for (const m of blankComments(fs.readFileSync(file, 'utf8')).matchAll(/(--[A-Za-z0-9_-]+)\s*:/g)) names.add(m[1]);
  }
  return names;
}

function provenanceFindings(tokenNames, figmaNames) {
  const findings = [];
  for (const name of tokenNames) {
    if (figmaNames.has(name)) continue;
    findings.push({
      rule: 9,
      id: name,
      where: 'dist/tokens.css',
      detail: 'declared in no Figma-generated file — add the variable in Figma and re-run the sync; '
        + 'a hand-written token file takes no new names',
    });
  }
  return findings;
}

// ── Baseline ────────────────────────────────────────────────────────────────

/**
 * The baseline is `{ "<rule>": { "<id>": <issue> } }`. An entry with no integer
 * issue number is not a disposition and hard-fails, same as no entry at all —
 * an allowlist with no owner is how the audit re-rots.
 */
function loadBaseline(file) {
  if (!fs.existsSync(file)) return { rules: {}, path: file, present: false };
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    return { error: `${file} is not valid JSON — ${err.message}` };
  }
  return { rules: parsed.rules ?? {}, path: file, present: true };
}

// ── Reporting ───────────────────────────────────────────────────────────────

const RULE_NAMES = {
  1: 'step vocabulary (§ 3)',
  2: 'one name, two value types (§ 5)',
  3: 'union mixes axes or carries a retired word (§ 2)',
  4: 'BEM modifier without its axis prefix (§ 4)',
  5: 'word on no closed list — default-deny (§ 6)',
  6: 'reference to a deleted --*-status-* token (§ Token families)',
  7: 'colour Primitive is not color-{family}-{step} (ADR-043 § 2, § 4)',
  8: 'banned abbreviation or run-on stem in a --bds-* name (#3088)',
  9: 'name with no Figma variable behind it (#3240)',
};

function main() {
  const args = process.argv.slice(2);
  const json = args.includes('--json');
  const census = args.includes('--census');
  const noBaseline = args.includes('--no-baseline');
  const flag = (name, fallback) => {
    const i = args.indexOf(name);
    return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
  };
  const tokensPath = flag('--tokens', DEFAULT_TOKENS);
  const componentsDir = flag('--components', DEFAULT_COMPONENTS);
  const baselinePath = flag('--baseline', BASELINE_PATH);
  const referenceDirs = flag('--refs', REFERENCE_DIRS.join(',')).split(',').filter(Boolean);
  const figmaFiles = flag('--figma', FIGMA_GENERATED.join(',')).split(',').filter(Boolean);
  const onlyRule = args.includes('--rule') ? Number(flag('--rule', '0')) : null;

  if (onlyRule !== null && !RULE_NAMES[onlyRule]) {
    console.error(`lint-naming-canon: --rule must be 1-9, got ${onlyRule}`);
    process.exit(2);
  }

  if (!fs.existsSync(tokensPath)) {
    console.error(`SCAN FAILED — ${tokensPath} does not exist. Run \`npm run build:dist-tokens\` first.`);
    process.exit(2);
  }
  if (!fs.existsSync(componentsDir)) {
    console.error(`SCAN FAILED — ${componentsDir} does not exist.`);
    process.exit(2);
  }

  let tokens; let unions; let modifiers; let refs; let lines; let slBlocks; let figmaNames;
  try {
    tokens = collectDeclarations(tokensPath);
    unions = collectUnions(componentsDir);
    modifiers = collectModifiers(componentsDir);
    refs = collectReferences(referenceDirs);
    lines = serviceLines(componentsDir);
    slBlocks = serviceLineBlocks(componentsDir);
    figmaNames = collectFigmaNames(figmaFiles);
  } catch (err) {
    console.error(`SCAN FAILED — ${err.message}`);
    process.exit(2);
  }

  // Every denominator asserted. A parse that found nothing must never read as
  // clean — that is how a gate goes quietly green after a regex stops matching.
  const denominators = [
    ['token declarations', tokens.declarations],
    ['token names', tokens.byName.size],
    ['prop unions', unions.unions.length],
    ['BEM modifiers', modifiers.mods.size],
    ['reference files', refs.files],
    // Both halves of rule 4's carve-out. Zero service lines means the type moved
    // and the exemption silently stopped applying; zero blocks means the
    // emission regex stopped matching. Either way the carve-out is not doing
    // what the ADR says it does, so neither may read as a clean scan.
    ['service lines', lines.size],
    ['service-line blocks', slBlocks.size],
    ['Figma-generated names', figmaNames.size],
  ];
  const empty = denominators.filter(([, n]) => n === 0);
  if (empty.length > 0) {
    console.error(`SCAN FAILED — parsed 0 ${empty.map(([n]) => n).join(', 0 ')}.`);
    console.error('A zero denominator is a broken scan, not a clean tree.');
    process.exit(2);
  }

  const baseline = noBaseline ? { rules: {} } : loadBaseline(baselinePath);
  if (baseline.error) {
    console.error(`SCAN FAILED — ${baseline.error}`);
    process.exit(2);
  }

  let all = [
    ...stepFindings(tokens.byName),
    ...typeFindings(tokens.byName),
    ...unionFindings(unions.unions),
    ...nameIdentifiedAxisFindings(unions.unions),
    ...modifierFindings(
      modifiers.mods,
      serviceLineExemption(modifiers.occurrences, lines, slBlocks)
    ),
    ...vocabularyFindings(unions.unions, modifiers.mods),
    ...colorRoleFindings(tokens.byName.keys(), figmaNames),
    ...referenceFindings(refs),
    ...colorBodyFindings(tokens.byName),
    ...segmentFindings(collectSegmentNames(tokens.byName.keys(), componentsDir), tier4AliasNames()),
    ...provenanceFindings(tokens.byName.keys(), figmaNames),
  ];
  if (onlyRule !== null) all = all.filter((f) => f.rule === onlyRule);

  // Partition against the baseline, and find entries that no longer violate.
  const live = [];
  const baselined = [];
  const seen = new Set();
  const bareEntries = [];
  for (const f of all) {
    const entry = baseline.rules[String(f.rule)]?.[f.id];
    seen.add(`${f.rule} ${f.id}`);
    if (entry === undefined) {
      live.push(f);
    } else if (!Number.isInteger(entry)) {
      bareEntries.push({ ...f, entry });
      live.push(f);
    } else {
      baselined.push({ ...f, issue: entry });
    }
  }

  const stale = [];
  for (const [rule, entries] of Object.entries(baseline.rules)) {
    if (onlyRule !== null && Number(rule) !== onlyRule) continue;
    for (const id of Object.keys(entries)) {
      if (!seen.has(`${rule} ${id}`)) stale.push({ rule: Number(rule), id });
    }
  }

  if (json) {
    console.log(JSON.stringify({
      tokens: path.relative(process.cwd(), tokensPath),
      components: path.relative(process.cwd(), componentsDir),
      scanned: Object.fromEntries(denominators),
      live, baselined, stale,
    }, null, 2));
    process.exit(live.length > 0 || stale.length > 0 ? 1 : 0);
  }

  // Denominator first, always — what was scanned, not only what was found.
  console.error(
    `lint-naming-canon: ${tokens.byName.size} token name(s) / ${tokens.declarations} declaration(s), `
    + `${unions.unions.length} prop union(s) in ${unions.files} file(s), `
    + `${modifiers.mods.size} BEM modifier(s) in ${modifiers.files} file(s), `
    + `${refs.files} file(s) scanned for references in ${referenceDirs.length} dir(s), `
    + `${lines.size} service line(s) exempt on ${slBlocks.size} block(s)`
  );

  for (const rule of onlyRule !== null ? [onlyRule] : [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
    const l = live.filter((f) => f.rule === rule);
    const b = baselined.filter((f) => f.rule === rule);
    if (l.length === 0 && b.length === 0) continue;
    console.error('');
    console.error(`  Rule ${rule} — ${RULE_NAMES[rule]}: ${l.length} live, ${b.length} baselined`);
    for (const f of l) {
      console.error(`  ✗ ${f.id} — ${f.detail}${f.where ? `  [${f.where}]` : ''}`);
    }
    if (census) {
      for (const f of b) console.error(`  · ${f.id} — ${f.detail}  (baselined, #${f.issue})`);
    }
  }

  if (bareEntries.length > 0) {
    console.error('');
    for (const f of bareEntries) {
      console.error(`  ✗ ${f.id} — baseline entry is \`${JSON.stringify(f.entry)}\`, not an issue number`);
    }
  }

  if (stale.length > 0) {
    console.error('');
    console.error(`  ${stale.length} STALE baseline entr(ies) — no longer violating, so the entry must go:`);
    for (const s of stale) console.error(`  ✗ rule ${s.rule}: ${s.id}`);
    console.error(`  Remove them from ${baselinePath}. The baseline is a countdown, not a carve-out —`);
    console.error('  an entry that outlives its fix is how the allowlist becomes permanent.');
  }

  if (live.length > 0 || stale.length > 0) {
    console.error('');
    if (live.length > 0) {
      console.error(`${live.length} naming-canon violation(s). ${ADR} is the spec.`);
      console.error('Use the canonical word, or amend the ADR per § 6 (a negative search, an');
      console.error(`\`## Amendments\` entry, and this gate's list — in one PR).`);
    }
    process.exit(1);
  }

  console.error('');
  console.error(`clean — 0 live violation(s), ${baselined.length} baselined against `
    + `${new Set(baselined.map((f) => f.issue)).size} remediation issue(s).`);
  process.exit(0);
}

main();
