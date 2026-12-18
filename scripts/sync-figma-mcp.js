#!/usr/bin/env node
/**
 * Sync Figma variables into a per-Library token file.
 *
 * Reads a variables dump and patches the appropriate Library JSON so the next
 * merge + Style Dictionary build emits the new values. Two producers emit that
 * dump, and this script does not care which one ran:
 *
 *   • `bun scripts/pull-variables.js <channel-id>` — the dev plugin + WebSocket
 *     relay. Needs Figma Desktop and a listener on localhost:3055, so it cannot
 *     run on a headless host.
 *   • `node scripts/pull-variables-headless.mjs` — the Figma MCP `use_figma`
 *     tool, by fileKey, with no Desktop app and no local port.
 *
 * An earlier version of this header called the relay "the only reliable path on
 * a Pro plan". That is true for batch WRITES, and false for reads: `use_figma`
 * reaches the same Plugin API surface headlessly (brik-bds#2337, and the same
 * over-scoped claim corrected in brikdesigns/brik-llm#3247). What IS Pro-gated
 * is the REST Variables API — GET /v1/files/:key/variables/local requires a Full
 * seat in an Enterprise org (developers.figma.com/docs/rest-api/variables).
 *
 * Target file is controlled by --library:
 *   --library=foundations          → design-tokens/foundations.json
 *   --library=brand-kit            → design-tokens/brand-kits/brik.json
 *   --library=brand-kits/<slug>    → design-tokens/brand-kits/<slug>.json
 *   (omitted)                      → design-tokens/tokens-studio.json (legacy)
 *
 * After patching a Library file, the merge step runs automatically to
 * regenerate design-tokens/tokens-studio.json (unless --no-merge is passed).
 *
 * Two input shapes are accepted:
 *
 *   1. pull-variables.js output (current pipeline)
 *      { totalCollections, totalVariables,
 *        collections: [{ name, modes: [{ name, modeId }] }],
 *        variables: [{
 *          id, name, resolvedType, collection, description, scopes,
 *          valuesByMode: { <modeName>: <directValue> | { alias: "VariableID:..." } }
 *        }] }
 *
 *   2. Legacy flat MCP-style map (kept for back-compat — one-shot dumps):
 *      { "color/system/green-light": "#bef4d4", ... }
 *
 * For shape 1 (the supported pipeline):
 *   - Each variable is routed into the `{collection}/{modeName}` top-level
 *     set in the Library file (e.g. `color/light`, `border-radius/soft`).
 *   - Alias values are resolved via an id→name map built from the dump and
 *     written as Tokens Studio reference syntax: `{a.b.c}`.
 *   - Every mode in `valuesByMode` is written; we never collapse to modes[0].
 *   - Existing `$description` is preserved when the dump's description is
 *     empty (the dump returns `""` for any variable without a Figma
 *     description, so we never wipe an existing one).
 *   - DELETIONS PROPAGATE (brik-bds#754): the pull dump is the COMPLETE set
 *     of variables for every `{collection}/{modeName}` it covers, so any leaf
 *     in a touched set that the dump did NOT produce was deleted in Figma and
 *     is pruned from the Library file (empty parent groups are removed too).
 *     This is what stops retired tokens — like the #712 `--theme-{brik,blue}-*`
 *     orphans — from surviving every subsequent pull. Pruning runs ONLY for
 *     the pull-shape dump (shape 1); the legacy flat-map (shape 2) is partial
 *     by nature and never triggers deletion. `--dry-run` prints the delete set
 *     before anything is written so reviewers can sanity-check it.
 *   - DELETIONS ARE GUARDED (brik-bds#1797): a leaf whose CSS custom-property
 *     name is still referenced under `components/**` or `tokens/*.ts` aborts
 *     the run instead of being pruned. Override per-token with
 *     `--allow-prune=<name>` once the consumers are migrated.
 *
 * Usage:
 *   node scripts/sync-figma-mcp.js <pull-output.json> [--library=<lib>] [--dry-run] [--build] [--no-merge]
 *
 * Flags:
 *   --library=foundations       Target design-tokens/foundations.json
 *   --library=brand-kit         Target design-tokens/brand-kits/brik.json
 *   --library=brand-kits/<slug> Target design-tokens/brand-kits/<slug>.json
 *   --target=<path>             Write to an explicit file instead of a --library
 *                               (advanced / tests). Skips the auto-merge step.
 *                               Takes precedence over --library.
 *   --dry-run                   Show what would change (incl. deletions) without
 *                               writing
 *   --build                     Run `npm run build:all-tokens` after patching
 *   --no-merge                  Skip the auto-merge step (only useful when
 *                               patching multiple libraries in sequence — the
 *                               caller runs merge-tokens-studio.js itself)
 *   --no-prune                  Disable deletion-propagation. Use for an
 *                               intentionally partial dump (e.g. emitting only
 *                               the service-line subset of a collection) so the
 *                               omitted siblings are NOT deleted.
 *   --allow-prune=<a>[,<b>…]    Permit pruning tokens the reference guard would
 *                               otherwise refuse. Names are CSS custom-property
 *                               names with or without the leading `--`.
 *   --source-root=<dir>         Directory the reference guard scans for token
 *                               usage. Defaults to the repo root (tests point
 *                               it at a fixture).
 *
 * Zero dependencies — Node.js stdlib only.
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { BRAND_AXES } = require('./lib/tokens-studio-compose.cjs');

// ─── Parse CLI args ──────────────────────────────────────────────

const args = process.argv.slice(2);
// ADR-043 System ID — every emitted CSS name leads with it.
const SYSTEM_ID = require('../tokens/naming-grammar.json').ids.componentId;
const dryRun = args.includes('--dry-run');
const runBuild = args.includes('--build');
const noMerge = args.includes('--no-merge');
const noPrune = args.includes('--no-prune');
const libraryArg = args.find((a) => a.startsWith('--library='));
const targetArg = args.find((a) => a.startsWith('--target='));
const sourceRootArg = args.find((a) => a.startsWith('--source-root='));
const inputFile = args.find((a) => !a.startsWith('--'));

// Tokens the operator has explicitly cleared for deletion despite still being
// referenced in source. Accepts `--bds-font-weight-heading`, `font-weight-heading`
// or the pre-ADR-043 `--font-weight-heading`.
const allowPrune = new Set(
  args
    .filter((a) => a.startsWith('--allow-prune='))
    .flatMap((a) => a.replace(/^--allow-prune=/, '').split(','))
    .map((n) => n.trim().replace(/^--/, '').replace(new RegExp(`^${SYSTEM_ID}-`), ''))
    .filter(Boolean)
);

// Resolve target Library file from --library flag.
function resolveLibraryFile(librarySpec) {
  if (!librarySpec) return null;
  const spec = librarySpec.replace(/^--library=/, '');
  if (spec === 'foundations') {
    return path.join(__dirname, '../design-tokens/foundations.json');
  }
  if (spec === 'brand-kit') {
    return path.join(__dirname, '../design-tokens/brand-kits/brik.json');
  }
  if (spec.startsWith('brand-kits/')) {
    return path.join(__dirname, `../design-tokens/${spec}.json`);
  }
  console.error(`ERROR: Unknown --library value "${spec}".`);
  console.error('  Valid values: foundations | brand-kit | brand-kits/<slug>');
  process.exit(1);
}

const TOKENS_FILE = targetArg
  ? path.resolve(targetArg.replace(/^--target=/, ''))
  : (resolveLibraryFile(libraryArg)
     ?? path.join(__dirname, '../design-tokens/tokens-studio.json'));

// A Brand Kit file may carry `{axis}/value` sets for the axes in BRAND_AXES
// (ADR-051 § 6). They are values laid over a Foundations mode, so they are
// checked against Foundations' names and primitives before they are written.
const isBrandKitTarget = /^--library=(brand-kit|brand-kits\/)/.test(libraryArg ?? '');

function isBrandAxisSet(setKey) {
  const [col, mode] = setKey.split('/');
  return BRAND_AXES.has(col) && mode === 'value';
}

if (!inputFile) {
  console.error('Usage: node scripts/sync-figma-mcp.js <pull-output.json> [--library=<lib>] [--dry-run] [--build]');
  console.error('  <pull-output.json>  JSON from `bun scripts/pull-variables.js` (relay)');
  console.error('                      or `node scripts/pull-variables-headless.mjs` (use_figma)');
  process.exit(1);
}

// ─── Read inputs ─────────────────────────────────────────────────

const rawData = JSON.parse(fs.readFileSync(inputFile, 'utf8'));
const tokensStudio = JSON.parse(fs.readFileSync(TOKENS_FILE, 'utf8'));

// ─── Normalize: handle the current plugin output shape ─────────────
// The Claude-Talk-to-Figma plugin's `get_variables` returns variables nested
// per-collection (`collections[].variables[]`) and uses modeId-keyed values.
// Older versions of this script expected a flat top-level `variables[]` with
// each variable carrying its `collection` name and modeName-keyed values.
// Normalize the nested shape to the flat shape so the downstream patch
// routine doesn't have to know which version produced the dump.
if (
  !Array.isArray(rawData.variables) &&
  Array.isArray(rawData.collections) &&
  rawData.collections.some((c) => Array.isArray(c.variables))
) {
  const flatVariables = [];
  for (const col of rawData.collections) {
    if (!Array.isArray(col.variables)) continue;
    // Build a modeId → modeName lookup once per collection so we can rekey
    // each variable's valuesByMode to the human-readable mode name (which is
    // what tokens-studio.json sets are keyed by, e.g. `color/light`).
    const modeIdToName = new Map((col.modes || []).map((m) => [m.modeId, m.name]));
    for (const v of col.variables) {
      const valuesByModeName = {};
      for (const [modeId, modeValue] of Object.entries(v.valuesByMode || {})) {
        const modeName = modeIdToName.get(modeId) || modeId;
        valuesByModeName[modeName] = modeValue;
      }
      flatVariables.push({
        id: v.id,
        name: v.name,
        resolvedType: v.resolvedType,
        collection: col.name,
        valuesByMode: valuesByModeName,
        description: v.description || '',
        scopes: v.scopes || [],
      });
    }
  }
  rawData.variables = flatVariables;
  rawData.totalCollections = rawData.collections.length;
  rawData.totalVariables = flatVariables.length;
}

// ─── Normalize variable names (strip Figma annotations) ────────────
// Figma uses suffix annotations like ` [base]` to mark canonical-step
// variables in a scale (e.g. `color/poppy/light [base]` is the base of
// the poppy scale; siblings are `lighter`, `lightest`, `dark`, `darker`,
// `darkest`). The bracket-annotation is design-system metadata, not part
// of the token's identity — and the characters break CSS-variable
// generation. Strip them here so downstream tooling (tokens-studio.json,
// Style Dictionary, dist/tokens.css) all use the clean name.
//
// The annotation stays in Figma as the source-of-truth marker.
function sanitizeFigmaName(name) {
  if (typeof name !== 'string') return name;
  // Strip ` [anything]` suffix at end of path segments.
  return name.replace(/ \[[^\]]+\]/g, '');
}

if (Array.isArray(rawData.variables)) {
  for (const v of rawData.variables) {
    v.name = sanitizeFigmaName(v.name);
  }
}

// ─── Deny-list: drop Figma variables we do not want in the codebase ──
// BDS migrated icon rendering to Iconify (SVG-based). Font Awesome glyph
// fonts are no longer supported. The Brand Kit Figma still defines
// font-family/icon-* and typography/icon-* variables for legacy reasons;
// filtering them here keeps the codebase free of FA references without
// requiring a Figma cleanup pass.
//
// Add entries (exact names, post-sanitize) to drop additional tokens.
const FIGMA_NAME_DENYLIST = new Set([
  'font-family/icon',
  'font-family/logo',
  'font-family/icon-brands',
  'typography/icon',
  'typography/logo',
]);

// Collection-level deny: the whole `icon` collection (modes solid/outline; vars
// `logo`/`icon`) holds Font Awesome family names — the same abandoned FA
// references FIGMA_NAME_DENYLIST drops at the variable level. Its vars are named
// `logo`/`icon` (not `font-family/*`), so the name deny-list misses them and the
// sets surface as unknown. Drop by collection to keep the codebase FA-free
// without creating icon/solid + icon/outline sets in tokens-studio.json.
const FIGMA_COLLECTION_DENYLIST = new Set([
  'icon',
]);

if (Array.isArray(rawData.variables)) {
  const beforeCount = rawData.variables.length;
  rawData.variables = rawData.variables.filter(
    (v) => !FIGMA_NAME_DENYLIST.has(v.name) && !FIGMA_COLLECTION_DENYLIST.has(v.collection),
  );
  rawData.totalVariables = rawData.variables.length;
  const dropped = beforeCount - rawData.variables.length;
  if (dropped > 0) {
    console.log(`Deny-list filtered ${dropped} variable(s): ${[...FIGMA_NAME_DENYLIST].join(', ')}; collections: ${[...FIGMA_COLLECTION_DENYLIST].join(', ')}`);
  }
}

// ─── Helpers ─────────────────────────────────────────────────────

function inferTypeFromResolved(resolvedType, varName) {
  // resolvedType is set by pull-variables.js (FLOAT / COLOR / STRING / BOOLEAN).
  switch (resolvedType) {
    case 'COLOR':   return 'color';
    case 'FLOAT':   return 'number';
    case 'BOOLEAN': return 'boolean';
    case 'STRING':
      return varName.startsWith('font-family/') ? 'fontFamily' : 'string';
    default:
      return 'string';
  }
}

// Legacy path-prefix inference — only used by the back-compat flat-map shape
// (no resolvedType available there).
function inferTypeFromPath(varPath) {
  const first = varPath.split('/')[0];
  const numeric = new Set([
    'font-size', 'font-weight', 'font-line-height',
    'space', 'size', 'border-radius', 'border-width', 'gap', 'padding',
    'shadow-blur', 'shadow-offset', 'shadow-spread',
    'duration', 'delay',
  ]);
  if (first === 'color') return 'color';
  if (first === 'font-family') return 'fontFamily';
  if (numeric.has(first)) return 'number';
  return 'color';
}

// Walk or create nested object path.
function getOrCreate(obj, pathParts) {
  let current = obj;
  for (const part of pathParts) {
    if (!current[part]) current[part] = {};
    current = current[part];
  }
  return current;
}

// Convert a Figma variable name ("color/grayscale/white") into a Tokens
// Studio reference value ("{color.grayscale.white}").
function toTokenRef(varName) {
  return `{${varName.replace(/\//g, '.')}}`;
}

// Collect every leaf path ("a/b/c") under a token-set node. A leaf is a node
// carrying `$value`; `$`-prefixed keys ($value/$type/$extensions/…) are token
// fields, not nested groups, so we never recurse into them.
function collectLeafPaths(node, prefix, out) {
  for (const [key, value] of Object.entries(node)) {
    if (key.startsWith('$')) continue;
    if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
    const childPath = prefix ? `${prefix}/${key}` : key;
    if (value.$value !== undefined) {
      out.push(childPath);
    }
    // Always descend. A leaf that Figma re-shaped into a group — `color/system/red`
    // becoming `color/system/red/{200,500,800}` — holds BOTH its old `$value` and
    // the new children after `applyToSet` (getOrCreate walks into the leaf). A
    // pure leaf has only `$`-keys, so descending into it yields nothing.
    collectLeafPaths(value, childPath, out);
  }
}

// Delete the leaf at `varName` within `set`, then remove any parent group that
// became empty as a result (bottom-up). A leaf that also carries child groups
// (re-shaped into a group by this same sync) keeps its children: only the
// `$`-keys that made it a leaf are stripped.
function deleteLeaf(set, varName) {
  const parts = varName.split('/');
  const chain = []; // [parentObj, key] from root down to the leaf's parent
  let current = set;
  for (let i = 0; i < parts.length - 1; i++) {
    if (!current[parts[i]] || typeof current[parts[i]] !== 'object') return;
    chain.push([current, parts[i]]);
    current = current[parts[i]];
  }
  const leafKey = parts[parts.length - 1];
  const leaf = current[leafKey];
  const hasChildren = leaf && typeof leaf === 'object'
    && Object.keys(leaf).some((k) => !k.startsWith('$'));
  if (hasChildren) {
    for (const k of Object.keys(leaf)) if (k.startsWith('$')) delete leaf[k];
    return; // the node is now a group holding live leaves — nothing to collapse
  }
  delete current[leafKey];
  for (let i = chain.length - 1; i >= 0; i--) {
    const [parent, key] = chain[i];
    if (parent[key] && typeof parent[key] === 'object' && Object.keys(parent[key]).length === 0) {
      delete parent[key];
    } else {
      break;
    }
  }
}

// ─── Reference guard (brik-bds#1797) ─────────────────────────────
// A leaf path maps 1:1 onto its CSS custom-property name by swapping `/` for
// `-`: `font-weight/heading` → `--font-weight-heading`, `color/social/youtube`
// → `--color-social-youtube`. Verified against tokens/figma-tokens.css.
// ADR-043: every emitted CSS name leads with the System ID, so the guard must
// search source for `--bds-…` — the Figma path itself stays un-prefixed.
function leafPathToVarName(leafPath) {
  return `--${SYSTEM_ID}-${leafPath.replace(/\//g, '-')}`;
}

// Directories the guard walks, relative to the source root, each with the
// extensions that count as a CONSUMER of a token. `tokens/` is deliberately
// TS-only: its `.css` files are generated output where every token declares
// itself, so scanning them would mark all 400-odd tokens as referenced and
// disable deletion-propagation (#754) wholesale.
const REFERENCE_SCAN_DIRS = [
  { dir: 'components', exts: new Set(['.css', '.ts', '.tsx']) },
  { dir: 'tokens', exts: new Set(['.ts', '.tsx']) },
];
const REFERENCE_SKIP_DIRS = new Set(['node_modules', 'dist', 'build', '.git']);

function walkSourceFiles(dir, exts, out) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return; // directory absent — nothing to scan
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (REFERENCE_SKIP_DIRS.has(entry.name)) continue;
      walkSourceFiles(full, exts, out);
    } else if (exts.has(path.extname(entry.name))) {
      out.push(full);
    }
  }
}

// Map every `--token-name` occurring in source → the files that reference it.
// Built once, lazily, and only when there is something to prune.
function buildReferenceIndex(sourceRoot) {
  const files = [];
  for (const { dir, exts } of REFERENCE_SCAN_DIRS) {
    walkSourceFiles(path.join(sourceRoot, dir), exts, files);
  }
  const index = new Map(); // varName → Set<relative path>
  for (const file of files) {
    let text;
    try {
      text = fs.readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    for (const match of text.matchAll(/--[a-z0-9]+(?:-[a-z0-9]+)*/gi)) {
      const name = match[0];
      if (!index.has(name)) index.set(name, new Set());
      index.get(name).add(path.relative(sourceRoot, file));
    }
  }
  return index;
}

