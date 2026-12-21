/**
 * One indicator anatomy across Badge, Tag and Avatar — the CSS half (brik-bds#2943).
 *
 * Every `appearance × color` / `appearance × tone` combination has a rule, each
 * fill is a `--bds-background-{tone}-tint` / `--bds-background-accent-{hue}-tint`
 * token (neutral reads `--bds-background-neutral`), and Badge, Tag and Avatar
 * CSS read no `--bds-color-*` primitive and no `--bds-surface-*` (#3651: a
 * component fill is a background, never a surface). The
 * markup half lives in components/ui/Tag/Tag.appearance.test.ts; this half sits
 * under scripts/ because the `components` project stubs CSS (`?raw` reads '')
 * and carries no node types.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const UI = join(dirname(fileURLToPath(import.meta.url)), '..', 'components', 'ui');
const css = (name) => readFileSync(join(UI, name, `${name}.css`), 'utf8');

const HUES = ['blue', 'green', 'orange', 'purple', 'yellow', 'red'];
const TONES = ['positive', 'warning', 'negative', 'info', 'neutral'];

// The subtle-fill token per hue / tone, all Figma-backed
// `--bds-background-*-tint` names (#3651). Neutral has no tint: its
// background already equals its surface in both modes.
const accentFill = (hue) => `--bds-background-accent-${hue}-tint`;
const toneFill = (tone) =>
  tone === 'neutral' ? '--bds-background-neutral' : `--bds-background-${tone}-tint`;

describe('Tag CSS — appearance × color', () => {
  const tagCss = css('Tag');

  it.each(['neutral', ...HUES])('has solid, subtle and outline rules for color=%s', (color) => {
    for (const appearance of ['solid', 'subtle', 'outline']) {
      expect(tagCss, `${appearance} × ${color}`).toContain(`.bds-tag--appearance-${appearance}.bds-tag--color-${color}`);
    }
  });

  it('retires `muted`', () => {
    expect(tagCss).not.toContain('bds-tag--muted');
  });

  it.each(HUES)('outline %s takes its edge from --bds-border-accent-%s', (hue) => {
    expect(tagCss).toContain(`--bds-border-accent-${hue}`);
  });

  it.each(HUES)('subtle %s fills with its accent tint', (hue) => {
    expect(tagCss).toContain(accentFill(hue));
  });
});

describe('Badge CSS — subtle and outline', () => {
  const badgeCss = css('Badge');

  it.each(TONES)('has an outline rule for tone=%s', (tone) => {
    expect(badgeCss).toContain(`.bds-badge--appearance-outline.bds-badge--tone-${tone}`);
  });

  it.each(['positive', 'warning', 'negative', 'info', 'neutral'])(
    'subtle %s fills with its tone tint',
    (tone) => {
      expect(badgeCss).toContain(toneFill(tone));
    },
  );

  it('has no dark-mode override left on Badge subtle', () => {
    expect(badgeCss).not.toContain('data-theme="dark"');
  });
});

describe('Avatar CSS — subtle', () => {
  it.each(HUES)('subtle %s fills with its accent tint', (hue) => {
    expect(css('Avatar')).toContain(`.bds-avatar--appearance-subtle.bds-avatar--color-${hue}`);
    expect(css('Avatar')).toContain(accentFill(hue));
  });
});

describe('indicator CSS reads no color primitive', () => {
  it.each(['Badge', 'Tag', 'Avatar'])('%s.css', (name) => {
    expect(css(name)).not.toMatch(/var\(--bds-color-/);
  });
});

describe('indicator CSS reads no surface token (#3651)', () => {
  it.each(['Badge', 'Tag', 'Avatar'])('%s.css', (name) => {
    expect(css(name)).not.toMatch(/var\(--bds-surface-/);
  });
});
