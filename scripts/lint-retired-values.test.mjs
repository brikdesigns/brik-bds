/**
 * Tests for scripts/lint-retired-values.mjs (#1994).
 *
 * Each case plants a throwaway repo with one component carrying a RETIRED_ map, then runs the
 * CLI against it with --root — the same seam as scripts/check-bds-binding.test.mjs.
 */
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { afterEach, describe, expect, it } from 'vitest';

const LINT = join(dirname(fileURLToPath(import.meta.url)), 'lint-retired-values.mjs');

const TSX = `export type WidgetTone = 'positive' | 'negative' | 'brand';
const RETIRED_TONES: Record<string, WidgetTone> = { error: 'negative', brand: 'brand' };
export const Widget = () => null;
`;
const STORY_LIVE = "export default { argTypes: { tone: { options: ['positive', 'error'] } } };\n";
const STORY_CLEAN = "export default { argTypes: { tone: { options: ['positive', 'negative'] } } };\n";

/** @type {string[]} */
const dirs = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function plant(files) {
  const root = mkdtempSync(join(tmpdir(), 'lint-retired-values-'));
  dirs.push(root);
  for (const [rel, body] of Object.entries({ 'components/ui/Widget/Widget.tsx': TSX, ...files })) {
    const abs = join(root, rel);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, body, 'utf8');
  }
  return root;
}

function run(root) {
  try {
    const stdout = execFileSync('node', [LINT, '--root', root], { encoding: 'utf8', stdio: 'pipe' });
    return { status: 0, output: stdout };
  } catch (err) {
    return { status: err.status, output: `${err.stdout}${err.stderr}` };
  }
}

describe('retired value advertised as live', () => {
  it('fails a retired key in story argTypes.options, naming file and line', () => {
    const { status, output } = run(plant({ 'components/ui/Widget/Widget.stories.tsx': STORY_LIVE }));
    expect(status).toBe(1);
    expect(output).toContain("components/ui/Widget/Widget.stories.tsx:1: 'error'");
  });

  it('fails a retired key in the Storybook mdx and in the docs-site page', () => {
    const root = plant({
      'components/ui/Widget/Widget.mdx': 'Pass `tone="error"` for failures.\n',
      'docs-site/content/docs/components/widget.mdx': '- **`error`** — failures\n',
    });
    const { status, output } = run(root);
    expect(status).toBe(1);
    expect(output).toContain('components/ui/Widget/Widget.mdx:1');
    expect(output).toContain('docs-site/content/docs/components/widget.mdx:1');
  });

  it('passes canonical values', () => {
    const root = plant({
      'components/ui/Widget/Widget.stories.tsx': STORY_CLEAN,
      'components/ui/Widget/Widget.mdx': 'Pass `tone="negative"` for failures.\n',
    });
    expect(run(root).status).toBe(0);
  });
});

describe('legitimate deprecation notes', () => {
  it('passes a deprecation callout and a was-to-now migration table', () => {
    const root = plant({
      'docs-site/content/docs/components/widget.mdx': [
        '<Callout type="warn">',
        '`tone="error"` is deprecated; use `negative`.',
        '</Callout>',
        '',
        '| Was | Now |',
        '|---|---|',
        "| `error` | `negative` |",
        '',
      ].join('\n'),
    });
    expect(run(root).status).toBe(0);
  });

  it('does not let one deprecated row exempt a live row in another table', () => {
    const root = plant({
      'docs-site/content/docs/components/widget.mdx': '| Tone | Use |\n|---|---|\n| `error` | failures |\n| `old` | deprecated |\n',
    });
    expect(run(root).status).toBe(1);
  });

  it('skips a key that is also a live union member (brand → brand)', () => {
    const root = plant({ 'components/ui/Widget/Widget.mdx': 'Use `emphasis="brand"` for brand.\n' });
    expect(run(root).status).toBe(0);
  });
});