// Convert Figma's normalized RGBA (0-1 floats) into a CSS hex string.
// Alpha is included only when < 1 (8-char hex); fully opaque colors stay 6-char.
function rgbaToHex({ r, g, b, a }) {
  const to255 = (x) => Math.round(Math.max(0, Math.min(1, x)) * 255);
  const hex = [to255(r), to255(g), to255(b)]
    .map((n) => n.toString(16).padStart(2, '0'))
    .join('');
  if (typeof a === 'number' && a < 1) {
    return '#' + hex + to255(a).toString(16).padStart(2, '0');
  }
  return '#' + hex;
}

// Resolve a single mode value into its tokens-studio.json $value.
//   - Direct primitive (string | number) → as-is.
//   - RGBA color object { r, g, b, a } → hex string (#rrggbb or #rrggbbaa).
//   - Alias object → "{a.b.c}". Two shapes accepted, in this order:
//       (a) Current plugin: { type: 'VARIABLE_ALIAS', id: 'VariableID:...' }
//       (b) Legacy:         { alias: 'VariableID:...' }
//   - Anything else → null (caller decides to skip).
function resolveValue(modeValue, idToName) {
  if (typeof modeValue === 'string' || typeof modeValue === 'number') {
    return modeValue;
  }
  if (modeValue && typeof modeValue === 'object') {
    // Alias — current plugin shape ({ type, id }) takes precedence
    if (modeValue.type === 'VARIABLE_ALIAS' && typeof modeValue.id === 'string') {
      const targetName = idToName.get(modeValue.id);
      if (!targetName) return null; // dangling alias
      return toTokenRef(targetName);
    }
    // Alias — legacy shape ({ alias: 'VariableID:...' })
    if (typeof modeValue.alias === 'string') {
      const targetName = idToName.get(modeValue.alias);
      if (!targetName) return null;
      return toTokenRef(targetName);
    }
    // RGBA color from Figma Variables API
    if (
      typeof modeValue.r === 'number' &&
      typeof modeValue.g === 'number' &&
      typeof modeValue.b === 'number'
    ) {
      return rgbaToHex(modeValue);
    }
  }
  return null;
}

