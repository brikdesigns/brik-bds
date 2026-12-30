#!/usr/bin/env node
/**
 * lint-component-props — verifies hand-curated component prop tables in the
 * docs-site against the TypeScript source, so a documented prop can't drift
 * from the component it describes.
 *
 * ── Why ──────────────────────────────────────────────────────────────────────
 * The docs-site audit (#1358) found 23/36 component prop-table mismatches: wrong
 * types, wrong defaults, props that no longer exist. #1370 hand-corrected them,
 * but a hand-fix without a gate re-drifts. Storybook already auto-extracts the
 * FULL reference; the docs-site tables are deliberately *curated summaries*
 * (a chosen subset with human defaults). So this is a verification gate, not a
 * generator: it keeps the curation and checks that every prop an author DID
 * document is accurate against source. Wave 4 drift gate, #1362.
 *
 * ── How a table opts in ────────────────────────────────────────────────────────
 * Put an explicit marker on the line before the table header:
 *
 *   {/* props-check: ButtonProps @ components/ui/Button/Button.tsx *\/}
 *
 *   | Prop | Type | Default |
 *   |---|---|---|
 *   | `variant` | `ButtonVariant` | `'primary'` |
 *
 * The marker names the exported props type and its source file. A docs page can
 * carry several markers (Button / LinkButton / IconButton are curated views of
 * one `ButtonProps`). Unmarked tables are ignored — the gate is opt-in, so it
 * ships green and grows as components are annotated.
 *
 * An optional `omit=` list drops named props from the coverage check below,
 * for a prop the page deliberately does not curate:
 *
 *   {/* props-check: FooProps @ components/ui/Foo/Foo.tsx omit=legacyMode *\/}
 *
 * ── The type-note convention ─────────────────────────────────────────────────
 * A Type cell may end in a parenthetical note carrying information the source
 * type cannot — a unit, the concrete shape a slot expects, an example value:
 *
 *   | `delay` | `number (ms)` | `200` |
 *   | `children` | `ReactNode (BoardColumns)` | — |
 *
 * The note is stripped only as a FALLBACK, after the cell as written has failed
 * to match, and only when what remains matches source exactly. So a note adds
 * information but can never mask drift: `string (ms)` against a `number` source
 * strips to `string`, still mismatches, and still fails. Keep notes short — the
 * cell is a summary, and prose belongs in the surrounding copy (#1916).
 *
 * ── What is checked, per DOCUMENTED prop ───────────────────────────────────────
 *   • Existence — the prop is a real property of the resolved type (via the TS
 *     type-checker, so intersections / unions / `Omit` / HTML-attribute spreads
 *     all resolve). A documented-but-nonexistent prop (rename, typo) fails.
 *   • Type — the documented type equals the source type, alias-preserved
 *     (`ButtonVariant`, `ReactNode`), after stripping ` | undefined`, a leading
 *     `React.`, and the `*(required)*` curation note — or, failing that, after
 *     also stripping a trailing type note (§ The type-note convention).
 *   • Default — when the component destructures a literal default for the prop
 *     (`{ variant = 'primary' }`), the documented default must match it. Props
 *     with no extractable source default are not default-checked (no false
 *     positive on HTML-inherited defaults like `disabled` → `false`).
 *
 * ── What is checked, per SOURCE prop (coverage, #1944) ────────────────────────
 * Every prop DECLARED on the props type appears in some marked table for that
 * type on the page. Reported as `undocumented-prop`.
 *
 * This narrows the original curation model. That model held that omitting a
 * prop was always the author's call, on the grounds that Storybook
 * auto-extracts the full reference — true for a human browsing Storybook, and
 * false for every text-based path into the docs. `<ArgTypes>` is rendered at
 * runtime and never enters the MDX, so the docs-site, brik-rag, and grep all
 * see only the curated subset. A prop absent from both the docs-site table and
 * the component's own MDX prose is unreachable to an agent, which is how
 * consumers end up hand-rolling chrome for a slot that already exists
 * (`DataSection.headerControl` is the worked case).
 *
 * Curation is still the author's call — it is now explicit rather than silent:
 *   • `omit=` on the marker drops a prop deliberately.
 *   • `className` / `style` / `id` / `key` / `ref` are never required; the
 *     table's "plus all standard HTML attributes" sentence documents them.
 *   • Only DECLARED props count. `getPropertiesOfType` resolves the full
 *     structural type, so inherited HTML attributes would otherwise flood the
 *     check with hundreds of DOM props that no curated table should list.
 *
 * ── Docs name only real exports (#2700) ─────────────────────────────────────
 * Separate from the prop tables above: a docs page must not present a component
 * the package does not export. #2700 found 13 names (`IconLink`, `FormField`,
 * `Split`, …) written as current API that an agent would import or hand-roll.
 *
 * "Real" = exported from the package entry `components/index.ts`, resolved
 * syntactically through `export * from` / `export { a as b } from` / direct
 * `export const|function|class|…` (types included). Scope — a name is checked
 * ONLY where it is presented as API:
 *   • a JSX tag `<Name` (or `<BDS.Name`) inside a fenced tsx/jsx/ts/js block;
 *   • a name in `import { … } from '@brikdesigns/bds'` (exact specifier — the
 *     content-system / blueprints-astro sub-entries are not checked) in such a block;
 *   • a backticked PascalCase name in a column headed Component(s)/Example(s)
 *     of a markdown table outside a fence.
 * Prose backticks are NOT checked ("planned" / "retired" notes name absent
 * components on purpose). Inside a fence, a tag is skipped when the same block
 * imports it from another module or declares it (function/const/class) — that
 * is the sample's own code, not BDS API — and generic arguments (`useState<T>`)
 * are never tags. Scanned: docs-site/content/docs plus component/stories .mdx.
 *
 * `@brikdesigns/bds/blueprints-astro` components (the `*.astro` files published by
 * `./blueprints-astro/*.astro`) count as real for tags/tables, not for the main import.
 *
 * Anything else absent must be in DOC_NAME_ALLOWLIST below, each with a reason
 * category. Fix the docs first: allowlist only what is genuinely not BDS API.
 *
 * ── Exit codes ─────────────────────────────────────────────────────────────────
 *   0  Clean — every documented prop matches source, every declared prop is documented
 *   1  Drift found (prop-table drift, or a docs name that is not a real export)
 *   2  Bad invocation (marker points at a missing file/type, malformed table)
 *
 * ── CLI ────────────────────────────────────────────────────────────────────────
 *   lint-component-props [--json] [--files <f1.mdx> …] [--root <dir>]
 *
 * `--files` verify only the listed .mdx (else every docs-site component page for
 *           prop tables; the export check always scans all docs .mdx unless --files).
 * `--root`  resolve tsconfig + marker paths under this dir instead of the repo
 *           (hermetic fixtures, for tests).
 */

