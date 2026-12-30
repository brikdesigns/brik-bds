#!/usr/bin/env node

/**
 * BDS Full Validation Suite
 *
 * Runs all checks in sequence and reports pass/fail for each.
 * Used by pre-push hook and manual validation.
 *
 * Usage:
 *   node scripts/validate-all.js
 *   npm run validate:full
 */

const { execSync } = require('child_process');

const RED = '\x1b[31m';
const GREEN = '\x1b[32m';
const YELLOW = '\x1b[33m';
const DIM = '\x1b[2m';
const NC = '\x1b[0m';

const steps = [
  { name: 'Token Lint', cmd: 'node scripts/lint-tokens.js --errors-only' },
  { name: 'JSDoc Lint', cmd: 'node scripts/lint-jsdoc.js' },
  { name: 'Grid Audit', cmd: 'node scripts/audit-grid.js --summary' },

  // Every Brand Kit override of a generated token must carry a comment saying
  // why. A typo and a brand decision are indistinguishable in the diff without
  // one — #1686 survived four months that way. brik-bds#1689.
  { name: 'Theme Divergence', cmd: 'node scripts/lint-theme-divergence.mjs' },
  { name: 'Blueprint Library', cmd: 'node scripts/validate-blueprints.mjs' },

  // Steps that lived only in the old `npm run validate` chain, which nothing ran.
  // Moved here so this is the one local runner (brik-bds#3858). Most are also
  // CI gates (tokens-gate, components-gate, docs-gate, cascade-contract-check);
  // citation sweep, blueprint naming and hand-rolled sections had no PR gate.
  { name: 'Citation Sweep',       cmd: 'node scripts/test-citation-sweep.mjs' },
  { name: 'Token Self-Reference', cmd: 'node scripts/lint-token-self-reference.mjs' },
  { name: 'Token Tiers',          cmd: 'node scripts/lint-token-tiers.mjs' },
  { name: 'Cascade Contract',     cmd: 'node scripts/cascade-contract-check.mjs --format md docs-site/app/global.css' },
  { name: 'Astro Stories',        cmd: 'node scripts/render-astro-blueprints.mjs --check' },
  { name: 'Blueprint Naming',     cmd: 'node scripts/lint-blueprint-naming.mjs' },
  { name: 'Hand-rolled Sections', cmd: 'node scripts/lint-hand-rolled-sections.mjs' },
  { name: 'Hand-rolled (Astro)',  cmd: 'node scripts/lint-hand-rolled-sections.mjs --root content-system/blueprints/astro --skip-rule style-block' },
  { name: 'Atmosphere Tokens',    cmd: 'node scripts/lint-atmosphere-tokens.mjs' },
  { name: 'Retired Values',       cmd: 'node scripts/lint-retired-values.mjs' },
  { name: 'BCS Vocab',        cmd: 'node scripts/bcs-vocab-check.mjs' },
  { name: 'Cascade Vocab',    cmd: 'node scripts/token-cascade-vocab-check.mjs' },
  { name: 'Inline var()',     cmd: 'node scripts/lint-inline-var.mjs' },
  // Canonical-check requires dist/tokens.css. Ensure it's built before scanning.
  // The build is fast (~1s) and idempotent, so re-running has near-zero cost.
  { name: 'Canonical Tokens', cmd: 'npm run build:dist-tokens >/dev/null && npm run canonical-check' },
  { name: 'Component Axes',  cmd: 'npm run typegen:axes:check' },
  { name: 'TypeScript', cmd: 'npm run typecheck' },
  { name: 'Storybook Build', cmd: 'npm run build-storybook' },
  // Must run AFTER the Storybook build — it validates docs cross-links + story
  // IDs against storybook-static/index.json (the build's own output).
  { name: 'Doc Links', cmd: 'node scripts/lint-doc-links.js' },
  // Validates token NAMES documented in MDX code blocks + tables against the
  // canonical registry. Self-builds dist/tokens.css if absent (already built
  // above by Canonical Tokens), so ordering here is not load-bearing.
  { name: 'MDX Tokens', cmd: 'node scripts/lint-mdx-tokens.mjs' },
  // Enforces the heading hard rule (no em dash / backtick / parenthetical /
  // slash / arrow in an ##/### heading or frontmatter title) over content/docs.
  // Pure MDX text read — no build, ordering not load-bearing.
  { name: 'MDX Headings', cmd: 'node scripts/lint-mdx-headings.mjs' },
  // A component deprecated at the component level (@deprecated on its export, or
  // a Deprecated/ Storybook title) must carry a deprecation callout on its docs
  // page. Reads component .tsx + MDX; no build, ordering not load-bearing.
  { name: 'MDX Deprecations', cmd: 'node scripts/lint-mdx-deprecations.mjs' },
  // Verifies hand-curated component prop tables (docs-site) against the TS
  // source for any table carrying a {/* props-check: … */} marker. Opt-in, so
  // ordering is not load-bearing.
  { name: 'Component Props', cmd: 'node scripts/lint-component-props.mjs' },
  // Every PUBLIC component export (index.ts re-export) must be referenced in
  // its sibling MDX page. Reads index.ts + .tsx + MDX; no build, ordering not
  // load-bearing. Exempts wip/!manifest placeholders, Tools/ dev utilities,
  // and Foundation galleries. Shipped with an empty violation set (#1495).
  { name: 'MDX Coverage', cmd: 'node scripts/lint-mdx-coverage.mjs' },
  { name: 'Nesting Bans', cmd: 'node scripts/lint-nesting-bans.mjs' },

  // Every bash test below must unset the inherited git environment. A test run
  // from a hook gets GIT_DIR exported, and GIT_DIR beats directory discovery, so
  // its fixture `git` calls drive the LIVE repo — #1539 pushed fixture refs to
  // origin that way. This list keeps growing; the requirement was unenforced.
  // Static read only: the gate must never run the tests it inspects. #1548.
  { name: 'Test Git Env (scripts/__tests__)', cmd: 'node scripts/lint-test-git-env.mjs scripts/__tests__' },
  // Canonical tests synced from brik-llm live in scripts/test/ (brik-llm#4164).
  { name: 'Test Git Env', cmd: 'node scripts/lint-test-git-env.mjs' },

  // Guards the overlap gate's pure helpers. new-task.sh refuses to run outside
  // the primary worktree, so its inline logic can't be exercised by a test —
  // that is why the helpers live in scripts/lib/. brik-llm ships this same test
  // but wires it to nothing, which is how an untested guard rots. brik-bds#1533.
  //
  // A bash test in a directory of .test.mjs files, deliberately: it is kept
  // byte-identical to the brik-llm and brik-client-portal copies, and vitest
  // only globs .test.* so it never collides with `npm test`.
  { name: 'Overlap Filters', cmd: 'bash scripts/test/test-overlap-filters.sh' },

  // The overlap gate's control flow, driven end-to-end through a fake `gh` on
  // PATH: a hit must WARN, never abort the caller. It aborted for months' worth
  // of agent sessions in one afternoon — `read -r` returns 1 on EOF and
  // new-task.sh calls the gate unguarded under `set -e`. brik-bds#1549.
  { name: 'Overlap Confirm', cmd: 'bash scripts/test/test-issue-overlap-confirm.sh' },

  // The pre-push hook's own ref-scope decision (tags-only vs carries commits).
  // A hook can't be exercised without pushing, so its logic lives in a lib and
  // this locks it against recorded real `git push` stdin. brik-bds#1547.
  { name: 'Pre-push Guards', cmd: 'bash scripts/__tests__/test-prepush-guards.sh' },

  // Claim-gate decision logic — staleness, identity, marker round-trip. Pure,
  // so it runs anywhere; see the lib header for why the claim is a marker
  // comment rather than an assignee. brik-bds#1541.
  { name: 'Issue Claim', cmd: 'bash scripts/test/test-issue-claim.sh' },

  // Ticketless claim keying — per-slug markers, the prefix case, and the reuse
  // contract with issue-claim.sh. Pure; the shared staleness logic is covered by
  // the suite above rather than retested here. brik-bds#1663.
  { name: 'Slug Claim', cmd: 'bash scripts/__tests__/test-slug-claim.sh' },

  // Same-path overlap decision logic — exact-path intersection, self-exclusion
  // by head ref, and the fail-loud-on-gh-error branch. Both the git read and the
  // gh read are injected, so this touches no repo and no network. brik-bds#1545.
  { name: 'PR Path Overlap', cmd: 'bash scripts/test/test-pr-path-overlap.sh' },

  // Base-freshness decision logic. The fixture rebuilds the brik-client-portal
  // #2538 empty merge from scratch and asserts that the OBVIOUS predicate (the
  // three-dot diff) still reads healthy there — so swapping the check for
  // `git diff base...HEAD --stat` fails here with an explanation rather than
  // shipping a gate that cannot fire. brik-bds#1546.
  { name: 'Base Freshness', cmd: 'bash scripts/test/test-base-freshness.sh' },

  // pr-task.sh --dry-run. Asserts the ABSENCE of side effects — no push (read off
  // a bare remote's refs, not off stdout), no `gh pr create` (read off a stub's
  // call log), local HEAD unmoved — plus that the guard precedes the push, the
  // create and the base-sync merge in source order. A flag that parses and is
  // then ignored reproduces brik-bds#2074 while reporting success. brik-bds#2076.
  { name: 'PR Task Dry Run', cmd: 'bash scripts/__tests__/test-pr-task-dry-run.sh' },
];