// ─── Patch routine ───────────────────────────────────────────────

const changes = {
  perSet: new Map(),         // setKey → { updated: [], added: [], skipped: [], removed: [] }
  unknownSets: new Set(),    // setKeys missing from tokens-studio.json
  brandAxis: [],             // { setKey, varName, $value } — Brand Kit {axis}/value entries to lint
  danglingAliases: [],       // { varName, mode, aliasId }
  groupCollisions: [],       // { setKey, varPath } — leaf path conflicts with a group
  seenPaths: new Map(),      // setKey → Set<varName> the dump produced (prune protection)
  totalUpdated: 0,
  totalAdded: 0,
  totalSkipped: 0,
  totalRemoved: 0,
};

function bucket(setKey) {
  if (!changes.perSet.has(setKey)) {
    changes.perSet.set(setKey, { updated: [], added: [], skipped: [], removed: [] });
  }
  return changes.perSet.get(setKey);
}

// Record that the dump produced `varName` for `setKey`, so the prune pass
// leaves it in place. Called for every (setKey, varName) the dump references —
// including unresolvable/dangling ones, which still exist in Figma and must
// not be deleted just because we couldn't resolve their value this pull.
function markSeen(setKey, varName) {
  if (!changes.seenPaths.has(setKey)) changes.seenPaths.set(setKey, new Set());
  changes.seenPaths.get(setKey).add(varName);
}