import { createRequire } from 'node:module';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { resolve, join, dirname, relative, sep, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..');
const require = createRequire(join(REPO_ROOT, 'package.json'));
const ts = require('typescript');

// Root used for tsconfig, marker-path resolution, and default scanning. The
// `--root` flag (tests) points these at a hermetic fixture; `typescript` itself
// still loads from the real repo above.
let ROOT = REPO_ROOT;

const MARKER_RE = /props-check:\s*([A-Za-z_]\w*)\s*@\s*([^\s*]+?\.tsx)((?:\s+omit=[\w,]+)?)/;

// Props every table covers collectively via its "plus all standard HTML
// attributes" sentence rather than a row of their own. Excluded from the
// coverage check so that sentence stays the single place they're documented.
const PASSTHROUGH_PROPS = new Set(['className', 'style', 'id', 'key', 'ref']);

// ── MDX: find marked prop tables ──────────────────────────────────────────────

function relPosix(abs) {
  return relative(ROOT, abs).split(sep).join('/');
}

// A markdown table row → trimmed cells. Splits on UNescaped `|` only (a literal
// pipe inside a cell — e.g. a union type `'a' \| 'b'` — is escaped), then
// unescapes `\|` → `|` so the cell text matches the source type.
function cells(line) {
  return line
    .replace(/^\s*\|/, '')
    .replace(/\|\s*$/, '')
    .split(/(?<!\\)\|/)
    .map((c) => c.replace(/\\\|/g, '|').trim());
}
const isDivider = (line) => /^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(line) && line.includes('-');

// Returns [{ typeName, file, header, rows: [{prop,type,default,line}] }]
function findMarkedTables(mdxFile) {
  const lines = readFileSync(mdxFile, 'utf8').split('\n');
  const tables = [];
  let inFence = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*(```|~~~)/.test(line)) { inFence = !inFence; continue; }
    if (inFence) continue;
    const m = line.match(MARKER_RE);
    if (!m) continue;

    // Find the table header on the next non-blank line.
    let j = i + 1;
    while (j < lines.length && lines[j].trim() === '') j++;
    if (j >= lines.length || !/^\s*\|/.test(lines[j])) continue; // marker with no table
    const header = cells(lines[j]);
    if (!isDivider(lines[j + 1] || '')) continue;

    const rows = [];
    let k = j + 2;
    for (; k < lines.length && /^\s*\|/.test(lines[k]); k++) {
      const c = cells(lines[k]);
      rows.push({ cells: c, line: k + 1 });
    }
    const omit = new Set(
      (m[3] || '').replace(/\s*omit=/, '').split(',').map((s) => s.trim()).filter(Boolean),
    );
    tables.push({ typeName: m[1], file: m[2], header, rows, omit, markerLine: i + 1 });
  }
  return tables;
}

// ── Source: resolve a props type + literal defaults ────────────────────────────

function buildProgram(files) {
  const cfgPath = join(ROOT, 'tsconfig.json');
  const cfg = ts.readConfigFile(cfgPath, ts.sys.readFile).config;
  const parsed = ts.parseJsonConfigFileContent(cfg, ts.sys, ROOT);
  return ts.createProgram(files, { ...parsed.options, noEmit: true });
}

const FMT = () =>
  ts.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope | ts.TypeFormatFlags.NoTruncation;

// If `pt` (or `pt` minus `undefined`) is a union of literals, return the
// expanded `'a' | 'b' | 'c'` form (strings single-quoted, numbers bare); else
// null. Lets a doc that spells out an aliased union match source.
//
// Numeric literals count (#1917). `GridColumns = 1 | 2 | 3 | 4 | 5 | 6 |
// 'auto-fit' | 'auto-fill'` is the same authoring style as an all-string union
// and the docs page spells it out for the same reason — a consumer wants the
// allowed values, not the alias name. Requiring every member to be a *string*
// literal rejected the whole union for its numeric half, so the only way to
// pass was to delete the expansion.
function expandLiteralUnion(pt) {
  if (!pt.isUnion()) return null;
  const members = pt.types.filter((m) => (m.flags & ts.TypeFlags.Undefined) === 0);
  if (members.length === 0) return null;
  if (!members.every((m) => m.isStringLiteral() || m.isNumberLiteral())) return null;
  return members.map((m) => (m.isStringLiteral() ? `'${m.value}'` : `${m.value}`)).join(' | ');
}

// Resolve `typeName` in `absFile` → Map<propName, {type, optional}>.
function propsOfType(program, checker, absFile, typeName) {
  const sf = program.getSourceFile(absFile);
  if (!sf) return { error: `source file not found in program: ${relPosix(absFile)}` };
  let decl = null;
  const visit = (n) => {
    if (
      (ts.isTypeAliasDeclaration(n) || ts.isInterfaceDeclaration(n)) &&
      n.name.text === typeName
    ) decl = n;
    else ts.forEachChild(n, visit);
  };
  ts.forEachChild(sf, visit);
  if (!decl) return { error: `type "${typeName}" not exported from ${relPosix(absFile)}` };

  const type = checker.getTypeAtLocation(decl.name);
  // A discriminated union (e.g. ButtonProps = Style & Content & (Anchor | Button))
  // exposes only the properties COMMON to every branch via getPropertiesOfType —
  // branch-specific props like `disabled` (button-only) or `href` (anchor-only)
  // are dropped. A curated doc legitimately documents those, so union the
  // properties across every constituent; a prop's type is the SET of types it
  // takes across the branches it appears in (documented type must match one).
  const constituents = type.isUnion() ? type.types : [type];
  const map = new Map(); // name → { types: Set<string> }
  for (const c of constituents) {
    for (const sym of checker.getPropertiesOfType(c)) {
      const pt = checker.getTypeOfSymbolAtLocation(sym, decl);
      const entry = map.get(sym.getName()) ?? { types: new Set() };
      // Two authoring styles are both valid: the alias name (`ButtonVariant`)
      // and the expanded literal union (`'lg' | 'md' | 'sm'`). Record both so a
      // documented type matches whichever the author wrote.
      entry.types.add(checker.typeToString(pt, decl, FMT()));
      const expanded = expandLiteralUnion(pt);
      if (expanded) entry.types.add(expanded);
      map.set(sym.getName(), entry);
    }
  }
  return { map, own: ownProps(decl) };
}

// The prop names declared DIRECTLY on `decl` — the component's own API surface,
// excluding everything reached through `extends` / `Omit<HTMLAttributes<…>>`.
//
// This is what makes the coverage check (§ What is checked, per SOURCE prop)
// possible at all: `getPropertiesOfType` resolves the full structural type, so
// it hands back every inherited DOM attribute — hundreds of them, none of which
// a curated table should list. Only the members written in this declaration are
// the component's own contract, so only those are required to appear.
//
// An interface contributes `decl.members`. A type alias contributes the members
// of its type literal, or of each type-literal constituent of an intersection
// (`type FooProps = Base & { extra: string }`). An alias with no literal of its
// own (a bare `Omit<…>` / mapped type) contributes nothing — there is no
// hand-written surface to require.
function ownProps(decl) {
  const out = new Set();
  const addMembers = (members) => {
    for (const mem of members ?? []) {
      if (!ts.isPropertySignature(mem) && !ts.isMethodSignature(mem)) continue;
      if (ts.isIdentifier(mem.name) || ts.isStringLiteral(mem.name)) out.add(mem.name.text);
    }
  };
  if (ts.isInterfaceDeclaration(decl)) {
    addMembers(decl.members);
  } else if (ts.isTypeAliasDeclaration(decl)) {
    const collect = (node) => {
      if (ts.isTypeLiteralNode(node)) addMembers(node.members);
      else if (ts.isIntersectionTypeNode(node) || ts.isUnionTypeNode(node)) node.types.forEach(collect);
      else if (ts.isParenthesizedTypeNode(node)) collect(node.type);
    };
    collect(decl.type);
  }
  return out;
}

// Collect literal defaults from every object-binding destructure of a param in
// the file (covers `const { variant = 'primary' } = props` and direct
// destructuring in the component signature). Map<propName, defaultText>.
function literalDefaults(program, absFile) {
  const sf = program.getSourceFile(absFile);
  const out = new Map();
  if (!sf) return out;
  const visit = (n) => {
    if (ts.isObjectBindingPattern(n)) {
      for (const el of n.elements) {
        if (el.initializer && ts.isIdentifier(el.name)) {
          const init = el.initializer;
          let text = null;
          if (ts.isStringLiteral(init)) text = `'${init.text}'`;
          else if (init.kind === ts.SyntaxKind.TrueKeyword) text = 'true';
          else if (init.kind === ts.SyntaxKind.FalseKeyword) text = 'false';
          else if (ts.isNumericLiteral(init)) text = init.text;
          if (text !== null && !out.has(el.name.text)) out.set(el.name.text, text);
        }
      }
    }
    ts.forEachChild(n, visit);
  };
  ts.forEachChild(sf, visit);
  return out;
}

// ── Normalization ──────────────────────────────────────────────────────────────

// A documented type is compared to source after: dropping backticks / the
// `*(required)*` curation note / ` | undefined` / a leading `React.`; unifying
// quote style; and — for a bare union of members — sorting the members so a
// different authoring order (`'a' | 'b'` vs `'b' | 'a'`) is not spurious drift.
// Function signatures (`=>`) are NOT type-checked (param names differ benignly);
// normType returns '' for them so the caller skips the check.
//
// `stripNote` additionally drops a TRAILING parenthetical curation note —
// `number (ms)`, `ReactNode (BoardColumns)`, `string (CSS grid template)`. The
// caller only passes it as a fallback, after the verbatim cell has already
// failed to match, so a note can never mask a real mismatch: `string (ms)`
// against a `number` source strips to `string` and still fails (#1916).
const normType = (t, { stripNote = false } = {}) => {
  let s = t
    .replace(/`/g, '')
    .replace(/\*?\(required\)\*?/gi, '');
  // Before the union sort below, so a note containing `|` can't reorder members.
  if (stripNote) s = s.replace(/\s*\*?\([^()]*\)\*?\s*$/, '');
  s = s
    .replace(/\s*\|\s*undefined\b/g, '')
    .replace(/\bReact\./g, '')
    .replace(/"/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
  if (s.includes('=>')) return ''; // function type — not comparable, skip
  if (s.includes('|') && !s.includes('<') && !s.includes('&') && !s.includes('(')) {
    s = s.split('|').map((m) => m.trim()).filter(Boolean).sort().join(' | ');
  }
  return s;
};

// A Prop cell may document more than one prop name (`checked / defaultChecked`).
// Split on `/` or `,`; each name is existence-checked. Type/default are only
// checked for a single-name cell (which name would the type map to otherwise?).
const propNames = (cell) =>
  cell.replace(/`/g, '').split(/[/,]/).map((p) => p.trim()).filter(Boolean);

const normDefault = (d) => {
  const s = d.replace(/`/g, '').trim();
  if (s === '' || s === '—' || s === '-' || s === '–') return null; // "no default" cell
  return s.replace(/^["]([^"]*)["]$/, "'$1'"); // "x" → 'x'
};

// ── Docs name only real exports (#2700) ───────────────────────────────────────

// Reviewed allowlist: a PascalCase name used in a docs sample/table that is NOT
// an export of components/index.ts, with the reason category. Keep it SHORT —
// planned/absent BDS names are fixed or marked in the docs, never listed here.
// Categories: consumer-side | third-party | placeholder | html-or-framework.
const DOC_NAME_ALLOWLIST = new Map([
  // retired — named in a "Before / Old" migration sample on purpose.
  ['AlertBanner', 'retired: removed in #725, shown as the "Before" in the Banner migration'],
  ['ServiceBadge', 'retired: removed in #572, shown as the "Old" in the ServiceTag migration'],
  ['EmailInput', 'retired: removed per ADR-004, shown in the TextInput migration'],
  ['CardControl', 'retired: removed in #3734, shown as the "Before" in the Card layout="control" migration'],
  // placeholder — a consumer's own component standing in for app content.
  ['App', 'placeholder: the consumer app root'],
  ['ClientBody', 'placeholder: consumer page body'],
  ['OverviewTab', 'placeholder: consumer tab content'],
  ['EngagementsTab', 'placeholder: consumer tab content'],
  ['SectionBody', 'placeholder: consumer tab content'],
  ['DetailsTab', 'placeholder: consumer tab content'],
  ['SourcesTab', 'placeholder: consumer tab content'],
  ['HistoryTab', 'placeholder: consumer tab content'],
  ['ViewEditToggle', 'placeholder: consumer read/edit switch'],
  ['IdentityView', 'placeholder: consumer read-mode body'],
  ['IdentityForm', 'placeholder: consumer edit-mode body'],
  ['ReadOnlyFields', 'placeholder: consumer read-mode body'],
  ['EditFormFields', 'placeholder: consumer edit-mode body'],
  ['ServiceSnapshot', 'placeholder: consumer sheet content'],
  ['ActivityList', 'placeholder: consumer sheet content'],
  ['MetadataCard', 'placeholder: consumer rail content'],
  ['NotificationSettings', 'placeholder: consumer popover content'],
  ['StatusGlyph', 'placeholder: consumer leading marker'],
  ['MyCustomEmpty', 'placeholder: consumer empty-state override'],
  ['MyTableSkeleton', 'placeholder: consumer loading-state override'],
]);
// Pattern entries (same reason requirement).
const DOC_NAME_PATTERNS = [
  { re: /^[A-Z]\w*Icon$/, reason: "third-party: the consumer's icon-library components passed to ReactNode icon slots" },
];

const REAL_EXPORT_ENTRY = 'components/index.ts';
const DOC_FENCE_LANGS = new Set(['tsx', 'jsx', 'ts', 'js', 'typescript', 'javascript']);
const TABLE_NAME_HEADERS = new Set(['component', 'components', 'example', 'examples']);

// Every name exported (value or type) by the package entry, followed through
// `export * from`, `export { a as b } from` and direct exported declarations.
function collectPackageExports(entry) {
  const names = new Set();
  const seen = new Set();
  const visit = (spec) => {
    const file = [spec, `${spec}.ts`, `${spec}.tsx`, join(spec, 'index.ts'), join(spec, 'index.tsx')]
      .find((f) => existsSync(f) && statSync(f).isFile());
    if (!file || seen.has(file)) return;
    seen.add(file);
    const sf = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, false);
    for (const st of sf.statements) {
      if (ts.isExportDeclaration(st)) {
        if (!st.exportClause) {
          if (st.moduleSpecifier) visit(resolve(dirname(file), st.moduleSpecifier.text));
        } else if (ts.isNamedExports(st.exportClause)) {
          st.exportClause.elements.forEach((e) => names.add(e.name.text));
        } else {
          names.add(st.exportClause.name.text);
        }
      } else if (ts.getModifiers?.(st)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) {
        if (ts.isVariableStatement(st)) {
          st.declarationList.declarations.forEach((d) => ts.isIdentifier(d.name) && names.add(d.name.text));
        } else if (st.name) names.add(st.name.text);
      }
    }
  };
  visit(entry);
  return names;
}

// → [{ name, line, kind }] — names presented as BDS API in one .mdx.
function findDocNameUses(mdxFile) {
  const lines = readFileSync(mdxFile, 'utf8').split('\n');
  const uses = [];
  let fence = null; // { lang, start, body: [{text,line}] }
  let tableCol = null; // column indices of name columns for the current table
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const f = line.match(/^\s*(```|~~~)\s*([\w-]*)/);
    if (f) {
      if (!fence) { fence = { lang: f[2].toLowerCase(), body: [] }; tableCol = null; continue; }
      if (DOC_FENCE_LANGS.has(fence.lang)) uses.push(...fenceUses(fence.body));
      fence = null;
      continue;
    }
    if (fence) { fence.body.push({ text: line, line: i + 1 }); continue; }

    // Component table: header row → remember the name columns; body rows → names.
    if (/^\s*\|/.test(line)) {
      if (tableCol === null && isDivider(lines[i + 1] || '')) {
        const hdr = cells(line).map((h) => h.replace(/[*`]/g, '').toLowerCase());
        tableCol = hdr.map((h, idx) => (TABLE_NAME_HEADERS.has(h) ? idx : -1)).filter((idx) => idx !== -1);
        continue;
      }
      if (tableCol && tableCol.length > 0 && !isDivider(line)) {
        const c = cells(line);
        for (const idx of tableCol) {
          for (const m of (c[idx] ?? '').matchAll(/`<?([A-Z]\w*)\b[^`]*`/g)) {
            uses.push({ name: m[1], line: i + 1, kind: 'table' });
          }
        }
      }
    } else {
      tableCol = null;
    }
  }
  return uses;
}

// JSX tags + @brikdesigns/bds imports of one fenced block, minus the block's own
// imports/declarations.
function fenceUses(body) {
  const text = body.map((b) => b.text).join('\n');
  const own = new Set();
  const lineAt = (idx) => body[text.slice(0, idx).split('\n').length - 1]?.line ?? body[0].line;
  const uses = [];
  for (const m of text.matchAll(/import\s+(?:type\s+)?([^;'"]*?)\s*from\s*['"]([^'"]+)['"]/g)) {
    const bds = m[2] === '@brikdesigns/bds';
    const named = (m[1].match(/\{([^}]*)\}/)?.[1] ?? '').split(',')
      .map((s) => s.trim().replace(/^type\s+/, '').split(/\s+as\s+/)).filter((p) => p[0]);
    const deflt = m[1].replace(/\{[^}]*\}/, '').replace(/,/g, '').trim().split(/\s+as\s+/).pop();
    for (const [orig, alias] of named) {
      if (bds) uses.push({ name: orig, line: lineAt(m.index), kind: 'import' });
      else own.add(alias ?? orig);
    }
    if (deflt && !bds) own.add(deflt);
  }
  for (const m of text.matchAll(/\b(?:function|const|let|class)\s+([A-Z]\w*)/g)) own.add(m[1]);
  // `<Name` / `<BDS.Name` as a tag: not preceded by an identifier char or `)`/`]` (that is
  // a generic argument, `useState<T>`), followed by whitespace, `>`, `/` or `.`.
  for (const m of text.matchAll(/(?<![\w)\]])<(BDS\.)?([A-Z]\w*)(?=[\s>/.<]|$)/g)) {
    if (!m[1] && own.has(m[2])) continue;
    uses.push({ name: m[2], line: lineAt(m.index), kind: 'jsx' });
  }
  return uses;
}

// The `@brikdesigns/bds/blueprints-astro` components (published via the
// `./blueprints-astro/*.astro` export) — real, but not in the main entry. Valid
// as JSX tags / table names; NOT valid in an `import … from '@brikdesigns/bds'`.
function blueprintAstroNames() {
  const dir = join(ROOT, 'content-system', 'blueprints', 'astro');
  return existsSync(dir)
    ? readdirSync(dir).filter((f) => f.endsWith('.astro') && !f.startsWith('_')).map((f) => f.slice(0, -6))
    : [];
}

const isAllowlisted = (name) =>
  DOC_NAME_ALLOWLIST.has(name) || DOC_NAME_PATTERNS.some(({ re }) => re.test(name));

// → violations for every docs name that is neither a real export nor allowlisted.
function checkDocExports(mdxFiles) {
  const entry = join(ROOT, REAL_EXPORT_ENTRY);
  if (!existsSync(entry)) {
    // Hermetic test fixtures have no package entry; the real repo must.
    if (ROOT === REPO_ROOT) {
      console.error(`✗ package entry not found: ${REAL_EXPORT_ENTRY}`);
      process.exit(2);
    }
    return [];
  }
  const exported = collectPackageExports(entry);
  const astro = new Set(blueprintAstroNames());
  const out = [];
  for (const f of mdxFiles) {
    const reported = new Set();
    for (const u of findDocNameUses(f)) {
      if (exported.has(u.name) || (u.kind !== 'import' && astro.has(u.name))) continue;
      if (isAllowlisted(u.name) || reported.has(u.name)) continue;
      reported.add(u.name);
      out.push({
        file: relPosix(f), line: u.line, type: 'docs', prop: u.name, kind: 'absent-export',
        detail: `"${u.name}" (${u.kind}) is not exported from ${REAL_EXPORT_ENTRY} — correct it to a real export, mark it planned/consumer-side in prose, or allowlist it with a reason`,
      });
    }
  }
  return out;
}

// ── Source tables: values of a type, rows of a constant, custom properties ───
//
// Three more kinds of docs table repeat a set that code owns (ADR-052 § 2, #3808).
// Each opts in with a marker on the line before the table, like `props-check:`:
//
//   {/* values-check: AvatarSize @ components/ui/Avatar/Avatar.tsx */}   union members
//   {/* const-check: SERVICE_LINES @ components/ui/ServiceTag/service-config.ts */}   object keys / array items
//   {/* css-check: Button @ components/ui/Button/Button.css */}          `--custom-property` names
//
// The first column names the member. A key cell is read from its backticked
// tokens (`md` (default) → md); a cell with none is read as plain text, lowercased,
// spaces to hyphens (`Back Office` → back-office). Checked per table:
//   • Existence — every documented member is in the source set.
//   • Coverage  — every source member has a row (values and const only), unless
//     the marker lists it in `omit=`. A CSS table is a curated subset of a file
//     that declares many private properties, so it is existence-only.
// A `*` in a css path matches within that one directory (`tokens/*.css`).

const SOURCE_MARKER_RE =
  /(values|const|css)-check:\s*([A-Za-z_]\w*)\s*@\s*(\S+?\.(?:tsx?|css))((?:\s+omit=[\w,-]+)?)/;
const CSS_PROP_RE = /--[A-Za-z0-9_-]+/g;

function readTable(lines, i) {
  let j = i + 1;
  while (j < lines.length && lines[j].trim() === '') j++;
  if (j >= lines.length || !/^\s*\|/.test(lines[j]) || !isDivider(lines[j + 1] || '')) return null;
  const rows = [];
  for (let k = j + 2; k < lines.length && /^\s*\|/.test(lines[k]); k++) {
    rows.push({ cells: cells(lines[k]), line: k + 1 });
  }
  return { header: cells(lines[j]), rows };
}

function findSourceTables(mdxFile) {
  const lines = readFileSync(mdxFile, 'utf8').split('\n');
  const out = [];
  const bad = [];
  let inFence = false;
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*(```|~~~)/.test(lines[i])) { inFence = !inFence; continue; }
    if (inFence) continue;
    if (!/\b(values|const|css)-check:/.test(lines[i])) continue;
    // A marker that parses to nothing would switch its check off without a word.
    const m = lines[i].match(SOURCE_MARKER_RE);
    const table = m && readTable(lines, i);
    if (!m || !table) {
      bad.push({ line: i + 1, detail: m ? 'marker is not followed by a table' : 'marker does not match `<kind>-check: Name @ path.(ts|tsx|css) [omit=a,b]`' });
      continue;
    }
    const omit = new Set((m[4] || '').replace(/\s*omit=/, '').split(',').map((x) => x.trim()).filter(Boolean));
    out.push({ kind: m[1], name: m[2], file: m[3], omit, markerLine: i + 1, ...table });
  }
  return { tables: out, bad };
}

// A key cell → the members it names.
function keyTokens(cell, kind) {
  if (kind === 'css') return cell.match(CSS_PROP_RE) ?? [];
  const ticked = [...cell.matchAll(/`([^`]+)`/g)].map((x) => x[1].trim());
  if (ticked.length) return ticked;
  const plain = cell.replace(/\([^)]*\)/g, '').trim().toLowerCase().replace(/\s+/g, '-');
  return plain ? [plain] : [];
}

// Members of an exported literal-union type, by the type-checker.
function unionMembers(program, checker, abs, typeName) {
  const sf = program.getSourceFile(abs);
  if (!sf) return { error: `source file not found in program: ${relPosix(abs)}` };
  let decl = null;
  ts.forEachChild(sf, (n) => {
    if (ts.isTypeAliasDeclaration(n) && n.name.text === typeName) decl = n;
  });
  if (!decl) return { error: `type "${typeName}" not declared in ${relPosix(abs)}` };
  const type = checker.getTypeAtLocation(decl.name);
  const parts = type.isUnion() ? type.types : [type];
  if (!parts.every((t) => t.isStringLiteral() || t.isNumberLiteral())) {
    return { error: `type "${typeName}" is not a union of string or number literals` };
  }
  return { members: new Set(parts.map((t) => String(t.value))) };
}

// Keys of an exported object literal, or the string items of an exported array.
function constMembers(program, abs, constName) {
  const sf = program.getSourceFile(abs);
  if (!sf) return { error: `source file not found in program: ${relPosix(abs)}` };
  let init = null;
  ts.forEachChild(sf, (n) => {
    if (!ts.isVariableStatement(n)) return;
    for (const d of n.declarationList.declarations) {
      if (ts.isIdentifier(d.name) && d.name.text === constName) init = d.initializer;
    }
  });
  if (!init) return { error: `const "${constName}" not declared in ${relPosix(abs)}` };
  while (init && (ts.isAsExpression(init) || ts.isSatisfiesExpression?.(init) || ts.isParenthesizedExpression(init))) {
    init = init.expression;
  }
  const members = new Set();
  if (ts.isObjectLiteralExpression(init)) {
    for (const p of init.properties) {
      if (p.name && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name))) members.add(p.name.text);
    }
  } else if (ts.isArrayLiteralExpression(init)) {
    for (const e of init.elements) if (ts.isStringLiteral(e)) members.add(e.text);
  } else {
    return { error: `const "${constName}" is not an object or array literal` };
  }
  return { members };
}

