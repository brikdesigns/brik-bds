/// <reference types="vite/client" />
import { describe, it, expect } from 'vitest';
import {
  ATMOSPHERE_MANIFEST,
  getAtmosphereImportPath,
  getAtmosphereSafePairings,
  getSafePairingsForThemeMode,
} from './index';
import { ATMOSPHERE_VALUES, DEPRECATED_ATMOSPHERES, type Atmosphere } from '../vocabularies/atmosphere';
import type { BlueprintAmbient } from '../blueprints/astro/types';
import type { AtmosphereAmbient } from './index';
import cinematicDramatic from './cinematic-dramatic.css?raw';
import cleanBright from './clean-bright.css?raw';
import editorialLuxury from './editorial-luxury.css?raw';
import minimalClinical from './minimal-clinical.css?raw';
import none from './none.css?raw';
import organicTextured from './organic-textured.css?raw';
import warmSoft from './warm-soft.css?raw';

/**
 * Atmosphere manifest contract tests.
 *
 * Pin every atmosphere has the new schema fields so adding a new
 * atmosphere can't ship without declaring its surface posture +
 * safePairings — the portal contrast preflight depends on them.
 */

describe('ATMOSPHERE_MANIFEST', () => {
  it('declares an entry for every atmosphere in ATMOSPHERE_VALUES', () => {
    for (const atmosphere of ATMOSPHERE_VALUES) {
      expect(ATMOSPHERE_MANIFEST[atmosphere]).toBeDefined();
      expect(ATMOSPHERE_MANIFEST[atmosphere].slug).toBe(atmosphere);
    }
  });

  it('declares a surfaceProfile on every entry', () => {
    for (const atmosphere of ATMOSPHERE_VALUES) {
      const entry = ATMOSPHERE_MANIFEST[atmosphere];
      expect(['single-tone-light', 'single-tone-dark', 'dual-mode', 'passthrough']).toContain(entry.surfaceProfile);
    }
  });

  it('declares safePairings as an array on every entry', () => {
    for (const atmosphere of ATMOSPHERE_VALUES) {
      expect(Array.isArray(ATMOSPHERE_MANIFEST[atmosphere].safePairings)).toBe(true);
    }
  });

  it('only `none` may have an empty safePairings list', () => {
    for (const atmosphere of ATMOSPHERE_VALUES) {
      const pairings = ATMOSPHERE_MANIFEST[atmosphere].safePairings;
      if (atmosphere === 'none') {
        expect(pairings.length).toBe(0);
      } else {
        expect(pairings.length).toBeGreaterThan(0);
      }
    }
  });

  it('every safePairing has fg + bg as `--` custom-property names', () => {
    for (const atmosphere of ATMOSPHERE_VALUES) {
      for (const pair of ATMOSPHERE_MANIFEST[atmosphere].safePairings) {
        expect(pair.fg.startsWith('--')).toBe(true);
        expect(pair.bg.startsWith('--')).toBe(true);
        expect(pair.fg).not.toBe(pair.bg);
      }
    }
  });

  it('dark-mode atmospheres pair --bds-text-primary with --bds-background-primary', () => {
    const darks = ATMOSPHERE_VALUES.filter(
      (a) => ATMOSPHERE_MANIFEST[a].themeMode === 'dark',
    );
    expect(darks.length).toBeGreaterThan(0);
    for (const slug of darks) {
      const pairings = ATMOSPHERE_MANIFEST[slug].safePairings;
      const hasPrimaryBody = pairings.some(
        (p) => p.fg === '--bds-text-primary' && p.bg === '--bds-background-primary',
      );
      expect(hasPrimaryBody).toBe(true);
    }
  });

  it('light-mode atmospheres pair brand fill with --bds-text-on-color-dark', () => {
    const lights = ATMOSPHERE_VALUES.filter(
      (a) => ATMOSPHERE_MANIFEST[a].themeMode === 'light',
    );
    for (const slug of lights) {
      const pairings = ATMOSPHERE_MANIFEST[slug].safePairings;
      const hasBrandHover = pairings.some(
        (p) => p.fg === '--bds-text-on-color-dark' && p.bg === '--bds-background-brand-primary-hover',
      );
      expect(hasBrandHover).toBe(true);
    }
  });

  it('dark-mode atmospheres pair brand fill with --bds-text-on-color-light', () => {
    const darks = ATMOSPHERE_VALUES.filter(
      (a) => ATMOSPHERE_MANIFEST[a].themeMode === 'dark',
    );
    for (const slug of darks) {
      const pairings = ATMOSPHERE_MANIFEST[slug].safePairings;
      const hasBrandHover = pairings.some(
        (p) => p.fg === '--bds-text-on-color-light' && p.bg === '--bds-background-brand-primary-hover',
      );
      expect(hasBrandHover).toBe(true);
    }
  });

  it('does not reference the retired --text-on-brand alias', () => {
    for (const atmosphere of ATMOSPHERE_VALUES) {
      for (const pair of ATMOSPHERE_MANIFEST[atmosphere].safePairings) {
        expect(pair.fg).not.toBe('--text-on-brand');
        expect(pair.bg).not.toBe('--text-on-brand');
      }
    }
  });

  it('dark single-tone atmospheres do NOT promise --bds-text-muted on --bds-background-primary', () => {
    // The default generator emission of text-muted on near-black sits
    // ~4.06:1 — below AA. Atmospheres can override the muted token to
    // fix it; until they do, the pair stays out of the safe set so the
    // portal preflight catches it.
    const darks = ATMOSPHERE_VALUES.filter(
      (a) => ATMOSPHERE_MANIFEST[a].surfaceProfile === 'single-tone-dark',
    );
    for (const slug of darks) {
      const pairings = ATMOSPHERE_MANIFEST[slug].safePairings;
      const hasMutedOnPrimary = pairings.some(
        (p) => p.fg === '--bds-text-muted' && p.bg === '--bds-background-primary',
      );
      expect(hasMutedOnPrimary).toBe(false);
    }
  });
});