function applyToSet(setKey, varName, $value, $type, $description, $extensions) {
  const brandAxisSet = isBrandKitTarget && isBrandAxisSet(setKey);
  if (brandAxisSet) {
    changes.brandAxis.push({ setKey, varName, $value });
    // A Brand Kit axis set is created on first sight, and ordered after the
    // sets already there so Foundations' mode sets still come first.
    if (!tokensStudio[setKey]) {
      tokensStudio[setKey] = {};
      const order = tokensStudio.$metadata?.tokenSetOrder;
      if (Array.isArray(order) && !order.includes(setKey)) order.push(setKey);
    }
  }
  const set = tokensStudio[setKey];
  if (!set) {
    changes.unknownSets.add(setKey);
    return;
  }

  const parts = varName.split('/');
  const parentPath = parts.slice(0, -1);
  const leafKey = parts[parts.length - 1];
  const parent = getOrCreate(set, parentPath);

  const existing = parent[leafKey];

  if (existing && existing.$value !== undefined) {
    // Existing leaf — diff and update only what changed.
    //
    // tokens-studio.json uses richer DTCG types (`dimension`, `fontWeight`,
    // `lineHeight`, etc.) than what we can derive from Figma's coarse
    // `resolvedType` (FLOAT / COLOR / STRING / BOOLEAN). Preserving the
    // curated `$type` + `$extensions` is the safe default — only fill
    // them in when missing. Same for `$description`: Figma returns "" for
    // any variable without a description, so we never wipe an existing one.
    const oldValue = existing.$value;
    const fields = {};
    if (existing.$value !== $value) fields.$value = $value;
    if (existing.$type === undefined && $type) fields.$type = $type;
    if (existing.$extensions === undefined && $extensions) fields.$extensions = $extensions;
    if (existing.$description === undefined && $description) {
      fields.$description = $description;
    }

    if (Object.keys(fields).length === 0) {
      // No-op — counted neither updated nor skipped.
      return;
    }

    Object.assign(parent[leafKey], fields);
    bucket(setKey).updated.push({
      path: varName,
      old: oldValue,
      new: $value,
      changedFields: Object.keys(fields),
    });
    changes.totalUpdated += 1;
    return;
  }

  if (existing && typeof existing === 'object' && existing.$value === undefined) {
    // Leaf path collides with an existing group node — skip with a warning.
    changes.groupCollisions.push({ setKey, varPath: varName });
    bucket(setKey).skipped.push({ path: varName, reason: 'group-collision' });
    changes.totalSkipped += 1;
    return;
  }

  // New leaf.
  parent[leafKey] = {
    $extensions: $extensions || { 'com.figma.scopes': ['ALL_SCOPES'] },
    $type,
    $value,
  };
  if ($description) parent[leafKey].$description = $description;
  bucket(setKey).added.push({ path: varName, value: $value });
  changes.totalAdded += 1;
}

