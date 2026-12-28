#!/usr/bin/env node
/**
 * Generate `tokens/modes-{collection}.css` from `design-tokens/tokens-studio.json`.
 *
 * Operationalizes the dormant non-color modes documented in BDS #340. Reads
 * the multi-modal Figma export, resolves primitive references, and emits one
 * CSS block per non-default mode keyed to `[data-mode-{collection}="{mode}"]`
 * — same pattern the dark-color cascade uses, generalized.
 *
 * Currently wires:
 *   - spacing     → padding-* and gap-* tokens
 *   - typography  → display-* and heading-* type scales
 *   - border-width → border-width-{sm,md,lg,xl,huge}
 *
 * spacing and typography also emit a device-to-mode map (ADR-051 § 4):
 * `[data-mode-{attr}-mobile="{mode}"]` under `@media (width < <tablet px>)`.
 *
 * Easy to extend to:
 *   - breakpoint / icon
 *
 * Run:
 *   node scripts/generate-modes-css.mjs              # all wired collections
 *   node scripts/generate-modes-css.mjs --collection spacing
 *
 * Output: writes tokens/modes-{collection}.css and prints a per-mode summary.
 *
 * Source-of-truth contract: this script is RE-RUNNABLE. When Figma updates
 * the spacing modes (or any wired collection), re-run via `npm run build:modes`
 * and commit the regenerated CSS files. Don't hand-edit the output.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PREFIX } from './lib/bds-prefix.mjs';
import { LAYOUT_TIER, layoutFluidEntries, resolveSpaceRef } from './lib/layout-fluid.mjs';

// Re-exported: the fluid math moved to ./lib/layout-fluid.mjs (brik-bds#2954) so
// compileClientTheme can share it; existing importers keep this path.
export { fmtNum, buildFluidValue } from './lib/layout-fluid.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const TOKENS_STUDIO = path.join(ROOT, 'design-tokens/tokens-studio.json');
const TOKENS_DIR = path.join(ROOT, 'tokens');

// ─── Mode-collection registry ───────────────────────────────────────
//
// `key`: the data-mode-{key} attribute name on :root
// `groups`: which top-level token groups this collection writes
//   (these groups appear inside each `<collection>/<mode>` slice in
//    tokens-studio.json — e.g. spacing/default has `padding`, `gap`)
// `defaultMode`: the mode that's already in `figma-tokens.css`; we don't
//   re-emit it (it's the no-attr base)
// `nonDefaultModes`: the modes we DO emit overrides for
// `unitSuffix`: 'px' for spacing, '' for unitless tokens (border-radius), etc.
// `tokenPrefix`: how to format the CSS variable name. '<group>-<name>' yields
//   --padding-xl / --gap-md.

export const COLLECTIONS = {
  spacing: {
    groups: ['padding', 'gap'],
    defaultMode: 'default',
    nonDefaultModes: ['compact', 'comfortable', 'spacious'],
    // ADR-051 § 4: a site picks one of these modes per device rung
    // (`data-mode-spacing-mobile`); emitDeviceMap writes it under @media.
    deviceMap: { rung: 'tablet', attrSuffix: 'mobile' },
    unitSuffix: 'px',
    tokenName: (group, name) => `${PREFIX}${group}-${name}`,
    resolve: resolveSpaceRef,
    description:
      'Spacing density mode — modulates padding-* and gap-* tokens. ' +
      'Pairs with the layout primitives (Stack, Cluster, Grid) shipped ' +
      'in PR #482; each primitive\'s gap/padding props pick up the mode ' +
      'automatically once `[data-mode-spacing]` is set on :root.',
  },
  typography: {
    groups: ['display', 'heading'],
    defaultMode: 'default',
    nonDefaultModes: ['compact', 'comfortable', 'spacious', 'expressive'],
    deviceMap: { rung: 'tablet', attrSuffix: 'mobile' },
    unitSuffix: '',
    tokenName: (group, name) => `${PREFIX}${group}-${name}`,
    resolve: resolveFontSizeRef,
    description:
      'Typography heading-scale variant — selects one named heading scale. ' +
      'compact/comfortable/spacious are uniform density steps; expressive is a ' +
      'steeper modular curve (smaller small end, larger large end) for editorial / ' +
      'marketing surfaces. The variants are mutually exclusive — this axis owns ' +
      '--bds-heading-* alone (see ADR-013 amendment 2026-06-21, BDS #928). Emitted as ' +
      'var(--font-size-NNN) references (matching how figma-tokens.css emits the ' +
      'default scale), so each variant reuses the shared font-size primitives. ' +
      'display-* is mode-invariant in Figma today so only heading-* emits overrides.',
  },
  'border-radius': {
    // Flat slice: the border-radius/{mode} tokens (none/sm/md/lg) sit at the
    // slice root, not under group keys like spacing's padding/gap — so `flat`
    // treats the slice itself as one implicit group.
    flat: true,
    defaultMode: 'soft',
    nonDefaultModes: ['sharp', 'round', 'pill'],
    // Attribute reads `data-mode-radius`, not `data-mode-border-radius` (#340
    // sketch + #929) — the shorter axis name. Output file is modes-borderradius.css.
    attr: 'radius',
    fileName: 'borderradius',
    unitSuffix: 'px', // resolve returns the raw primitive value; suffix the unit (like spacing)
    // `none` is the square-corner constant (0) every mode must preserve — a
    // component that asks for --border-radius-none means "no rounding". Figma's
    // pill slice authors none=999 (it maps every step to pill), which both
    // contradicts the token's meaning and gives it two value types (naming-canon
    // Rule 2 / ADR-033 § 5). Hold it out of the mode ladder.
    skipTokens: ['none'],
    // Pill is a CONTROL shape, not a container shape (#3050). Figma's pill slice
    // maps lg/md/sm all to 999px, and Card / Modal / MediaTabs / frames read the
    // same three tokens as Button, so a root-level pill turned containers into
    // stadiums. Instead the root block takes its ramp from `containerMode`
    // (bounded), and the pill slice's values are re-bound only inside the control
    // selectors below. Same token names, narrower scope — no new token.
    // Add a selector here to make a control pill-round; TextArea is left out on
    // purpose (a multi-line field with a 999px radius reads as a lozenge).
    scopedModes: {
      pill: {
        containerMode: 'round',
        controlSelectors: ['.bds-button', '.bds-text-input-field', '.bds-select', '.bds-tag'],
      },
    },
    tokenName: (_group, name) => `${PREFIX}border-radius-${name}`,
    resolve: resolveRadiusRef,
    description:
      'Corner-radius mode — overrides the semantic --border-radius-{none,sm,md,lg} ' +
      'tokens. sharp / round tighten or loosen the ramp; pill maps every step to ' +
      'the full 999px round for controls only (containers keep the round ramp). Default (soft) is the ' +
      'figma-tokens.css base and emits no attribute. Emitted as raw primitive px ' +
      'values (like the spacing modes) rather than var() aliases — the pill/circle ' +
      'primitives are Semantic-tier by name, so a var() alias would be off-model.',
  },
  'border-width': {
    // Flat slice like border-radius: border-width/{mode} carries none/sm/md/lg/xl/huge
    // at the slice root.
    flat: true,
    defaultMode: 'default',
    nonDefaultModes: ['thin', 'thick'],
    // Attribute + file keep the pre-generator names (data-mode-borderwidth,
    // modes-borderwidth.css) so existing consumers keep working.
    attr: 'borderwidth',
    fileName: 'borderwidth',
    unitSuffix: '', // resolve returns a var() alias that already carries the unit
    tokenName: (_group, name) => `${PREFIX}border-width-${name}`,
    resolve: resolveBorderWidthRef,
    description:
      'Border-weight mode — overrides the semantic --border-width-{sm,md,lg,xl,huge} ' +
      'tokens. thin drops one weight, thick raises it. Default is the figma-tokens.css ' +
      'base and emits no attribute; `none` is 0 in every mode, so it never overrides. ' +
      'Emitted as var(--border-width-NNN) references, matching how figma-tokens.css ' +
      'emits the default ramp.',
  },
  layout: {
    // The layout TIER (ADR-042) — the one collection whose values legitimately
    // vary by DEVICE rather than by a runtime-switchable density/style MODE.
    // Every other entry in this registry emits a `[data-mode-*]` override
    // block a consumer flips at runtime; this one has no such attribute —
    // there is nothing to flip, because the three Figma modes (mobile/tablet/
    // desktop) are baked at BUILD time into one piecewise clamp() per token
    // that already threads all three endpoints (same reason breakpoint can't
    // be a runtime mode either — see size-breakpoints.mdx § Breakpoint is not a mode; var()
    // cannot parametrize anything here, so there is no selector to write).
    fluid: true,
    // modes / rungs / resolve: LAYOUT_TIER in ./lib/layout-fluid.mjs, shared with
    // compileClientTheme (brik-bds#2954).
    ...LAYOUT_TIER,
    outputFile: 'layout-fluid.css',
    description:
      'Layout tier — device-fluid --bds-page-inset / --bds-section-padding-block. ' +
      'Interpolates continuously between the mobile/tablet/desktop endpoints ' +
      'via one piecewise calc(clamp(…) + clamp(…)) per token (ADR-042), ' +
      'rather than a [data-mode-*] override block.',
  },
  'content-width': {
    // Page-band cap (brik-bds#959 AC3 / #894). STRING variables, not FLOATs:
    // `full-bleed` is the content-width-full rung (100%), which no px number can
    // carry. The Figma value `full` re-points to that rung by var() instead of
    // minting a second container token (ADR-041: one ladder for every cap).
    // Keyed on the Figma collection name (`content-width`, #3278); the attribute
    // and output file keep the shorter `width` axis name, like border-radius.
    groups: ['content-width'],
    defaultMode: 'contained',
    nonDefaultModes: ['wide', 'full-bleed'],
    attr: 'width',
    fileName: 'width',
    unitSuffix: '',
    tokenName: (group, name) => `${PREFIX}${group}-${name}`,
    resolve: (value) => (value === 'full' ? `var(${PREFIX}content-width-full)` : value),
    description:
      'Width — the page-band cap an expression mode picks per brand. Re-points ' +
      'the band rungs of the ADR-041 ladder (--bds-content-width-sm/-md/-lg/-xl) ' +
      'to the values the Figma `content-width` collection gives each mode. ' +
      '--bds-content-width-text-md keeps one value in every mode: a text measure ' +
      'does not widen with the page band. `contained` is the default (no ' +
      'attribute) and is emitted to :root by tokens/figma-tokens.css.',
  },
};

// ─── Helpers ────────────────────────────────────────────────────────

function loadTokensStudio() {
  return JSON.parse(fs.readFileSync(TOKENS_STUDIO, 'utf8'));
}

function resolveFontSizeRef(value) {
  // {font-size.NNN} → var(--font-size-NNN) reference. Emitting the reference
  // (not the resolved px) mirrors how figma-tokens.css emits the default type
  // scale and reuses the shared primitive, avoiding float-precision noise.
  const m = String(value).match(/^\{font-size\.(\w+)\}$/);
  if (!m) return value;
  return `var(${PREFIX}font-size-${m[1]})`;
}

function resolveRadiusRef(value, primitives) {
  // {border-radius.NNN} → the primitive's RAW value (px via unitSuffix), same as
  // resolveSpaceRef — NOT a var(--border-radius-NNN) alias. The named steps
  // `pill`/`circle` are Semantic-tier by name (isSemantic in lint-token-tiers.mjs),
  // so a var() alias to them is an off-model Semantic→Semantic reference; resolving
  // the scale straight from the Primitive value is the tier-legal form (ADR-025).
  const m = String(value).match(/^\{border-radius\.(\w+)\}$/);
  if (!m) return value;
  return primitives['border-radius']?.[m[1]]?.$value ?? value;
}

function resolveBorderWidthRef(value) {
  // {border-width.NNN} → var(--border-width-NNN), like resolveFontSizeRef. Every
  // border-width primitive is a numeric step, so the alias stays Semantic→Primitive.
  const m = String(value).match(/^\{border-width\.(\w+)\}$/);
  if (!m) return value;
  return `var(${PREFIX}border-width-${m[1]})`;
}

function readModeTokens(data, collectionKey, modeName) {
  const sliceKey = `${collectionKey}/${modeName}`;
  const slice = data[sliceKey];
  if (!slice) {
    throw new Error(`Missing slice in tokens-studio.json: ${sliceKey}`);
  }
  return slice;
}

// ─── Per-collection emit ────────────────────────────────────────────

function emitCollection(data, collectionKey) {
  const cfg = COLLECTIONS[collectionKey];
  const primitives = data['primitives/value'] ?? {};
  const defaultSlice = readModeTokens(data, collectionKey, cfg.defaultMode);
  // Attribute may differ from the collection key (border-radius → data-mode-radius).
  const attr = cfg.attr ?? collectionKey;

  const lines = [];
  lines.push('/**');
  lines.push(` * BDS ${collectionKey} Mode Overrides`);
  lines.push(' *');
  lines.push(' * Auto-generated by scripts/generate-modes-css.mjs from');
  lines.push(' * design-tokens/tokens-studio.json. Do not hand-edit — re-run');
  lines.push(' * the generator after any Figma mode update.');
  lines.push(' *');
  lines.push(` * ${cfg.description}`);
  lines.push(' *');
  lines.push(` * Selector contract: \`[data-mode-${attr}="${cfg.nonDefaultModes.join('|')}"]\``);
  lines.push(' * on :root (html). Default mode requires no attribute (uses figma-tokens.css base).');
  if (cfg.deviceMap) {
    lines.push(` * Device map: \`[data-mode-${attr}-${cfg.deviceMap.attrSuffix}="${[cfg.defaultMode, ...cfg.nonDefaultModes].join('|')}"]\``);
    lines.push(` * applies that mode below the \`${cfg.deviceMap.rung}\` rung of breakpoint/default (ADR-051 § 4).`);
  }
  for (const [mode, aliases] of Object.entries(cfg.selectorAliases ?? {})) {
    lines.push(` * Deprecated alias: ${aliases.map((a) => `"${a}"`).join(', ')} → "${mode}" (one release).`);
  }
  lines.push(' *');
  lines.push(' * Companion to figma-tokens-dark.css and modes-borderwidth.css per the cascade');
  lines.push(' * documented in docs-site/content/docs/getting-started/cascade.mdx.');
  lines.push(' */');
  lines.push('');

  // A `flat` collection (border-radius) keeps its tokens at the slice root
  // rather than under group keys — model it as a single unnamed group so the
  // one emit loop covers both shapes. `groupOf(slice, name)` reads the right
  // level, and the group comment is suppressed when the group is unnamed.
  const groupNames = cfg.flat ? [null] : cfg.groups;
  const groupOf = (slice, groupName) => (groupName === null ? slice : (slice[groupName] ?? {}));

  // Emit one selector block per non-default mode
  for (const modeName of cfg.nonDefaultModes) {
    const scoped = cfg.scopedModes?.[modeName];
    const controlSlice = readModeTokens(data, collectionKey, modeName);
    // A scoped mode's root block carries the container ramp; its own slice
    // is emitted afterwards, scoped to the control selectors.
    const slice = scoped ? readModeTokens(data, collectionKey, scoped.containerMode) : controlSlice;

    // Buffer the override lines so empty groups/modes emit nothing — e.g.
    // typography's display-* group is mode-invariant in Figma today, so it
    // produces no overrides and shouldn't leave a dangling group comment.
    const body = [];
    for (const groupName of groupNames) {
      const entries = Object.entries(groupOf(slice, groupName)).sort(([a], [b]) => a.localeCompare(b));
      if (entries.length === 0) continue;

      const groupLines = [];
      for (const [tokenName, def] of entries) {
        if (cfg.skipTokens?.includes(tokenName)) continue; // mode-invariant constant (e.g. radius `none`)
        const resolved = cfg.resolve(def.$value, primitives);
        // Skip emitting overrides equal to the default value — leaner CSS
        const defaultDef = groupOf(defaultSlice, groupName)[tokenName];
        const defaultResolved = defaultDef ? cfg.resolve(defaultDef.$value, primitives) : null;
        if (resolved === defaultResolved) continue;
        groupLines.push(`  ${cfg.tokenName(groupName, tokenName)}: ${resolved}${cfg.unitSuffix};`);
      }

      if (groupLines.length === 0) continue;
      if (groupName !== null) body.push(`  /* ${groupName} */`);
      body.push(...groupLines);
    }

    if (body.length === 0) continue; // mode identical to default — nothing to emit

    lines.push(`/* ─── ${modeName.charAt(0).toUpperCase() + modeName.slice(1)} ────────────────────────────────────────── */`);
    const selectors = [modeName, ...(cfg.selectorAliases?.[modeName] ?? [])]
      .map((m) => `[data-mode-${attr}="${m}"]`);
    lines.push(`${selectors.join(',\n')} {`);
    lines.push(...body);
    lines.push('}');
    lines.push('');

    if (scoped) {
      const controlBody = [];
      for (const [tokenName, def] of Object.entries(controlSlice).sort(([a], [b]) => a.localeCompare(b))) {
        if (cfg.skipTokens?.includes(tokenName)) continue;
        controlBody.push(`  ${cfg.tokenName(null, tokenName)}: ${cfg.resolve(def.$value, primitives)}${cfg.unitSuffix};`);
      }
      lines.push(`/* ${modeName} controls — fully round; containers above keep the ${scoped.containerMode} ramp */`);
      lines.push(scoped.controlSelectors.map((c) => `[data-mode-${attr}="${modeName}"] ${c}`).join(',\n') + ' {');
      lines.push(...controlBody);
      lines.push('}');
      lines.push('');
    }
  }

  if (cfg.deviceMap) lines.push(...emitDeviceMap(data, collectionKey, { attr, groupNames, groupOf, primitives }));

  return lines.join('\n');
}

