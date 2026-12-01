#!/usr/bin/env node

/**
 * Storybook Page Recipe Linter (ADR-007)
 *
 * Validates every components/ui/(asterisk)/(asterisk).mdx file against the recipe
 * defined in docs/adrs/ADR-007-storybook-page-recipe.md. Reports violations
 * grouped by severity.
 *
 * Phase 1 (now): informational — exits 0 even with violations so CI stays
 * green during the migration window. The output tells authors which pages
 * still need work and is the success metric for Phase 3 batch migration.
 *
 * Phase 3+: re-wire to exit 1 on violations, gate pre-commit + CI.
 *
 * Usage:
 *   node scripts/lint-storybook-recipe.js               # full report
 *   node scripts/lint-storybook-recipe.js --conforming  # list files that pass
 *   node scripts/lint-storybook-recipe.js --json        # machine-readable
 *   node scripts/lint-storybook-recipe.js --enforce     # exit 1 on violations
 *
 * Exit codes:
 *   0 — recipe report printed (default; --enforce changes this)
 *   1 — fatal error (file not found, glob mismatch) OR violations under --enforce
 */

const fs = require('fs');
const path = require('path');

// ---------------------------------------------------------------------------
// Recipe (mirror of ADR-007, Acceptance Criteria 1-9)
// ---------------------------------------------------------------------------

// Required H2 sections in order. The first slot accepts either `## Default`
// (canonical, 2026-05-18 amendment to ADR-007) OR `## Playground` (legacy,
// grandfathered on files predating the amendment). See:
//   - docs/adrs/ADR-007-storybook-page-recipe.md#amendments
//   - docs/adrs/ADR-010-storybook-axes-of-information.md (§3 amendment)
// All sections marked requiresCanvas:true must contain at least one `<Canvas>`
// in their body (including H3 sub-sections). `## Props` uses `<ArgTypes>` not
// `<Canvas>`; excluded from the canvas check.
const REQUIRED_SECTION_SPECS = [
  { names: ['## Default', '## Playground'], canonical: '## Default', requiresCanvas: true },
  { names: ['## Props'], canonical: '## Props', requiresCanvas: false },
];

// `## Variants` and `## Patterns` are conditionally required — present only
// when the component ships the matching story class:
//   - `## Variants` — present iff ≥1 Q3 semantic-variant story exists. A
//     single-appearance component (fixed glyph, one visual state — e.g.
//     CloseButton) omits it entirely; never contrive a variant to fill it.
//   - `## Patterns` — present iff a Q4 (irreducible composition) or Q5
//     (play-only) story exists per ADR-010.
// When present each must contain a `<Canvas>`; when absent it produces no
// violation. The canonical order (Default → Variants → Patterns → Props) is
// still enforced for whichever conditional sections are present.
// See #608 (Patterns) and #1328 (Variants) for the matrix-vs-recipe
// reconciliation.
const CONDITIONAL_SECTIONS_WITH_CANVAS = ['## Variants', '## Patterns'];

// Optional sections must, if present, follow `## Props` in this order.
const OPTIONAL_SECTIONS_AFTER_PROPS = ['## CSS Override API', '## Notes'];

// Banned section headings — these belong on docs-site, not in Storybook.
const BANNED_SECTIONS = [
  '## Usage',
  '## When to use',
  '## When NOT to use',
  '## When not to use',
  '## Source attribution',
  '## Tokens',
];

// ---------------------------------------------------------------------------
// CLI flags
// ---------------------------------------------------------------------------

const args = process.argv.slice(2);
const FLAG_CONFORMING = args.includes('--conforming');
const FLAG_JSON = args.includes('--json');
const FLAG_ENFORCE = args.includes('--enforce');

// ---------------------------------------------------------------------------
// File discovery
// ---------------------------------------------------------------------------

const REPO_ROOT = path.resolve(__dirname, '..');
const COMPONENTS_DIR = path.join(REPO_ROOT, 'components', 'ui');

