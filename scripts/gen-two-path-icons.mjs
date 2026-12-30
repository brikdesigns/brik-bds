#!/usr/bin/env node
/**
 * gen-two-path-icons.mjs — Bundled two-path mark registry for BDS <ContactIcon>
 * and <SocialIcon>.
 *
 * Reads the per-mark two-path masters in `components/ui/<Component>/icons/*.svg`
 * and emits `components/ui/<Component>/<kind>-icons.generated.ts`: a map of
 * mark → inner SVG markup (a `.bds-<kind>-icon__bg` path + a
 * `.bds-<kind>-icon__glyph` path). The component renders this inline so a mark
 * resolves synchronously with NO runtime fetch — the same offline contract as
 * the <Icon> Phosphor subset (#1002), <Logo> registry, and <ServiceTag> glyph
 * set (#1242).
 *
 * brik-bds#1716 split the original 10-platform <SocialIcon> into a 6-mark
 * social-only component (youtube/twitter/instagram/facebook/linkedin/yelp) and
 * a 5-mark <ContactIcon> (message/email/website/calendar/phone). Contact marks
 * have no brand identity, so <ContactIcon> supports only `grayscale` and
 * `accent` tones (no `brand`). The two registries share this one script
 * (brik-bds#3857); the `KINDS` table below holds the only per-kind differences.
 *
 * Unlike <Icon> (Phosphor, currentColor) and <ServiceTag> (single currentColor
 * path), a master carries two independently targetable paths:
 *   - `.bds-<kind>-icon__bg`    — the rounded-badge background, no baked fill.
 *     CSS targets it directly.
 *   - `.bds-<kind>-icon__glyph` — the mark, `fill="currentColor"` so it
 *     recolors via the inherited `color`.
 *
 * Each source master is a 36×36 viewBox with exactly two `<path>` elements, no
 * hard-coded color other than the glyph's `currentColor`. We (a) strip the
 * `<svg>` wrapper and keep only the inner two paths — the component owns the
 * wrapper, size, and viewBox — and (b) verify the shape (exactly 2 paths, the
 * expected classes, no stray hard-coded fill on the background path) so a
 * malformed master can't silently ship un-recolorable.
 *
 * Modes:
 *   node scripts/gen-two-path-icons.mjs contact            # write the registry
 *   node scripts/gen-two-path-icons.mjs contact --check    # fail if committed file is stale (CI drift gate)
 *   node scripts/gen-two-path-icons.mjs social [--check]
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

const KINDS = {
  contact: {
    component: 'ContactIcon',
    constPrefix: 'CONTACT_ICON',
    bannerScript: 'gen-contact-icons.mjs',
    // Banner wording, script name and doc comments differ between the two
    // registries; kept verbatim so the committed output stays byte-identical
    // (#3857 AC: regenerating writes the committed files unchanged).
    bannerBody: (kind) =>
      `// Inner SVG markup (a .bds-${kind}-icon__bg path + a .bds-${kind}-icon__glyph
// path) for each mark, bundled inline so <ContactIcon> resolves offline with
// no runtime fetch (brik-bds#1716).
`,
    mapDoc: 'Mark (file basename, e.g. `email`)',
    setDoc: 'Every bundled mark',
    listDoc: 'Ordered list of every bundled mark.',
  },
  social: {
    component: 'SocialIcon',
    constPrefix: 'SOCIAL_ICON',
    bannerScript: 'gen-social-icons.mjs',
    bannerBody: (kind) =>
      `// Inner SVG markup (a .bds-${kind}-icon__bg path + a .bds-${kind}-icon__glyph
// path) for each platform mark, bundled inline so <SocialIcon> resolves
// offline with no runtime fetch (brik-bds#1713).
`,
    mapDoc: 'Platform (file basename, e.g. `youtube`)',
    setDoc: 'Every bundled platform',
    listDoc: 'Ordered list of every bundled platform.',
  },
};

const kind = process.argv[2];
const cfg = KINDS[kind];
if (!cfg) {
  console.error(`usage: gen-two-path-icons.mjs <${Object.keys(KINDS).join('|')}> [--check]`);
  process.exit(2);
}

const ICONS_DIR = path.join(REPO_ROOT, 'components', 'ui', cfg.component, 'icons');
const OUTPUT_PATH = path.join(
  REPO_ROOT,
  'components',
  'ui',
  cfg.component,
  `${kind}-icons.generated.ts`,
);
const BG_CLASS = `bds-${kind}-icon__bg`;
const GLYPH_CLASS = `bds-${kind}-icon__glyph`;

/**
 * Extract the two `<path>` elements of a master, dropping the `<svg>` wrapper
 * the component owns, and verify the badge/glyph split is intact.
 */