console.log('\n═══════════════════════════════════════════');
console.log('  BDS Full Validation Suite');
console.log('  ' + new Date().toISOString().slice(0, 16));
console.log('═══════════════════════════════════════════\n');

let failures = 0;

for (const step of steps) {
  process.stdout.write(`  ${step.name.padEnd(22)} `);
  const start = Date.now();
  try {
    execSync(step.cmd, {
      encoding: 'utf8',
      timeout: 300000, // 5 minutes max per step
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    const elapsed = ((Date.now() - start) / 1000).toFixed(1);
    console.log(`${GREEN}PASS${NC}  ${DIM}${elapsed}s${NC}`);
  } catch (err) {
    const elapsed = ((Date.now() - start) / 1000).toFixed(1);
    console.log(`${RED}FAIL${NC}  ${DIM}${elapsed}s${NC}`);
    // A step may write its failure to either stream (a bash self-test prints its
    // ✗ lines on stdout), so read both and lead with the lines that name the
    // failure rather than the first three of whichever stream happens to be set (#2548).
    const lines = `${err.stderr || ''}\n${err.stdout || ''}`.split('\n').filter(l => l.trim());
    const failing = lines.filter(l => /✗|FAIL|error/i.test(l));
    const summary = (failing.length ? failing : lines).slice(0, 3).join('\n');
    if (summary) console.log(`  ${DIM}${summary}${NC}`);
    failures++;
  }
}

console.log('\n═══════════════════════════════════════════');
if (failures === 0) {
  console.log(`  ${GREEN}All ${steps.length} checks passed${NC}`);
} else {
  console.log(`  ${RED}${failures} of ${steps.length} checks failed${NC}`);
}
console.log('═══════════════════════════════════════════\n');

process.exit(failures > 0 ? 1 : 0);