// Page-archetype docs, not component docs: their MDX stem must equal the dir
// (RAG slugs on the stem, #2576) but the component recipe does not apply.
const NON_COMPONENT_MDX_DIRS = new Set(['ReadModePage']);

function findComponentMdx() {
  const dirs = fs.readdirSync(COMPONENTS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !NON_COMPONENT_MDX_DIRS.has(entry.name))
    .map((entry) => entry.name);

  const out = [];
  for (const dir of dirs) {
    const mdx = path.join(COMPONENTS_DIR, dir, `${dir}.mdx`);
    if (fs.existsSync(mdx)) out.push(mdx);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Story-reference coupling (brik-bds#2129)
// ---------------------------------------------------------------------------

/**
 * Named story exports declared in a `*.stories.tsx` source. Capitalised only:
 * `export const meta` is the CSF meta, not a story.
 * @param {string} storiesContent
 * @returns {Set<string>}
 */
function collectStoryExports(storiesContent) {
  const names = new Set();
  const re = /^export const ([A-Z][A-Za-z0-9_]*)\b/gm;
  let m;
  while ((m = re.exec(storiesContent)) !== null) names.add(m[1]);
  return names;
}

/**
 * Every `Stories.<Name>` member reference in MDX that resolves to no export in
 * `exportNames`. Keyed on the member access itself, so it covers every form —
 * `<Canvas of={Stories.X}>`, `<Story of={Stories.X}>`, `{Stories.X.args}` —
 * not just Canvas, which is how the #2118 removal slipped past a Canvas-only
 * check into #2126. `<Meta of={Stories} />` names the namespace (no `.member`)
 * and never matches.
 * @param {string} mdxContent
 * @param {Set<string>} exportNames
 * @param {string} componentName
 * @returns {Array<{rule: string, message: string, line: number}>}
 */
function findStoryRefViolations(mdxContent, exportNames, componentName) {
  const violations = [];
  const refRe = /\bStories\.([A-Z][A-Za-z0-9_]*)/g;
  let m;
  while ((m = refRe.exec(mdxContent)) !== null) {
    const ref = m[1];
    if (exportNames.has(ref)) continue;
    // Approximate the line by counting newlines up to the match index.
    const line = mdxContent.slice(0, m.index).split('\n').length;
    violations.push({
      rule: 'story-ref-missing',
      message: `\`Stories.${ref}\` references no matching export in ${componentName}.stories.tsx`,
      line,
    });
  }
  return violations;
}

/**
 * A heading is banned when it equals a banned heading or extends one with more
 * words — `## When to use it` is still `## When to use` (#2040).
 * @param {Array<{text: string, line: number}>} h2s
 * @returns {Array<{rule: string, message: string, line: number}>}
 */
function findBannedSectionViolations(h2s) {
  const violations = [];
  for (const h of h2s) {
    const text = h.text.toLowerCase();
    const banned = BANNED_SECTIONS.find((b) => {
      const bl = b.toLowerCase();
      return text === bl || text.startsWith(`${bl} `);
    });
    if (banned) {
      violations.push({
        rule: 'banned-section',
        message: `\`${h.text}\` matches banned \`${banned}\` — narrative belongs on design.brikdesigns.com (linked via ComponentLinks)`,
        line: h.line,
      });
    }
  }
  return violations;
}

// ---------------------------------------------------------------------------
// Per-file lint
// ---------------------------------------------------------------------------

/** @returns {{file: string, violations: Array<{rule: string, message: string, line?: number}>}} */
function lintFile(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split('\n');
  const violations = [];

  // Find headings and dividers
  const headings = [];
  const dividers = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^#{1,6} /.test(line)) {
      const level = line.match(/^(#{1,6}) /)[1].length;
      headings.push({ level, text: line.trim(), line: i + 1 });
    }
    if (/^---\s*$/.test(line)) dividers.push(i + 1);
  }

  // Rule: no `---` dividers
  for (const ln of dividers) {
    violations.push({
      rule: 'no-dividers',
      message: '`---` divider — banned by recipe; H2 spacing already provides section breaks',
      line: ln,
    });
  }

  // Rule: file has Meta block
  if (!/<Meta of=\{Stories\}\s*\/>/.test(content)) {
    violations.push({
      rule: 'meta-block',
      message: 'Missing `<Meta of={Stories} />` — must appear before the H1',
    });
  }

  // Rule: H1 exists, exactly one
  const h1s = headings.filter((h) => h.level === 1);
  if (h1s.length === 0) {
    violations.push({ rule: 'h1-required', message: 'No H1 — every page must start with `# {Component name}`' });
  } else if (h1s.length > 1) {
    violations.push({
      rule: 'h1-single',
      message: `${h1s.length} H1 headings — only one per page`,
      line: h1s[1].line,
    });
  }

  // Rule: ComponentLinks block present after H1 (anywhere in the file, since we
  // can't easily check positional order without a real MDX parser)
  if (!/<ComponentLinks\b/.test(content)) {
    violations.push({
      rule: 'component-links',
      message: 'Missing `<ComponentLinks slug="..." />` block — required after the H1 per ADR-007',
    });
  }

  // Rule: required H2 sections, in order
  const h2s = headings.filter((h) => h.level === 2);
  const h2Texts = h2s.map((h) => h.text);

  // For each required spec, find which (if any) of its accepted names is present.
  // matchedSections is parallel to REQUIRED_SECTION_SPECS — entries are either
  // {spec, h2Index, h2Text} or null when no accepted name is present.
  const matchedSections = REQUIRED_SECTION_SPECS.map((spec) => {
    for (const name of spec.names) {
      const idx = h2Texts.indexOf(name);
      if (idx !== -1) return { spec, h2Index: idx, h2Text: name };
    }
    return null;
  });

  REQUIRED_SECTION_SPECS.forEach((spec, i) => {
    if (matchedSections[i] === null) {
      const label = spec.names.length === 1
        ? `\`${spec.canonical}\``
        : `\`${spec.canonical}\` (or legacy \`${spec.names.filter((n) => n !== spec.canonical).join('`, `')}\`)`;
      violations.push({
        rule: 'missing-required-section',
        message: `Missing required section: ${label}`,
      });
    }
  });

  // Required sections are in order (when all present)
  const presentIndices = matchedSections.filter((m) => m !== null).map((m) => m.h2Index);
  const isOrdered = presentIndices.every((idx, i) => i === 0 || idx > presentIndices[i - 1]);
  if (!isOrdered) {
    const expected = REQUIRED_SECTION_SPECS.map((s) => s.canonical).join(' → ');
    violations.push({
      rule: 'required-section-order',
      message: `Required sections are out of order. Expected: ${expected}`,
    });
  }

  // Index of the first required section (`## Default`, or legacy `## Playground`),
  // used to position the conditional `## Variants` section.
  const firstSectionIdx = ['## Default', '## Playground']
    .map((name) => h2Texts.indexOf(name))
    .find((idx) => idx !== -1) ?? -1;

  // Rule: `## Variants`, if present, sits between the first section and Props.
  // Variants is conditional (#1328) — a single-appearance component omits it —
  // but when authored it keeps its canonical slot.
  const variantsIdx = h2Texts.indexOf('## Variants');
  const propsIdxForConditional = h2Texts.indexOf('## Props');
  if (variantsIdx !== -1) {
    if (firstSectionIdx !== -1 && variantsIdx < firstSectionIdx) {
      violations.push({
        rule: 'variants-section-order',
        message: '`## Variants` must appear after `## Default`',
        line: h2s[variantsIdx].line,
      });
    }
    if (propsIdxForConditional !== -1 && variantsIdx > propsIdxForConditional) {
      violations.push({
        rule: 'variants-section-order',
        message: '`## Variants` must appear before `## Props`',
        line: h2s[variantsIdx].line,
      });
    }
  }

  // Rule: `## Patterns`, if present, sits between Variants and Props
  const patternsIdx = h2Texts.indexOf('## Patterns');
  const propsIdxForPatterns = propsIdxForConditional;
  if (patternsIdx !== -1) {
    if (variantsIdx !== -1 && patternsIdx < variantsIdx) {
      violations.push({
        rule: 'patterns-section-order',
        message: '`## Patterns` must appear after `## Variants`',
        line: h2s[patternsIdx].line,
      });
    }
    if (propsIdxForPatterns !== -1 && patternsIdx > propsIdxForPatterns) {
      violations.push({
        rule: 'patterns-section-order',
        message: '`## Patterns` must appear before `## Props`',
        line: h2s[patternsIdx].line,
      });
    }
  }

  // Rule: optional sections appear AFTER `## Props`
  const propsIdx = h2Texts.indexOf('## Props');
  if (propsIdx !== -1) {
    for (const opt of OPTIONAL_SECTIONS_AFTER_PROPS) {
      const optIdx = h2Texts.indexOf(opt);
      if (optIdx !== -1 && optIdx < propsIdx) {
        violations.push({
          rule: 'optional-section-position',
          message: `\`${opt}\` must appear after \`## Props\``,
          line: h2s[optIdx].line,
        });
      }
    }
  }

  // Rule: banned sections
  violations.push(...findBannedSectionViolations(h2s));

  // Rule: no skipped heading levels (H1 → H3 jump)
  let lastLevel = 0;
  for (const h of headings) {
    if (h.level > lastLevel + 1 && lastLevel !== 0) {
      violations.push({
        rule: 'heading-skip',
        message: `Heading level skip: H${lastLevel} → H${h.level} at "${h.text}". Always step by one.`,
        line: h.line,
      });
    }
    lastLevel = h.level;
  }

  // Rule: required H2 sections must contain at least one `<Canvas` reference.
  // Slices the file by H2 boundaries so a Canvas under a `### Sub-variant` H3
  // counts toward its parent `## Variants` H2. Props is excluded — it uses
  // `<ArgTypes>` not `<Canvas>`.
  const h2Lines = h2s.map((h) => h.line);
  function bodyOfH2(h2Line) {
    // h2Line is 1-indexed; section spans from the line after the H2 to the line
    // before the next H2 (or EOF).
    const startIdx = h2Line; // skip the H2 line itself (lines is 0-indexed, h2Line is 1-indexed → next line = h2Line)
    const nextH2Line = h2Lines.find((l) => l > h2Line);
    const endIdxExclusive = nextH2Line ? nextH2Line - 1 : lines.length;
    return lines.slice(startIdx, endIdxExclusive).join('\n');
  }

  // Canvas requirement: walk required specs (using whichever alias matched)
  // plus the conditional Patterns section.
  const canvasTargets = [
    ...matchedSections
      .filter((m) => m !== null && m.spec.requiresCanvas)
      .map((m) => ({ text: m.h2Text, isRequired: true })),
    ...CONDITIONAL_SECTIONS_WITH_CANVAS.map((name) => ({ text: name, isRequired: false })),
  ];

  for (const target of canvasTargets) {
    const h2 = h2s.find((h) => h.text === target.text);
    if (!h2) continue; // required: already flagged by missing-required-section; conditional: absent is OK
    const body = bodyOfH2(h2.line);
    if (!/<Canvas\b/.test(body)) {
      violations.push({
        rule: 'missing-canvas',
        message: `\`${target.text}\` has no \`<Canvas>\` block. ${target.isRequired ? 'Required sections' : 'Sections present in the file'} must demo at least one story.`,
        line: h2.line,
      });
    }
  }

  // Rule: every `Stories.<Name>` reference in the MDX must resolve to a real
  // export in the sibling `*.stories.tsx`. Catches a story export removed or
  // renamed while the doc still points at it — the #2118 → #2126 breakage,
  // where dropping `Controlled` / `StatTiles` left dangling refs that turned
  // this check red on main. See collectStoryExports / findStoryRefViolations
  // for why it covers every reference form, not just `<Canvas of=…>`.
  const componentDir = path.dirname(filePath);
  const componentName = path.basename(componentDir);
  const storiesPath = path.join(componentDir, `${componentName}.stories.tsx`);
  if (fs.existsSync(storiesPath)) {
    const exportNames = collectStoryExports(fs.readFileSync(storiesPath, 'utf8'));
    violations.push(...findStoryRefViolations(content, exportNames, componentName));
  }

  return {
    file: path.relative(REPO_ROOT, filePath),
    violations,
  };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

function main() {
  const files = findComponentMdx();
  if (files.length === 0) {
    console.error(`No component MDX files found under ${COMPONENTS_DIR}`);
    process.exit(1);
  }

  const results = files.map(lintFile);
  const conforming = results.filter((r) => r.violations.length === 0);
  const violating = results.filter((r) => r.violations.length > 0);

  if (FLAG_JSON) {
    console.log(JSON.stringify({
      total: results.length,
      conforming: conforming.length,
      violating: violating.length,
      results,
    }, null, 2));
    process.exit(FLAG_ENFORCE && violating.length > 0 ? 1 : 0);
  }

  // Human report
  console.log(`\nADR-007 Storybook page recipe lint`);
  console.log(`════════════════════════════════════════════════════════════`);
  console.log(`Total component MDX pages: ${results.length}`);
  console.log(`Conforming:                ${conforming.length}`);
  console.log(`Violating:                 ${violating.length}\n`);

  if (FLAG_CONFORMING) {
    if (conforming.length === 0) {
      console.log('(No pages conform yet — Phase 2 lands the first one.)\n');
    } else {
      console.log('Conforming files:');
      for (const r of conforming) console.log(`  ✓ ${r.file}`);
      console.log('');
    }
    process.exit(0);
  }

  // Summarize violations by rule across the whole codebase
  const byRule = new Map();
  for (const r of violating) {
    for (const v of r.violations) {
      byRule.set(v.rule, (byRule.get(v.rule) || 0) + 1);
    }
  }
  if (byRule.size > 0) {
    console.log('Violations by rule:');
    const sortedRules = Array.from(byRule.entries()).sort((a, b) => b[1] - a[1]);
    for (const [rule, count] of sortedRules) {
      console.log(`  ${String(count).padStart(4)}× ${rule}`);
    }
    console.log('');
  }

  // Per-file detail (capped)
  const SHOW_PER_FILE = 10;
  if (violating.length > 0) {
    const shown = violating.slice(0, SHOW_PER_FILE);
    console.log(`Per-file details (first ${shown.length} of ${violating.length}):`);
    for (const r of shown) {
      console.log(`\n  ${r.file}`);
      for (const v of r.violations) {
        const loc = v.line ? `:${v.line}` : '';
        console.log(`    [${v.rule}]${loc} ${v.message}`);
      }
    }
    console.log('');
    if (violating.length > SHOW_PER_FILE) {
      console.log(`(${violating.length - SHOW_PER_FILE} more files with violations — re-run with --json for full output.)\n`);
    }
  }

  if (FLAG_ENFORCE && violating.length > 0) {
    console.log('--enforce: violations detected, exiting 1');
    process.exit(1);
  }
  process.exit(0);
}

// Pure helpers are exported for the contract test; main() runs only as a CLI.
module.exports = { collectStoryExports, findStoryRefViolations, findBannedSectionViolations };

if (require.main === module) main();