function innerMarkup(raw, file) {
  const svg = raw.trim();
  const paths = [...svg.matchAll(/<path\b[^>]*\/>/g)].map((m) => m[0]);
  if (paths.length !== 2) {
    throw new Error(`"${file}" must have exactly 2 <path> elements (bg + glyph), found ${paths.length}.`);
  }
  const [bg, glyph] = paths;

  if (!bg.includes(`class="${BG_CLASS}"`)) {
    throw new Error(`"${file}" — first path must carry class="${BG_CLASS}".`);
  }
  if (/fill="/.test(bg)) {
    throw new Error(
      `"${file}" — background path must not hard-code a fill; CSS targets ` +
        `.${BG_CLASS} directly so the tag can recolor it.`,
    );
  }
  if (!glyph.includes(`class="${GLYPH_CLASS}"`)) {
    throw new Error(`"${file}" — second path must carry class="${GLYPH_CLASS}".`);
  }
  if (!/fill="currentColor"/.test(glyph)) {
    throw new Error(
      `"${file}" — glyph path must use fill="currentColor" so it recolors via ` +
        `the inherited color (a hard-coded fill would break theming).`,
    );
  }

  return `${bg}\n${glyph}`;
}

function collect() {
  const files = fs
    .readdirSync(ICONS_DIR)
    .filter((f) => f.endsWith('.svg'))
    .sort();

  const svgs = {}; // mark (file basename) → inner svg markup
  for (const file of files) {
    const mark = file.slice(0, -'.svg'.length);
    svgs[mark] = innerMarkup(fs.readFileSync(path.join(ICONS_DIR, file), 'utf8'), file);
  }
  return svgs;
}

function render(svgs) {
  const banner = `// AUTO-GENERATED by scripts/${cfg.bannerScript} — DO NOT EDIT BY HAND.
// Source: components/ui/${cfg.component}/icons/*.svg. Regenerate: \`npm run gen:${kind}-icons\`.
${cfg.bannerBody(kind)}`;

  const marks = Object.keys(svgs).sort();
  const entries = marks.map((key) => `  ${JSON.stringify(key)}: ${JSON.stringify(svgs[key])},`).join('\n');
  const union = marks.map((p) => `'${p}'`).join(' | ');

  return `${banner}
/** ${cfg.mapDoc} → inner SVG markup (bg path + glyph path). */
export const ${cfg.constPrefix}_SVGS: Record<string, string> = {
${entries}
};

/** ${cfg.setDoc} — the set <${cfg.component}> can resolve without a fetch. */
export type ${cfg.component}Platform = ${union};

/** ${cfg.listDoc} */
export const ${cfg.constPrefix}_PLATFORMS = Object.keys(${cfg.constPrefix}_SVGS) as ${cfg.component}Platform[];
`;
}

const check = process.argv.includes('--check');
const output = render(collect());

if (check) {
  const current = fs.existsSync(OUTPUT_PATH) ? fs.readFileSync(OUTPUT_PATH, 'utf8') : '';
  if (current !== output) {
    console.error(
      `${kind}-icons.generated.ts is stale. Run \`npm run gen:${kind}-icons\` and commit the result.`,
    );
    process.exit(1);
  }
  console.log(`gen-${kind}-icons --check: registry is up to date.`);
} else {
  fs.writeFileSync(OUTPUT_PATH, output);
  const count = Object.keys(collect()).length;
  console.log(`gen-${kind}-icons: wrote ${count} marks → ${path.relative(REPO_ROOT, OUTPUT_PATH)}`);
}