// ─── Device-to-mode map (ADR-051 § 4) ───────────────────────────────
//
// A site picks an existing mode per device rung. The media condition cannot read
// a custom property, so the rung px is read from `breakpoint/default` here at
// build time (same source and reason as the layout tier, ADR-042 D3).
//
// Unlike the root blocks above, each block carries the mode's FULL value set,
// not a diff against the default: the root may already sit in another mode, and
// a token equal to the default in this mode must still win back over it. Tokens
// that hold one value in every mode (typography's display-*) are left out.

function emitDeviceMap(data, collectionKey, { attr, groupNames, groupOf, primitives }) {
  const cfg = COLLECTIONS[collectionKey];
  const { rung, attrSuffix } = cfg.deviceMap;
  const rungToken = readModeTokens(data, 'breakpoint', 'default')[rung];
  if (!rungToken || typeof rungToken.$value !== 'number') {
    throw new Error(`Missing/invalid breakpoint/default rung "${rung}" needed by the ${collectionKey} device map`);
  }

  const modes = [cfg.defaultMode, ...cfg.nonDefaultModes];
  const slices = Object.fromEntries(modes.map((m) => [m, readModeTokens(data, collectionKey, m)]));
  const valueOf = (mode, groupName, tokenName) => {
    const def = groupOf(slices[mode], groupName)[tokenName];
    return def ? cfg.resolve(def.$value, primitives) : null;
  };

  const blocks = [];
  for (const mode of modes) {
    const body = [];
    for (const groupName of groupNames) {
      const names = Object.keys(groupOf(slices[mode], groupName)).sort((a, b) => a.localeCompare(b));
      const groupLines = [];
      for (const tokenName of names) {
        if (cfg.skipTokens?.includes(tokenName)) continue;
        const value = valueOf(mode, groupName, tokenName);
        if (modes.every((m) => valueOf(m, groupName, tokenName) === value)) continue;
        groupLines.push(`    ${cfg.tokenName(groupName, tokenName)}: ${value}${cfg.unitSuffix};`);
      }
      if (groupLines.length === 0) continue;
      if (groupName !== null) body.push(`    /* ${groupName} */`);
      body.push(...groupLines);
    }
    if (body.length === 0) continue;
    blocks.push(`  [data-mode-${attr}-${attrSuffix}="${mode}"] {`, ...body, '  }', '');
  }
  if (blocks.length === 0) return [];

  return [
    `/* ─── Device map — below the ${rung} rung (${rungToken.$value}px, breakpoint/default) ─── */`,
    `@media (width < ${rungToken.$value}px) {`,
    ...blocks.slice(0, -1),
    '}',
    '',
  ];
}