describe('getAtmosphereImportPath', () => {
  it('returns the canonical @import path for editorial-luxury', () => {
    expect(getAtmosphereImportPath('editorial-luxury')).toBe(
      '@brikdesigns/bds/atmospheres/editorial-luxury.css',
    );
  });
});

describe('deprecated atmospheres (brik-bds#2818)', () => {
  it('deprecates exactly clean-bright and minimal-clinical, replaced by none, with a removal version', () => {
    expect(Object.keys(DEPRECATED_ATMOSPHERES).sort()).toEqual(['clean-bright', 'minimal-clinical']);
    for (const dep of Object.values(DEPRECATED_ATMOSPHERES)) {
      expect(dep.replacedBy).toBe('none');
      expect(dep.removeIn).toMatch(/^\d+\.\d+\.\d+$/);
    }
  });

  it('mirrors the deprecation on the manifest entry, and only on those entries', () => {
    for (const slug of ATMOSPHERE_VALUES) {
      expect(ATMOSPHERE_MANIFEST[slug].deprecated).toEqual(
        slug in DEPRECATED_ATMOSPHERES
          ? DEPRECATED_ATMOSPHERES[slug as keyof typeof DEPRECATED_ATMOSPHERES]
          : undefined,
      );
    }
  });
});

describe('getAtmosphereSafePairings', () => {
  it('returns the same array as ATMOSPHERE_MANIFEST[slug].safePairings', () => {
    for (const slug of ATMOSPHERE_VALUES) {
      expect(getAtmosphereSafePairings(slug)).toEqual(
        ATMOSPHERE_MANIFEST[slug].safePairings,
      );
    }
  });

  it('returns an empty array for `none`', () => {
    expect(getAtmosphereSafePairings('none')).toEqual([]);
  });
});