// ─── Dispatch on input shape ─────────────────────────────────────

const isPullShape = Array.isArray(rawData.variables) && Array.isArray(rawData.collections);

// Figma marks the base/default shade of a ramp with a " [base]" suffix
// (e.g. "color/poppy/light [base]"). It's an annotation, not part of the token
// path — strip it so the synced name matches the alias consumers
// ({color.poppy.light}) and re-syncs stay idempotent rather than churning the
// base shade into a parallel "light [base]" orphan (brik-bds#945).
function canonicalVarName(name) {
  return name.replace(/\s*\[base\]\s*$/, '');
}

if (isPullShape) {
  // ─── Shape 1: pull-variables.js dump ─────────────────────────
  //
  // Seed the alias lookup with SUBSCRIBED-LIBRARY variables before the local
  // ones. A variable that aliases another Figma library's variable carries an
  // id of the form `VariableID:<library-key>/<node-id>`, and neither
  // `getLocalVariablesAsync()` nor the relay plugin's `get_variables` returns
  // those targets — so before brik-bds#2342 the id missed this map, the value
  // resolved to null, and the token was skipped. Skipping is silent and
  // non-destructive (markSeen runs first, below), which is exactly why it went
  // unnoticed: the leaf KEEPS ITS PREVIOUS VALUE and that value fossilizes.
  // `text/text-link` still read `{color.poppy.light}` from a pull predating its
  // re-pointing in Figma to `color/system/blue`, and only broke once the named
  // ramp was pruned (#2337).
  //
  // The map is used for alias RESOLUTION ONLY. External entries never enter
  // `rawData.variables`, so they are never patched into this Library file and
  // never marked seen — the prune pass cannot touch them either way. Local
  // variables are seeded last so a local name always wins a key collision.
  const idToName = new Map();
  for (const ext of rawData.externalVariables ?? []) {
    if (ext && typeof ext.id === 'string' && typeof ext.name === 'string') {
      idToName.set(ext.id, canonicalVarName(ext.name));
    }
  }
  for (const v of rawData.variables) {
    idToName.set(v.id, canonicalVarName(v.name));
  }

  for (const v of rawData.variables) {
    const name = canonicalVarName(v.name);
    const $type = inferTypeFromResolved(v.resolvedType, name);
    const $description = (v.description && v.description.length > 0) ? v.description : undefined;
    const $extensions = (Array.isArray(v.scopes) && v.scopes.length > 0)
      ? { 'com.figma.scopes': v.scopes.slice() }
      : undefined;

    for (const [modeName, modeValue] of Object.entries(v.valuesByMode || {})) {
      const setKey = `${v.collection}/${modeName}`;
      // Protect from the prune pass before any skip/continue: the variable is
      // present in Figma even if its value is unresolvable this pull.
      markSeen(setKey, name);
      const $value = resolveValue(modeValue, idToName);

      if ($value === null) {
        // Record BOTH alias shapes. This used to test only the legacy
        // `{ alias }` form, so an unresolvable current-plugin alias
        // (`{ type: 'VARIABLE_ALIAS', id }`) was skipped without ever reaching
        // the dangling-alias warning at the end of the run — the silence that
        // let the #2342 fossil sit undetected across every pull.
        const aliasId =
          modeValue && typeof modeValue === 'object'
            ? (modeValue.type === 'VARIABLE_ALIAS' && typeof modeValue.id === 'string'
                ? modeValue.id
                : typeof modeValue.alias === 'string'
                  ? modeValue.alias
                  : null)
            : null;
        if (aliasId) {
          changes.danglingAliases.push({ varName: name, mode: modeName, aliasId });
        }
        bucket(setKey).skipped.push({ path: name, reason: 'unresolvable-value' });
        changes.totalSkipped += 1;
        continue;
      }

      applyToSet(setKey, name, $value, $type, $description, $extensions);
    }
  }
} else {
  // ─── Shape 2: legacy flat-map (one-shot dumps) ───────────────
  // Routes everything into `primitives/value`. Used only for back-compat
  // with manual `get_variable_defs` paste-ins; the supported pipeline is
  // shape 1.
  const flatMap = (typeof rawData === 'object' && !Array.isArray(rawData)) ? rawData : {};
  for (const [varName, value] of Object.entries(flatMap)) {
    if (typeof value === 'string' && value.startsWith('Font(')) {
      bucket('primitives/value').skipped.push({ path: varName, reason: 'font-composite' });
      changes.totalSkipped += 1;
      continue;
    }
    if (typeof value !== 'string' && typeof value !== 'number') {
      bucket('primitives/value').skipped.push({ path: varName, reason: 'non-primitive' });
      changes.totalSkipped += 1;
      continue;
    }
    applyToSet('primitives/value', varName, value, inferTypeFromPath(varName));
  }
}