// ─── Fluid emit (layout tier, ADR-042) ──────────────────────────────
//
// The layout tier has no default/override shape — it has three device
// endpoints that all feed ONE calc() expression per token, so it gets its own
// branch rather than a mode-by-mode selector loop like emitCollection.

function emitFluid(data, collectionKey) {
  const cfg = COLLECTIONS[collectionKey];
  const { w0, w1, w2, entries } = layoutFluidEntries(data, { collectionKey, ...cfg });

  const lines = [];
  lines.push('/**');
  lines.push(` * BDS ${collectionKey} tier — device-fluid clamp() (ADR-042)`);
  lines.push(' *');
  lines.push(' * Auto-generated by scripts/generate-modes-css.mjs from');
  lines.push(' * design-tokens/tokens-studio.json. Do not hand-edit — re-run');
  lines.push(' * `npm run build:modes` after any Figma mode update.');
  lines.push(' *');
  for (const w of cfg.description.match(/.{1,76}(\s|$)/g) ?? [cfg.description]) {
    lines.push(` * ${w.trim()}`);
  }
  lines.push(' *');
  lines.push(' * Source: `layout/mobile` + `layout/tablet` + `layout/desktop`');
  lines.push(' * (design-tokens/tokens-studio.json). Rung px read from');
  lines.push(` * \`breakpoint/default\` — mobile→\`${cfg.rungs.mobile}\` (${w0}),`);
  lines.push(` * tablet→\`${cfg.rungs.tablet}\` (${w1}), desktop→\`${cfg.rungs.desktop}\` (${w2}).`);
  lines.push(' *');
  lines.push(' * No `@media`: a media/container query CONDITION cannot read a custom');
  lines.push(' * property (`var()` only resolves in declaration values), so a');
  lines.push(' * [data-mode-*]-style attribute block would be inert here — the whole');
  lines.push(' * point is one clamp() that already threads all three device rungs.');
  lines.push(' *');
  lines.push(' * `vw`, never `cqi`: this tier is page-level and full-bleed; a `cqi`');
  lines.push(' * read against a narrow container would shrink the margin it is meant');
  lines.push(' * to hold steady.');
  lines.push(' *');
  lines.push(' * Bounds/intercepts in `rem` (so WCAG 1.4.4 200%-zoom raises the floor');
  lines.push(' * with the root font size), slope in `vw` (device width drives it, not');
  lines.push(' * font size). Flat above the desktop rung — segment 2 clamps at v2 − v1.');
  lines.push(' */');
  lines.push('');
  lines.push(':root {');

  for (const { name, value, v0, v1, v2 } of entries) {
    lines.push(`  ${PREFIX}${name}: ${value}; /* ${v0} → ${v1} → ${v2}px at ${w0} / ${w1} / ${w2} */`);
  }

  lines.push('}');
  lines.push('');

  return lines.join('\n');
}