// Custom properties a css file declares or reads, across one file, or every file a `dir/*.css` glob names.
function cssMembers(rel) {
  const abs = resolve(ROOT, rel);
  let files = [abs];
  if (rel.includes('*')) {
    const re = new RegExp('^' + basename(rel).replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$');
    const dir = dirname(abs);
    files = existsSync(dir) ? readdirSync(dir).filter((f) => re.test(f)).map((f) => join(dir, f)) : [];
  }
  const members = new Set();
  for (const f of files.filter((x) => existsSync(x))) {
    // Declared (`--x:`) or read (`var(--x`): an override API is a property the
    // component reads and the consumer sets, so it is never declared in the file.
    for (const m of readFileSync(f, 'utf8').matchAll(/(?:(--[A-Za-z0-9_-]+)\s*:|var\(\s*(--[A-Za-z0-9_-]+))/g)) members.add(m[1] ?? m[2]);
  }
  return members.size ? { members } : { error: `no custom property declared or read in ${rel}` };
}

function checkSourceTables(mdxFiles) {
  const found = mdxFiles.map((mdx) => ({ mdx, ...findSourceTables(mdx) }));
  const tables = found.flatMap((f) => f.tables.map((t) => ({ mdx: f.mdx, ...t })));
  const violations = found.flatMap((f) => f.bad.map((b) => ({
    file: relPosix(f.mdx), line: b.line, type: 'marker', prop: 'marker', kind: 'marker-malformed', detail: b.detail,
  })));
  const tsSources = tables.filter((t) => t.kind !== 'css').map((t) => resolve(ROOT, t.file));
  const program = tsSources.length ? buildProgram([...new Set(tsSources)].filter((f) => existsSync(f))) : null;
  const checker = program?.getTypeChecker();

  for (const t of tables) {
    const loc = { file: relPosix(t.mdx), type: t.name };
    const abs = resolve(ROOT, t.file);
    if (t.kind !== 'css' && !existsSync(abs)) {
      violations.push({ ...loc, line: t.markerLine, prop: t.file, kind: 'source-missing', detail: `marker source not found: ${t.file}` });
      continue;
    }
    const src = t.kind === 'values' ? unionMembers(program, checker, abs, t.name)
      : t.kind === 'const' ? constMembers(program, abs, t.name)
        : cssMembers(t.file);
    if (src.error) {
      violations.push({ ...loc, line: t.markerLine, prop: t.name, kind: 'source-unresolved', detail: src.error });
      continue;
    }
    const documented = new Set();
    for (const row of t.rows) {
      for (const key of keyTokens(row.cells[0] ?? '', t.kind)) {
        documented.add(key);
        if (!src.members.has(key)) {
          violations.push({ ...loc, line: row.line, prop: key, kind: `${t.kind}-phantom`,
            detail: `"${key}" is not in ${t.name} (${[...src.members].slice(0, 12).join(', ')}${src.members.size > 12 ? ', …' : ''})` });
        }
      }
    }
    if (t.kind === 'css') continue;
    for (const key of src.members) {
      if (documented.has(key) || t.omit.has(key)) continue;
      violations.push({ ...loc, line: t.markerLine, prop: key, kind: `${t.kind}-undocumented`,
        detail: `${t.name} holds "${key}" but this table has no row for it (add the row, or list it in omit=)` });
    }
  }
  return { count: tables.length, violations };
}

// ── Main ────────────────────────────────────────────────────────────────────

function walk(dir, pred, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const e of readdirSync(dir)) {
    const full = join(dir, e);
    (statSync(full).isDirectory() ? walk(full, pred, acc) : pred(full) && acc.push(full));
  }
  return acc;
}

function main() {
  const args = process.argv.slice(2);
  const jsonMode = args.includes('--json');
  const rootIdx = args.indexOf('--root');
  if (rootIdx !== -1) ROOT = resolve(args[rootIdx + 1]);
  const filesIdx = args.indexOf('--files');
  const explicit = filesIdx !== -1
    ? args.slice(filesIdx + 1).filter((f) => !f.startsWith('--'))
    : null;

  const docsComponents = join(ROOT, 'docs-site', 'content', 'docs', 'components');
  const mdxFiles = explicit
    ? explicit.map((f) => resolve(f)).filter((f) => f.endsWith('.mdx') && existsSync(f))
    : walk(docsComponents, (f) => f.endsWith('.mdx'));

  const exportViolations = checkDocExports(
    explicit
      ? mdxFiles
      : [
          ...walk(join(ROOT, 'docs-site', 'content', 'docs'), (f) => f.endsWith('.mdx')),
          ...walk(join(ROOT, 'components'), (f) => f.endsWith('.mdx')),
          ...walk(join(ROOT, 'stories'), (f) => f.endsWith('.mdx')),
        ],
  );

  // values-check / const-check / css-check tables also live in Storybook MDX and the
  // build-standards and motion docs (#3811).
  const sourceTableMdx = explicit
    ? mdxFiles
    : [
        ...mdxFiles,
        ...walk(join(ROOT, 'components'), (f) => f.endsWith('.mdx')),
        ...walk(join(ROOT, 'docs-site', 'content', 'docs', 'build-standards'), (f) => f.endsWith('.mdx')),
        ...walk(join(ROOT, 'docs-site', 'content', 'docs', 'motion'), (f) => f.endsWith('.mdx')),
      ];
  const sourceTables = checkSourceTables(sourceTableMdx);

  // Gather every marked table first, so we build ONE program over all sources.
  const tablesByFile = [];
  const sourceFiles = new Set();
  const setupErrors = [];
  for (const mdx of mdxFiles) {
    const tables = findMarkedTables(mdx);
    for (const t of tables) {
      const abs = resolve(ROOT, t.file);
      if (!existsSync(abs)) {
        setupErrors.push({ file: relPosix(mdx), line: t.markerLine, msg: `marker source not found: ${t.file}` });
        continue;
      }
      sourceFiles.add(abs);
      tablesByFile.push({ mdx, abs, ...t });
    }
  }

  if (setupErrors.length) {
    for (const e of setupErrors) console.error(`✗ ${e.file}:${e.line} — ${e.msg}`);
    process.exit(2);
  }

  if (tablesByFile.length === 0 && sourceTables.count === 0 && sourceTables.violations.length === 0 && exportViolations.length === 0) {
    const msg = 'lint-component-props: no {/* props-check: … */} (or values-, const-, css-check) markers found — nothing to verify.';
    if (jsonMode) console.log(JSON.stringify({ tables: 0, violations: [] }));
    else console.log(msg + '\n');
    process.exit(0);
  }

  const program = buildProgram([...sourceFiles]);
  const checker = program.getTypeChecker();

  const typeCache = new Map(); // `${abs}#${typeName}` → propsOfType result
  const defaultsCache = new Map(); // abs → Map

  const violations = [...exportViolations, ...sourceTables.violations];
  const markedTables = tablesByFile.length + sourceTables.count;
  const documentedByType = new Map(); // `${abs}#${typeName}` → Set<propName>
  const firstTableForType = new Map(); // same key → the table to report against
  for (const t of tablesByFile) {
    const key = `${t.abs}#${t.typeName}`;
    if (!documentedByType.has(key)) {
      documentedByType.set(key, new Set());
      firstTableForType.set(key, t);
    }
    if (!typeCache.has(key)) typeCache.set(key, propsOfType(program, checker, t.abs, t.typeName));
    const resolved = typeCache.get(key);
    if (resolved.error) {
      console.error(`✗ ${relPosix(t.mdx)}:${t.markerLine} — ${resolved.error}`);
      process.exit(2);
    }
    if (!defaultsCache.has(t.abs)) defaultsCache.set(t.abs, literalDefaults(program, t.abs));
    const defaults = defaultsCache.get(t.abs);
    const props = resolved.map;

    // Column indices from the header (Prop / Type / Default), case-insensitive.
    const hdr = t.header.map((h) => h.toLowerCase());
    const pi = hdr.indexOf('prop');
    const ti = hdr.indexOf('type');
    const di = hdr.indexOf('default');
    if (pi === -1) continue; // not a prop table shape

    for (const row of t.rows) {
      const names = propNames(row.cells[pi] ?? '');
      if (names.length === 0) continue;
      names.forEach((n) => documentedByType.get(key).add(n));
      const loc = { file: relPosix(t.mdx), line: row.line, type: t.typeName };

      // Existence — every documented name must be a real property.
      const missing = names.filter((n) => !props.get(n));
      for (const n of missing) {
        violations.push({ ...loc, prop: n, kind: 'phantom-prop',
          detail: `documented prop "${n}" is not a property of ${t.typeName}` });
      }
      if (missing.length > 0) continue;          // don't type/default-check a bad row
      if (names.length > 1) continue;            // multi-name cell: existence only
      const name = names[0];
      const meta = props.get(name);

      if (ti !== -1 && row.cells[ti] != null) {
        const docType = normType(row.cells[ti]);
        const srcTypes = [...meta.types].map((s) => normType(s)).filter(Boolean);
        // docType === '' ⇒ function/uncomparable → skip. No src types ⇒ skip.
        if (docType !== '' && srcTypes.length > 0 && !srcTypes.includes(docType)) {
          // Fallback only: a trailing curation note is allowed when what remains
          // matches source EXACTLY. Anything else is reported against the cell as
          // written, never against the stripped form (#1916).
          const bare = normType(row.cells[ti], { stripNote: true });
          if (bare === docType || !srcTypes.includes(bare)) {
            violations.push({ ...loc, prop: name, kind: 'type-mismatch',
              detail: `type documented as "${docType}", source is ${srcTypes.map((s) => `"${s}"`).join(' | ')}` });
          }
        }
      }

      if (di !== -1 && row.cells[di] != null) {
        const docDefault = normDefault(row.cells[di]);
        const srcDefault = defaults.get(name) ?? null;
        if (docDefault !== null && srcDefault !== null && docDefault !== srcDefault) {
          violations.push({ ...loc, prop: name, kind: 'default-mismatch',
            detail: `default documented as "${docDefault}", source is "${srcDefault}"` });
        }
      }
    }
  }

  // ── Coverage: every own-declared prop appears in SOME table for its type ────
  //
  // Keyed on type, not table. One props type is often curated into several
  // tables on a page (Button / LinkButton / IconButton are three views of
  // `ButtonProps`), and a prop documented in any one of them is documented.
  // Reported against the FIRST marker for that type, which is where an author
  // adding the missing row will start.
  for (const [key, seen] of documentedByType) {
    const t = firstTableForType.get(key);
    const own = typeCache.get(key)?.own;
    if (!own || own.size === 0) continue;
    const undocumented = [...own].filter(
      (p) => !seen.has(p) && !PASSTHROUGH_PROPS.has(p) && !t.omit.has(p),
    );
    for (const p of undocumented) {
      violations.push({
        file: relPosix(t.mdx), line: t.markerLine, type: t.typeName, prop: p,
        kind: 'undocumented-prop',
        detail: `${t.typeName} declares "${p}" but no marked table on this page documents it`,
      });
    }
  }

  if (jsonMode) {
    console.log(JSON.stringify({ tables: markedTables, violations }, null, 2));
    process.exit(violations.length > 0 ? 1 : 0);
  }

  if (violations.length === 0) {
    console.log(
      `lint-component-props: clean — ${markedTables} marked table(s) verified against source, 0 drift; docs names all real exports\n`,
    );
    process.exit(0);
  }

  console.log(`\nlint-component-props: ${violations.length} prop-table drift(s)\n`);
  const byFile = {};
  for (const v of violations) (byFile[v.file] ||= []).push(v);
  for (const [f, vs] of Object.entries(byFile)) {
    console.log(`  ${f}`);
    for (const v of vs.sort((a, b) => a.line - b.line)) {
      console.log(`    ${v.line}: \x1b[31m${v.prop}\x1b[0m [${v.type}] — ${v.detail}  \x1b[2m[${v.kind}]\x1b[0m`);
    }
  }
  console.log(
    '\n  A documented prop must match the component source. Fix the table against\n' +
    '  the .tsx, or drop the prop from the table if it no longer exists.\n' +
    '  [absent-export]: a docs sample/table names a component the package does not\n' +
    '  export. Use the real export, or mark it planned/consumer-side in prose.\n',
  );
  process.exit(1);
}

main();