// ─── Prune routine (pull-shape only) ─────────────────────────────
// The pull dump is the COMPLETE list of variables for every collection/mode
// it covers, so a leaf present in a touched set but absent from the dump was
// deleted in Figma — remove it so the deletion propagates (brik-bds#754).
// Restricted to pull-shape: the legacy flat-map (shape 2) is a partial
// paste-in and must never trigger deletion. Only sets the dump actually
// referenced are considered; a set the dump never touched is left untouched
// (protects partial pulls of unrelated collections).
//
// --no-prune disables this pass entirely. Use it for an INTENTIONALLY partial
// dump — e.g. emitting only the service-line subset of a collection additively,
// without deleting the sibling tokens the dump deliberately omits. The default
// (prune on) assumes the dump is complete for every set it touches.
if (isPullShape && !noPrune) {
  // A leaf still present under ANY collection in this dump was not deleted —
  // at most it moved collections. The foundations Library aggregates primitives
  // whose Figma home is a different collection than the set they land in:
  // blur-radius/box-shadow live in `elevation`, breakpoints in `breakpoint`,
  // yet all three sit under `primitives/value` here. Pruning per-set seen-paths
  // alone false-flags those cross-collection primitives as deleted, so guard
  // with presence anywhere in the dump (brik-bds#936).
  const seenAnywhere = new Set();
  for (const names of changes.seenPaths.values()) {
    for (const name of names) seenAnywhere.add(name);
  }
  // Reference guard (#1797). `seenAnywhere` above only spares a primitive that
  // MOVED collections in Figma. A token genuinely deleted there but still
  // consumed here — `--font-weight-heading`, a deliberate hand-add restored by
  // #1748 — passes that check and disappears silently: canonical-check
  // validates references against an allowlist regenerated from the same pull,
  // so the removal validates itself. Refuse instead, and make the operator say
  // so out loud with --allow-prune.
  const sourceRoot = sourceRootArg
    ? path.resolve(sourceRootArg.replace(/^--source-root=/, ''))
    : path.join(__dirname, '..');
  const referenceIndex = buildReferenceIndex(sourceRoot);
  const blocked = [];

  for (const [setKey, seen] of changes.seenPaths) {
    const set = tokensStudio[setKey];
    if (!set) continue; // unknown set — nothing to prune
    const existingLeaves = [];
    collectLeafPaths(set, '', existingLeaves);
    for (const leafPath of existingLeaves) {
      if (seen.has(leafPath) || seenAnywhere.has(leafPath)) continue;
      const varName = leafPathToVarName(leafPath);
      const refs = referenceIndex.get(varName);
      if (refs && !allowPrune.has(varName.replace(new RegExp(`^--${SYSTEM_ID}-`), ''))) {
        blocked.push({ setKey, leafPath, varName, refs: Array.from(refs).sort() });
        continue;
      }
      if (refs) {
        console.log(`⚠️  --allow-prune: deleting ${varName}, still referenced in ${Array.from(refs).sort().join(', ')}`);
      }
      deleteLeaf(set, leafPath);
      bucket(setKey).removed.push({ path: leafPath });
      changes.totalRemoved += 1;
    }
  }

  // Refusal is terminal and happens BEFORE any write — a partially applied sync
  // is worse than none, because the next run sees a different starting state.
  if (blocked.length > 0) {
    console.error(`\n❌ Refusing to prune ${blocked.length} token(s) still referenced in source:\n`);
    for (const b of blocked) {
      console.error(`  ${b.varName}  [${b.setKey} ${b.leafPath}]`);
      for (const ref of b.refs) console.error(`      ← ${ref}`);
    }
    console.error('\nThe pull says Figma no longer has these. Source still consumes them, so');
    console.error('pruning ships a broken build that no existing check catches (brik-bds#1797).');
    console.error('\nEither:');
    console.error('  • restore the token in Figma, re-pull, and re-run; or');
    console.error(`  • migrate the consumers off it, then re-run with --allow-prune=${blocked.map((b) => b.varName).join(',')}`);
    process.exit(1);
  }
}

