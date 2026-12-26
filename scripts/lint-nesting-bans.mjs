#!/usr/bin/env node
/**
 * Nesting-ban lint (#1765) — the documented "Don't nest …" rules, enforced.
 *
 * Two checks, one rule table (RULES below):
 *
 *  1. JSX check — a banned nesting in this repo's own `.tsx` (components,
 *     stories, blueprints, patterns) fails. A rule is `{ outer, inner }`: an
 *     `<inner>` anywhere below an `<outer>` in one JSX tree. Ancestors reset at
 *     a function boundary, so a component defined inside another's children is
 *     not read as nested.
 *
 *  2. Doc coverage — every line in the docs that says "Don't nest" / "never
 *     nests" must be claimed by exactly one rule here (`doc` + `phrase`) or by
 *     an OUT_OF_SCOPE entry. A new ban cannot land in prose and be enforced
 *     nowhere. A stale claim (the doc line is gone) fails too.
 *
 * OUT OF SCOPE for lint (recorded, not assumed covered) — judgement calls a
 * static pass cannot make: Accordion / CardList "deeply" (a depth limit, one
 * level is fine), Sheet "visually" (stacking is a runtime behaviour), Tooltip
 * "interactive content" (the trigger is the child; the content is a prop),
 * TabBar in a tab panel (panel membership is runtime), ActivityTimeline entry
 * contents (a `content` prop, not JSX nesting). See OUT_OF_SCOPE.
 *
 * Consumers: this script lives in BDS and reads BDS source. A consumer repo
 * cannot run it as-is; sharing the rule table as a config is a follow-up.
 *
 * Usage: node scripts/lint-nesting-bans.mjs [--root <repo root>]
 * Exits non-zero on any violation or coverage gap.
 */
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ts = require('typescript');

const rootArg = process.argv.indexOf('--root');
const ROOT = rootArg > -1 ? process.argv[rootArg + 1] : '.';

/** Enforced rules. `doc` is the docs file (repo-relative), `phrase` a substring
 *  of the ban's line in it — the coverage check matches on both. */
export const RULES = [
  { outer: 'Page', inner: 'Page', doc: 'docs-site/content/docs/components/page.mdx', phrase: "Don't nest Page inside Page" },
  { outer: 'DataSection', inner: 'DataSection', doc: 'docs-site/content/docs/components/data-section.mdx', phrase: "Don't nest DataSection inside DataSection" },
  { outer: 'Field', inner: 'Field', doc: 'docs-site/content/docs/components/field.mdx', phrase: "Don't nest Fields" },
  { outer: 'FieldGrid', inner: 'FieldGrid', doc: 'docs-site/content/docs/components/field-grid.mdx', phrase: "Don't nest FieldGrids" },
  { outer: 'Modal', inner: 'Modal', doc: 'docs-site/content/docs/components/modal.mdx', phrase: "Don't nest Modals" },
  { outer: 'SubNavigation', inner: 'SubNavigation', doc: 'docs-site/content/docs/components/sub-navigation.mdx', phrase: "Don't nest SubNavigation inside SubNavigation" },
  { outer: 'SubNavigation', inner: 'SubNavigation', doc: 'components/ui/SubNavigation/SubNavigation.mdx', phrase: "Don't nest SubNavigation inside SubNavigation" },
  { outer: 'PageContent', inner: 'SubNavigation', doc: 'components/ui/SubNavigation/SubNavigation.mdx', phrase: "Don't nest SubNavigation inside `PageContent`" },
];

/** Documented bans a static pass cannot judge — each needs a reason. */
export const OUT_OF_SCOPE = [
  { doc: 'docs-site/content/docs/components/accordion.mdx', phrase: "Don't nest Accordions deeply", why: 'depth limit (one level is fine)' },
  { doc: 'docs-site/content/docs/components/card-list.mdx', phrase: "Don't nest CardLists deeply", why: 'depth limit (one level is fine)' },
  { doc: 'docs-site/content/docs/components/sheet.mdx', phrase: "Don't nest Sheets visually", why: 'visual stacking is runtime behaviour' },
  { doc: 'docs-site/content/docs/components/tooltip.mdx', phrase: "Don't nest interactive content in a Tooltip", why: 'the trigger is the child; content is a prop' },
  { doc: 'docs-site/content/docs/build-standards/page-archetypes/profile.mdx', phrase: "Don't nest a `TabBar` inside a tab panel", why: 'tab-panel membership is runtime' },
  { doc: 'docs-site/content/docs/build-standards/page-archetypes/section-hub.mdx', phrase: "Don't nest a second `TabBar` under the header tabs", why: 'header tabs are a PageHeader prop, not JSX nesting' },
  { doc: 'docs-site/content/docs/build-standards/page-chrome-placement.mdx', phrase: 'tabs never nest inside tabs', why: 'tab-panel membership is runtime' },
  { doc: 'docs-site/content/docs/build-standards/status-and-events.mdx', phrase: 'never nests a list component', why: 'entry content is a prop, not JSX nesting' },
  { doc: 'docs-site/content/docs/components/activity-timeline.mdx', phrase: 'an entry never nests a list', why: 'cross-reference to status-and-events (entry content is a prop)' },
  { doc: 'docs-site/content/docs/components/status-list.mdx', phrase: 'It never nests inside an `ActivityTimeline` entry', why: 'cross-reference to status-and-events (entry content is a prop)' },
];