// ─── Main ───────────────────────────────────────────────────────────

function generate(collectionKey) {
  const cfg = COLLECTIONS[collectionKey];
  if (!cfg) {
    throw new Error(`Unknown collection: ${collectionKey}. Known: ${Object.keys(COLLECTIONS).join(', ')}`);
  }
  const data = loadTokensStudio();

  // One generic emitter drives single-value collections; per-collection
  // behaviour (which groups, how a token ref resolves, unit suffix) lives in
  // the COLLECTIONS registry above. The fluid layout tier routes to its own
  // emitter because it has no default/override shape at all — three endpoints
  // feed one calc(). (Elevation has no mode axis since #3058: tokens/figma-tokens.css
  // emits the composed --bds-shadow-* directly.)
  const css = cfg.fluid
    ? emitFluid(data, collectionKey)
    : emitCollection(data, collectionKey);

  // Output file may differ from the collection key (border-radius →
  // modes-borderradius.css; layout → layout-fluid.css, no `modes-` prefix
  // since it carries no [data-mode-*] block for that prefix to describe).
  const outFile = cfg.fluid
    ? path.join(TOKENS_DIR, cfg.outputFile)
    : path.join(TOKENS_DIR, `modes-${cfg.fileName ?? collectionKey}.css`);
  fs.writeFileSync(outFile, css);

  // Summary
  const overrideCount = (css.match(/^\s+--/gm) ?? []).length;
  if (cfg.fluid) {
    console.log(`  ✓ tokens/${cfg.outputFile} (${overrideCount} device-fluid declaration(s))`);
  } else {
    const fileName = cfg.fileName ?? collectionKey;
    console.log(`  ✓ tokens/modes-${fileName}.css (${overrideCount} overrides across ${cfg.nonDefaultModes.length} modes)`);
  }
}

function main() {
  const args = process.argv.slice(2);
  const collIdx = args.indexOf('--collection');
  const targets = collIdx !== -1 && args[collIdx + 1]
    ? [args[collIdx + 1]]
    : Object.keys(COLLECTIONS);

  console.log(`Generating mode CSS for: ${targets.join(', ')}`);
  for (const c of targets) generate(c);
  console.log('Done.');
}

// Only run when invoked directly (node scripts/generate-modes-css.mjs), NOT when
// imported — the mode-emission coverage guard imports COLLECTIONS to know which
// collections are wired without regenerating any files.
const isCliEntry = path.resolve(fileURLToPath(import.meta.url)) === path.resolve(process.argv[1] ?? '');
if (isCliEntry) main();