// ─── Brand Kit axis lint (ADR-051 § 6) ───────────────────────────
// A brand `{axis}/value` name must be a Foundations semantic name for that axis
// (the names its mode sets declare), and a value that aliases must alias a
// layer-1 primitive. Anything else would render under a name no component
// reads, or chain through another semantic layer.

function lintBrandAxis(entries, foundations) {
  const primitives = foundations['primitives/value'] ?? {};
  const names = {};
  const problems = [];
  for (const { setKey, varName, $value } of entries) {
    const axis = setKey.split('/')[0];
    if (!names[axis]) {
      names[axis] = new Set();
      for (const [key, node] of Object.entries(foundations)) {
        if (key.startsWith(`${axis}/`) && key !== `${axis}/value`) {
          const leaves = [];
          collectLeafPaths(node, '', leaves);
          for (const leaf of leaves) names[axis].add(leaf);
        }
      }
    }
    if (!names[axis].has(varName)) {
      problems.push(`${setKey}: "${varName}" is not a Foundations ${axis} name`);
    }
    const ref = typeof $value === 'string' ? $value.match(/^\{(.+)\}$/) : null;
    if (ref) {
      let node = primitives;
      for (const part of ref[1].split('.')) node = node && typeof node === 'object' ? node[part] : undefined;
      if (!node || node.$value === undefined) {
        problems.push(`${setKey}: "${varName}" aliases ${$value}, which is not a primitive`);
      }
    }
  }
  return problems;
}

if (changes.brandAxis.length > 0) {
  const foundations = JSON.parse(
    fs.readFileSync(path.join(__dirname, '../design-tokens/foundations.json'), 'utf8'),
  );
  const problems = lintBrandAxis(changes.brandAxis, foundations);
  if (problems.length > 0) {
    console.error('\n❌ Brand Kit axis sets break ADR-051 § 6:');
    for (const p of problems) console.error(`     ${p}`);
    console.error('\nRename or re-point these variables in the Brand Kit library, re-pull, and re-run.');
    process.exit(1);
  }
}

// ─── Report ──────────────────────────────────────────────────────

console.log('\n🔄 Figma → tokens-studio.json sync\n');

if (changes.unknownSets.size > 0) {
  console.warn(`⚠️  ${changes.unknownSets.size} set(s) referenced by the dump are missing from tokens-studio.json:`);
  for (const k of changes.unknownSets) console.warn(`     ${k}`);
  console.warn('     Add them to $metadata.tokenSetOrder + create the set object before re-syncing.\n');
}

if (changes.danglingAliases.length > 0) {
  console.warn(`⚠️  ${changes.danglingAliases.length} alias(es) reference variables that were not in the dump:`);
  for (const d of changes.danglingAliases.slice(0, 10)) {
    console.warn(`     ${d.varName} [${d.mode}] → ${d.aliasId}`);
  }
  if (changes.danglingAliases.length > 10) console.warn(`     …and ${changes.danglingAliases.length - 10} more`);
  console.warn('');
}

if (changes.groupCollisions.length > 0) {
  console.warn(`⚠️  ${changes.groupCollisions.length} variable path(s) collide with existing group nodes (skipped):`);
  for (const g of changes.groupCollisions.slice(0, 10)) {
    console.warn(`     ${g.setKey}  ${g.varPath}`);
  }
  console.warn('');
}

