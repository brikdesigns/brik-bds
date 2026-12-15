import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, copyFileSync, rmSync } from 'node:fs';
import { spawnSync, execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

/**
 * Devbar-widget canonical-vs-mirror drift gate.
 *
 * `components/ui/BrikDevBar/widgets/*.js` is the single source of truth for the
 * vanilla devbar widgets (brik-bds#466). `scripts/sync-devbar-widgets.sh`
 * byte-copies each to its consumers — including the Storybook iframe copies in
 * `.storybook/public/`, which are committed to this repo.
 *
 * The failure this gate closes (brik-bds#985): a consumer mirror silently led
 * canonical. Portal authored the pin-completion feature (#1611) and the
 * structured-revision tags (#1381) directly in its `scripts/mockup-shared`
 * mirror; canonical never moved. Any run of the sync then overwrote the newer
 * mirror with the *older* canonical, regressing shipped client behaviour. The
 * fix back-ports the mirror into canonical; this gate keeps canonical the
 * most-advanced copy by failing the moment a committed in-repo mirror diverges.
 *
 * Cross-repo mirrors (portal `scripts/mockup-shared/` + `public/`, brikdesigns
 * `public/`, brik-llm cache) live in other repos and land on their own schedule
 * — the portal mirror only at its next bds bump, since its parity test pins it
 * to the INSTALLED package (portal#1583). This test covers the mirrors this repo
 * commits (the `.storybook/public/` iframe copies). Fix on failure: run
 * `bash scripts/sync-devbar-widgets.sh` and commit the `.storybook/public/`
 * result — the full edit sequence is in that script's header.
 */

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, '..', '..');

const CANONICAL_DIR = join(repoRoot, 'components/ui/BrikDevBar/widgets');
const STORYBOOK_DIR = join(repoRoot, '.storybook/public');

// canonical filename → committed Storybook mirror filename (sync-devbar-widgets.sh)
const MIRRORS = [
  ['devbar.js', 'brik-devbar.js'],
  ['inspect-widget.js', 'brik-inspect.js'],
  ['feedback-widget.js', 'brik-feedback-widget.js'],
  ['events-widget.js', 'brik-events-widget.js'],
];

describe('devbar widgets — Storybook mirror matches canonical', () => {
  it.each(MIRRORS)('%s is byte-identical to its Storybook copy (%s)', (canonical, mirror) => {
    const canonicalBytes = readFileSync(join(CANONICAL_DIR, canonical), 'utf8');
    const mirrorBytes = readFileSync(join(STORYBOOK_DIR, mirror), 'utf8');
    expect(mirrorBytes).toBe(canonicalBytes);
  });
});

/**
 * Divergence-guard gate (brik-bds#2398).
 *
 * The sync's phase 1 refuses to overwrite a consumer copy that carries edits BDS
 * lacks (#1538). It used to judge that against a recorded last-synced hash in
 * `scripts/devbar-sync-state.txt`, which a merged canonical edit advanced before
 * any cross-repo copy could hold it — so the next run failed on consumers that
 * were merely stale (a merge armed the guard). It now judges against every
 * committed version of the canonical widget. These cases run the real script in
 * a throwaway brik-bds repo with one cross-repo consumer (the brik-llm cache):
 * a copy at an older committed version must copy cleanly, a hand-edited copy
 * must still stop the run by name.
 */
const SCRIPT = join(repoRoot, 'scripts/sync-devbar-widgets.sh');
const WIDGETS = ['devbar.js', 'inspect-widget.js', 'feedback-widget.js', 'events-widget.js'];

// A hook or CI step can export GIT_DIR / GIT_INDEX_FILE, which would point the
// fixture's git calls at this repo instead of the throwaway one.
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));

describe('sync-devbar-widgets.sh — divergence guard reads git history (#2398)', () => {
  let root, bds, consumer;
  const git = (...args) =>
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args], {
      cwd: bds,
      env,
    });
  const widget = (name) => join(bds, 'components/ui/BrikDevBar/widgets', name);
  const runSync = () => spawnSync('bash', [join(bds, 'scripts/sync-devbar-widgets.sh')], { env, encoding: 'utf8' });

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'devbar-sync-'));
    bds = join(root, 'brik/brik-bds');
    consumer = join(root, 'brik/brik-llm/scripts/brik-dev-tool/widgets');
    mkdirSync(join(bds, 'scripts'), { recursive: true });
    mkdirSync(join(bds, 'components/ui/BrikDevBar/widgets'), { recursive: true });
    mkdirSync(consumer, { recursive: true });
    copyFileSync(SCRIPT, join(bds, 'scripts/sync-devbar-widgets.sh'));
    for (const w of WIDGETS) writeFileSync(widget(w), `// ${w} v1\n`);
    git('init', '-q');
    git('add', '-A');
    git('commit', '-qm', 'v1');
    writeFileSync(widget('feedback-widget.js'), '// feedback-widget.js v2\n');
    git('commit', '-qam', 'v2');
  });

  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it('a consumer at an older committed version is stale, not divergent — it copies cleanly', () => {
    writeFileSync(join(consumer, 'feedback-widget.js'), '// feedback-widget.js v1\n');
    const run = runSync();
    expect(run.status, run.stderr).toBe(0);
    expect(readFileSync(join(consumer, 'feedback-widget.js'), 'utf8')).toBe('// feedback-widget.js v2\n');
  });

  it('a hand-edited consumer stops the run by name and is left untouched', () => {
    writeFileSync(join(consumer, 'feedback-widget.js'), '// feedback-widget.js v1 + local edit\n');
    const run = runSync();
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('brik/brik-llm/scripts/brik-dev-tool/widgets/feedback-widget.js');
    expect(readFileSync(join(consumer, 'feedback-widget.js'), 'utf8')).toBe('// feedback-widget.js v1 + local edit\n');
  });
});