describe('getSafePairingsForThemeMode', () => {
  const brandFill = (fg: string) => (p: { fg: string; bg: string }) =>
    p.fg === fg && p.bg === '--bds-background-brand-primary';

  it('pairs brand fill with --bds-text-on-color-light on a dark page', () => {
    const dark = getSafePairingsForThemeMode('dark');
    expect(dark.some(brandFill('--bds-text-on-color-light'))).toBe(true);
    expect(dark.some(brandFill('--bds-text-on-color-dark'))).toBe(false);
  });

  it('pairs brand fill with --bds-text-on-color-dark on a light page', () => {
    const light = getSafePairingsForThemeMode('light');
    expect(light.some(brandFill('--bds-text-on-color-dark'))).toBe(true);
    expect(light.some(brandFill('--bds-text-on-color-light'))).toBe(false);
  });

  it('keeps --bds-text-muted on --bds-background-primary out of the dark set', () => {
    const dark = getSafePairingsForThemeMode('dark');
    expect(
      dark.some((p) => p.fg === '--bds-text-muted' && p.bg === '--bds-background-primary'),
    ).toBe(false);
  });
});

// Atmosphere CSS content compliance (color-foundation tokens, body{} rule,
// retired vars — brik-bds#369) is enforced by scripts/lint-atmosphere-tokens.mjs
// in `npm run validate`, NOT here: `import.meta.glob(…?raw)` returns empty
// strings under Vite 8 + Vitest, so a vitest content assertion passes
// vacuously on '' (brik-bds#2378). The lint reads real file content with fs.

// ── sectionHooks ↔ the atmosphere CSS ───────────────────────────────
//
// `sectionHooks` is the capability map a page composer reads to decide which
// `data-ambient` / `data-edge` a section may carry (brik-client-portal#8928).
// It is hand-written, so it is pinned to the CSS it describes in both
// directions: nothing listed that the CSS does not draw, nothing drawn that is
// not listed. The CSS comes in through a static `?raw` import (the
// `import.meta.glob(…?raw)` form returns '' under Vitest and would pass
// vacuously, brik-bds#2378; the "not vacuous" test below guards the static one).
// Comments are stripped first, since the CSS headers document values in prose.

const ATMOSPHERE_CSS: Record<Atmosphere, string> = {
  'editorial-luxury': editorialLuxury,
  'cinematic-dramatic': cinematicDramatic,
  'minimal-clinical': minimalClinical,
  'warm-soft': warmSoft,
  'clean-bright': cleanBright,
  'organic-textured': organicTextured,
  none,
};

const readAtmosphereCss = (slug: Atmosphere): string =>
  ATMOSPHERE_CSS[slug].replace(/\/\*[\s\S]*?\*\//g, '');

const ambientValuesInCss = (css: string): string[] => [
  ...new Set([...css.matchAll(/section\[data-ambient="([^"]+)"\]/g)].map((m) => m[1])),
];

// Compile-time pin: `atmospheres/` cannot import the blueprint contract, so
// `AtmosphereAmbient` restates `BlueprintAmbient`. Each direction fails to
// typecheck if one union gains or loses a member the other lacks.
type Equal<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const ambientUnionsMatch: Equal<AtmosphereAmbient, BlueprintAmbient> = true;

describe('ATMOSPHERE_MANIFEST sectionHooks', () => {
  it('keeps AtmosphereAmbient equal to BlueprintAmbient', () => {
    expect(ambientUnionsMatch).toBe(true);
  });

  it('reads real CSS (the parser is not vacuous)', () => {
    for (const slug of ATMOSPHERE_VALUES) {
      expect(readAtmosphereCss(slug).length).toBeGreaterThan(0);
    }
    expect(ambientValuesInCss(readAtmosphereCss('editorial-luxury')).length).toBeGreaterThan(0);
  });

  for (const slug of ATMOSPHERE_VALUES) {
    describe(slug, () => {
      const hooks = ATMOSPHERE_MANIFEST[slug].sectionHooks;
      const css = readAtmosphereCss(slug);

      it('lists only ambient values its CSS draws', () => {
        for (const value of hooks.ambient) {
          expect(css, `${slug}.css has no section[data-ambient="${value}"] rule`).toContain(
            `section[data-ambient="${value}"]`,
          );
        }
      });

      it('lists every ambient value its CSS draws', () => {
        expect([...hooks.ambient].sort()).toEqual(ambientValuesInCss(css).sort());
      });

      it('declares edge exactly when its CSS has a section[data-edge] rule', () => {
        expect(hooks.edge).toBe(css.includes('section[data-edge]'));
      });
    });
  }
});