if (changes.perSet.size > 0) {
  // Stable sort by tokenSetOrder when available, else alpha.
  const order = (tokensStudio.$metadata && Array.isArray(tokensStudio.$metadata.tokenSetOrder))
    ? tokensStudio.$metadata.tokenSetOrder
    : null;
  const setKeys = Array.from(changes.perSet.keys()).sort((a, b) => {
    if (order) {
      const ai = order.indexOf(a);
      const bi = order.indexOf(b);
      if (ai !== -1 && bi !== -1) return ai - bi;
      if (ai !== -1) return -1;
      if (bi !== -1) return 1;
    }
    return a.localeCompare(b);
  });

  console.log('Per-set summary:');
  for (const setKey of setKeys) {
    const c = changes.perSet.get(setKey);
    const u = c.updated.length, a = c.added.length, s = c.skipped.length, r = c.removed.length;
    if (u + a + s + r === 0) continue;
    console.log(`  ${setKey.padEnd(28)}  ${u} updated  ${a} added  ${r} removed  ${s} skipped`);
  }

  // Detail sections — capped to keep output scannable on a large diff.
  const SAMPLE = 25;
  if (changes.totalUpdated > 0) {
    console.log(`\nUpdated (${changes.totalUpdated}):`);
    let shown = 0;
    for (const setKey of setKeys) {
      for (const c of changes.perSet.get(setKey).updated) {
        if (shown >= SAMPLE) break;
        console.log(`  [${setKey}] ${c.path}: ${c.old} → ${c.new}`);
        shown += 1;
      }
      if (shown >= SAMPLE) break;
    }
    if (changes.totalUpdated > SAMPLE) console.log(`  …and ${changes.totalUpdated - SAMPLE} more`);
  }

  if (changes.totalAdded > 0) {
    console.log(`\nAdded (${changes.totalAdded}):`);
    let shown = 0;
    for (const setKey of setKeys) {
      for (const c of changes.perSet.get(setKey).added) {
        if (shown >= SAMPLE) break;
        console.log(`  [${setKey}] ${c.path}: ${c.value}`);
        shown += 1;
      }
      if (shown >= SAMPLE) break;
    }
    if (changes.totalAdded > SAMPLE) console.log(`  …and ${changes.totalAdded - SAMPLE} more`);
  }

  // Deletions are the irreversible operation — print the FULL set (uncapped)
  // so a reviewer can sanity-check every token about to disappear (#754).
  if (changes.totalRemoved > 0) {
    console.log(`\n🗑️  Removed (${changes.totalRemoved}) — deleted in Figma, pruned here:`);
    for (const setKey of setKeys) {
      for (const c of changes.perSet.get(setKey).removed) {
        console.log(`  [${setKey}] ${c.path}`);
      }
    }
  }
}

if (changes.totalUpdated === 0 && changes.totalAdded === 0 && changes.totalRemoved === 0) {
  console.log('No changes detected — Library file is up to date.');
  if (changes.totalSkipped > 0) console.log(`(${changes.totalSkipped} value(s) skipped — see warnings above.)`);
  process.exit(0);
}

// ─── Write ───────────────────────────────────────────────────────

if (dryRun) {
  console.log('\n--dry-run: no files written.');
} else {
  fs.writeFileSync(TOKENS_FILE, JSON.stringify(tokensStudio, null, 2) + '\n', 'utf8');
  console.log(`\n✅ Wrote ${TOKENS_FILE}`);

  // After patching a Library file, regenerate the composed tokens-studio.json.
  // Skip only when --no-merge is passed (caller manages the merge itself).
  const isLibraryFile = libraryArg != null;
  if (isLibraryFile && !noMerge) {
    const mergeScript = path.join(__dirname, 'merge-tokens-studio.js');
    try {
      execSync(`node "${mergeScript}"`, {
        cwd: path.join(__dirname, '..'),
        stdio: 'inherit',
      });
    } catch (e) {
      console.error('\n❌ merge-tokens-studio.js failed:', e.message);
      process.exit(1);
    }
  }
}

// ─── Build ───────────────────────────────────────────────────────

if (runBuild && !dryRun) {
  console.log('\n🔨 Running npm run build:all-tokens...\n');
  try {
    execSync('npm run build:all-tokens', {
      cwd: path.join(__dirname, '..'),
      stdio: 'inherit',
    });

    // ── Auto-propagate build output to consumed token files ──
    // tokens/figma-tokens.css is the file consuming projects import via submodule.
    // It has a curated header — preserve it, replace only the :root block.
    const buildOutput = path.join(__dirname, '../build/figma/css/variables.css');
    const consumedFile = path.join(__dirname, '../tokens/figma-tokens.css');

    if (fs.existsSync(buildOutput) && fs.existsSync(consumedFile)) {
      const buildCSS = fs.readFileSync(buildOutput, 'utf8');
      const consumed = fs.readFileSync(consumedFile, 'utf8');

      // Extract :root block from build output
      const buildRoot = buildCSS.match(/:root\s*\{[\s\S]*?\n\}/);
      if (buildRoot) {
        // Replace :root block in consumed file, keep header
        const updated = consumed.replace(/:root\s*\{[\s\S]*?\n\}/, buildRoot[0]);
        fs.writeFileSync(consumedFile, updated, 'utf8');
        console.log(`\n✅ Propagated build output → tokens/figma-tokens.css`);
      }
    }

    console.log('\n✅ Token build complete.');
  } catch (e) {
    console.error('\n❌ Build failed:', e.message);
    process.exit(1);
  }
}