/** Violations that predate this gate (#1765 — "surface them first, fix in a
 *  separate PR"). A ratchet: the count may only fall, and a stale entry fails. */
export const BASELINE = [
  {
    file: 'components/ui/DataSection/DataSection.stories.tsx',
    outer: 'DataSection',
    inner: 'DataSection',
    count: 2,
    why: 'the Nested story shows two child sections under an h2 parent, which data-section.mdx:152 forbids — doc and story disagree; resolve which is canon',
  },
];

const BAN_LINE = /don['’]t nest|never nests?\b|tabs never nest/i;

function walk(dir, exts, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist' || name === 'storybook-static' || name.startsWith('.')) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, exts, out);
    else if (exts.some((e) => name.endsWith(e))) out.push(p);
  }
  return out;
}

function tagName(node) {
  const el = ts.isJsxElement(node) ? node.openingElement : node;
  return el.tagName.getText();
}

/** Violations in one source string: [{ rule, line }]. */
export function findViolations(source, fileName = 'x.tsx') {
  const sf = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found = [];
  const visit = (node, ancestors) => {
    if (ts.isFunctionLike(node)) ancestors = [];
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const name = tagName(node);
      for (const rule of RULES) {
        if (rule.inner === name && ancestors.includes(rule.outer)) {
          const { line } = sf.getLineAndCharacterOfPosition(node.getStart());
          found.push({ rule, line: line + 1 });
        }
      }
      if (ts.isJsxElement(node)) ancestors = [...ancestors, name];
    }
    ts.forEachChild(node, (c) => visit(c, ancestors));
  };
  visit(sf, []);
  return found;
}

/** Doc lines that state a nesting ban: [{ doc, text, line }]. */
function docBans() {
  const files = [
    ...walk(join(ROOT, 'docs-site/content/docs'), ['.mdx']),
    ...walk(join(ROOT, 'components'), ['.mdx']),
  ];
  const bans = [];
  for (const f of files) {
    readFileSync(f, 'utf8').split('\n').forEach((text, i) => {
      if (BAN_LINE.test(text)) bans.push({ doc: relative(ROOT, f), text, line: i + 1 });
    });
  }
  return bans;
}

function main() {
  const problems = [];

  // 1. JSX nesting.
  const tsxFiles = walk(join(ROOT, 'components'), ['.tsx']);
  const seen = new Map();
  for (const f of tsxFiles) {
    for (const { rule, line } of findViolations(readFileSync(f, 'utf8'), f)) {
      const file = relative(ROOT, f);
      const key = `${file}|${rule.outer}|${rule.inner}`;
      const base = BASELINE.find((b) => `${b.file}|${b.outer}|${b.inner}` === key);
      if (base) {
        seen.set(key, (seen.get(key) ?? 0) + 1);
        continue;
      }
      problems.push(`${file}:${line} — <${rule.inner}> inside <${rule.outer}> (${rule.doc})`);
    }
  }
  for (const b of BASELINE) {
    const n = seen.get(`${b.file}|${b.outer}|${b.inner}`) ?? 0;
    if (n !== b.count) {
      problems.push(`${b.file} — baseline expects ${b.count} <${b.inner}> in <${b.outer}>, found ${n}; update BASELINE (the count may only fall)`);
    }
  }

  // 2. Doc coverage, both directions.
  const bans = docBans();
  const claims = [...RULES.map((r) => ({ ...r, kind: 'rule' })), ...OUT_OF_SCOPE.map((r) => ({ ...r, kind: 'out-of-scope' }))];
  for (const b of bans) {
    if (!claims.some((c) => c.doc === b.doc && b.text.includes(c.phrase))) {
      problems.push(`${b.doc}:${b.line} — documented nesting ban has no rule or OUT_OF_SCOPE entry in scripts/lint-nesting-bans.mjs: ${b.text.trim().slice(0, 100)}`);
    }
  }
  for (const c of claims) {
    if (!bans.some((b) => b.doc === c.doc && b.text.includes(c.phrase))) {
      problems.push(`${c.doc} — rule claims a ban that is no longer documented: "${c.phrase}"`);
    }
  }

  console.log('\nNesting-ban lint');
  console.log('════════════════════════════════════════════════════════════');
  if (problems.length === 0) {
    console.log(`✓ ${RULES.length} rules enforced over ${tsxFiles.length} .tsx files; ${bans.length} documented bans all claimed (${OUT_OF_SCOPE.length} out of scope); ${BASELINE.length} baselined violation(s).\n`);
    return 0;
  }
  console.log(`✗ ${problems.length} problem(s):\n`);
  for (const p of problems) console.log(`  ${p}`);
  console.log('');
  return 1;
}

import { fileURLToPath } from 'node:url';
if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main());
