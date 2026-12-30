/**
 * Pre-renders the eight Astro blueprint blocks to static HTML + CSS so the
 * React Storybook can display the canonical rail (ADR-039, #2339).
 *
 * Why a codegen step rather than a Storybook story that renders on demand:
 * `astro/container` imports `node:path` (`node_modules/astro/dist/container/
 * index.js`), so it cannot run inside the browser bundle Storybook ships. The
 * container runs here, in Node, and the stories import what it emits.
 *
 * Why the CSS is extracted separately: `renderToString()` returns only the
 * component's markup — the `<style>` block every block carries is dropped, so
 * the emitted HTML alone renders unstyled. The style body is lifted from the
 * `.astro` source and written beside the HTML. Astro scopes those rules with a
 * `data-astro-cid-*` attribute at build time; unscoped is correct here because
 * a story renders one block in isolation.
 *
 * Output is committed. `npm run verify:astro-stories` re-runs this and fails on
 * a diff, so a `.astro` edit that skips regeneration cannot land. It runs in CI
 * in the `blueprints astro` job of `components-gate.yml` (its own
 * `blueprints-astro-check.yml` until #2329) — for its first weeks it was wired only into
 * `npm run validate`, which no workflow invokes, so it gated nothing (#2474).
 *
 * The emitted markup is Astro-version-specific: 5 and 7 differ in inter-element
 * whitespace AND in the `data-astro-cid-*` scope hash, so an astro bump
 * invalidates all 12 committed files at once. #2462 did exactly that 22 minutes
 * after this pipeline landed, and nothing went red because the gate ran nowhere.
 *
 * The CI step above is what catches that. `astro` is also pinned exactly in
 * package.json, but that is the lesser guard and worth stating precisely: a
 * caret never auto-takes a major (`^5.18.2` does not resolve 7.x), and `npm ci`
 * honours the lockfile either way — Dependabot rewrote the range itself. The pin
 * only stops silent in-range drift when the lockfile is regenerated. Bumping
 * astro stays fine; it just has to regenerate this output in the same PR.
 *
 *   node scripts/render-astro-blueprints.mjs [--check]
 */
import { createServer } from 'vite';
import { getViteConfig } from 'astro/config';
import { experimental_AstroContainer } from 'astro/container';
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { UNKNOWN_KEY_ATTR, containsUnknownKey } from './check-unknown-blueprint-keys.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const astroDir = join(root, 'content-system/blueprints/astro');
const outDir = join(astroDir, '__generated__');

const CHECK = process.argv.includes('--check');

/** The eight blocks of #2339 AC3, with the layout axis each one takes. */
const BLOCKS = [
  { name: 'Hero', layouts: ['split', 'interior-minimal', 'with-pricing-card', 'centered', 'statement'] },
  { name: 'Cta', layouts: ['default', 'split'] },
  { name: 'CardGrid', layouts: ['card-grid', 'two-column-list'] },
  { name: 'Narrative', layouts: [null] },
  { name: 'Features', layouts: [null, 'alternating-split', 'bento'] },
  { name: 'CalloutPanel', layouts: [null] },
  // StatsBar's second slug is the content-motion axis (count-up), not a
  // layout — it renders the static bar and the count-up treatment (#2529).
  { name: 'StatsBar', layouts: [null, 'count-up'] },
  // Second slug is the media axis (video), not a layout — the block renders the
  // quote-only default and the video treatment (#2518). Threaded `layout` token
  // is ignored; the video comes from the fixture's `items[0].videoUrl`.
  { name: 'TestimonialsFeaturedLarge', layouts: [null, 'video'] },
  // LogoWall's variant axis is the content-motion axis, not a layout — the two
  // slugs render the static strip and the marquee treatment (#2529).
  { name: 'LogoWall', layouts: ['static', 'marquee'] },
  // Astro-only blocks (`rails: ["astro"]`, brik-bds#872) — no React twin, one slug each.
  { name: 'CollectionIndex', layouts: [null] },
  { name: 'CollectionEntry', layouts: [null] },
  { name: 'FaqAccordion', layouts: [null] },
  { name: 'TestimonialsCardGrid', layouts: [null] },
  { name: 'ProcessStepsNumbered', layouts: [null] },
  // Event-section blocks (`rails: ["astro"]`, brik-client-portal#8070) — no React twin, one slug each.
  { name: 'SpeakerCardGrid', layouts: [null] },
  { name: 'CeCreditsList', layouts: [null] },
  { name: 'TicketCard', layouts: [null] },
  { name: 'TickerStrip', layouts: [null] },
  // Team and gallery blocks (brik-bds#3475) — both rails, one slug each.
  { name: 'CenteredProfileGrid', layouts: [null] },
  { name: 'GalleryMasonry', layouts: [null] },
  // Tier cards (brik-bds#3476) — both rails; default is 3 tiers, the 2- and 4-tier runs
  // are fixture variants in AXIS_VARIANTS.
  { name: 'TierCards', layouts: [null] },
];

/**
 * Structure-axis variants (#3051) — a block rendered with one non-default axis
 * prop, so each axis value is browsable on the canonical rail. The default
 * values (`end`, `horizontal`) are the block's plain `BLOCKS` render above.
 */
const STATEMENT_DECORATION_SVG =
  '<svg viewBox="0 0 120 120" fill="none" stroke="currentColor" aria-hidden="true" focusable="false">' +
  '<circle cx="60" cy="60" r="56" /><circle cx="60" cy="60" r="38" /><circle cx="60" cy="60" r="20" /></svg>';

const AXIS_VARIANTS = [
  { name: 'Hero', layout: 'split', slug: 'Hero--split-media-start', props: { mediaPosition: 'start' } },
  { name: 'Hero', layout: 'split', slug: 'Hero--split-vertical', props: { orientation: 'vertical' } },
  // Scroll-motion axis (#3501): the split hero's media carries the `parallax` marker.
  { name: 'Hero', layout: 'split', slug: 'Hero--split-parallax', fixture: 'split-parallax' },
  { name: 'Hero', layout: 'split', slug: 'Hero--split-zoom', fixture: 'split-zoom' },
  { name: 'Hero', layout: 'split', slug: 'Hero--split-mask-reveal', fixture: 'split-mask-reveal' },
  // Reveal axis (#3504): the content column carries `bds-block-reveal--kinetic`.
  { name: 'Hero', layout: 'split', slug: 'Hero--split-kinetic', fixture: 'split-kinetic' },
  // Media axis (#3505): the split hero's media column carries the `ambient` layer —
  // the still state; the story mounts the React `AmbientField` to animate it.
  { name: 'Hero', layout: 'split', slug: 'Hero--split-ambient', props: { media: 'ambient' } },
  { name: 'Hero', layout: 'statement', slug: 'Hero--statement-decoration', slots: { decoration: STATEMENT_DECORATION_SVG } },
  { name: 'Features', layout: 'alternating-split', slug: 'Features--alternating-split-images', fixture: 'alternating-split-images' },
  { name: 'Features', layout: 'bento', slug: 'Features--bento-images', fixture: 'bento-images' },
  { name: 'Features', layout: 'alternating-split', slug: 'Features--alternating-split-media-start', props: { mediaPosition: 'start' } },
  // Scroll-motion axis (#8931): the split rows sit in a `pin-horizontal` track, media first
  // as on vale-partners' audience pathways.
  { name: 'Features', layout: 'alternating-split', slug: 'Features--alternating-split-pin', fixture: 'alternating-split-pin', props: { mediaPosition: 'start' } },
  // Scroll-motion axis (#9092): the default CTA's six photos fly out around the message.
  { name: 'Cta', layout: 'default', slug: 'Cta--default-collage', fixture: 'default-collage' },
  { name: 'Narrative', layout: null, slug: 'Narrative--media-start', props: { mediaPosition: 'start' } },
  { name: 'Narrative', layout: null, slug: 'Narrative--vertical', props: { orientation: 'vertical' } },
  // Step count is the item count, so the 3- and 5-step runs are fixture variants (#3191).
  { name: 'ProcessStepsNumbered', layout: null, slug: 'ProcessStepsNumbered--steps-3', fixture: 'steps-3' },
  { name: 'ProcessStepsNumbered', layout: null, slug: 'ProcessStepsNumbered--steps-5', fixture: 'steps-5' },
  // Tier count is the item count, so the 2- and 4-tier runs are fixture variants (#3476).
  { name: 'TierCards', layout: null, slug: 'TierCards--tiers-2', fixture: 'tiers-2' },
  { name: 'TierCards', layout: null, slug: 'TierCards--tiers-4', fixture: 'tiers-4' },
  // Surface axis (brik-client-portal#8925): one block, `sectionPatch` merged over the
  // fixture section so each of the five `BlueprintSurface` values is browsable.
  ...['base', 'subtle', 'tint', 'inverse', 'brand'].map((surface) => ({
    name: 'CardGrid',
    layout: 'card-grid',
    slug: `CardGrid--card-grid-surface-${surface}`,
    sectionPatch: { surface },
  })),
  // The brand band re-points the primary button (white fill, brand text); CardGrid's
  // own CTAs sit inside light cards, so the `bds-button` proof is a Cta on each band.
  ...['base', 'brand'].map((surface) => ({
    name: 'Cta',
    layout: 'default',
    slug: `Cta--default-surface-${surface}`,
    sectionPatch: { surface },
  })),
  // Heading accent (brik-client-portal#8926): a `*word*` in the title renders as `<em>`.
  { name: 'CardGrid', layout: 'card-grid', slug: 'CardGrid--card-grid-accent', sectionPatch: { title: 'Featured *services*' } },
  { name: 'Cta', layout: 'default', slug: 'Cta--default-accent', sectionPatch: { title: 'Ready to *begin*?' } },
  // Accent on the dark bands, where the colour accent drops to italic-only (section-shell.css).
  ...['inverse', 'brand'].map((surface) => ({
    name: 'CardGrid',
    layout: 'card-grid',
    slug: `CardGrid--card-grid-accent-${surface}`,
    sectionPatch: { title: 'Featured *services*', surface },
  })),
  // Atmosphere hooks (brik-client-portal#8928): `ambient` stamps `data-ambient`, `edge: true`
  // stamps a bare `data-edge`. The markup is inert until an atmosphere stylesheet is loaded.
  { name: 'CardGrid', layout: 'card-grid', slug: 'CardGrid--card-grid-ambient-top-right', sectionPatch: { ambient: 'top-right' } },
  { name: 'CardGrid', layout: 'card-grid', slug: 'CardGrid--card-grid-edge', sectionPatch: { edge: true } },
];

/**
 * Output basename for a (block, layout) pair.
 *
 * The separator is `--`, not `.`, on purpose: `canonical-class-check`'s CSS
 * selector regex reads a dotted path segment as a class, so importing
 * `CardGrid.card-grid.html` made the story file look like it referenced a bare
 * `.card-grid` shadowing canonical `bds-card-grid`. `--` also matches the BEM
 * modifier the layout actually is.
 */
const slugFor = (name, layout) => (layout ? `${name}--${layout}` : name);

/** Lifts the body of the single `<style>` block out of an `.astro` source. */
function extractStyle(astroSource, name) {
  // Matches every `<style>` tag regardless of attributes, so a file that also
  // carries a `<style is:global>` companion block (brik-bds#2312 — Astro's
  // per-block escape hatch for a rule that must not be scoped, e.g. one that
  // now targets a sub-component's descendant rather than this file's own
  // literal markup) has both blocks concatenated into the one committed CSS
  // file a story imports. Most blocks still carry exactly one plain `<style>`
  // tag, so this is a superset of the old single-block match, not a behavior
  // change for them.
  const matches = [...astroSource.matchAll(/<style(?:\s[^>]*)?>([\s\S]*?)<\/style>/g)];
  if (matches.length === 0) throw new Error(`${name}.astro has no <style> block — codegen assumption broken`);
  return matches.map((m) => m[1].trim()).join('\n\n');
}

async function main() {
  const viteConfig = await getViteConfig({})({ command: 'serve', mode: 'development' });
  const server = await createServer({ ...viteConfig, root, server: { middlewareMode: true } });

  const { baseTheme, baseClientFacts, placeholderImage } = await server.ssrLoadModule(
    join(root, 'content-system/blueprints/react/_fixtures.ts'),
  );
  const { sectionFor } = await server.ssrLoadModule(join(astroDir, '__fixtures__/sections.ts'));

  if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });

  const emitted = [];

  const renderBlock = async (mod, name, layout, slug, axisProps = {}, slots = undefined, fixture = layout, sectionPatch = undefined) => {
    const container = await experimental_AstroContainer.create();
    const html = await container.renderToString(mod.default, {
      props: {
        theme: baseTheme,
        clientFacts: { ...baseClientFacts, heroImageUrl: placeholderImage(960, 1200, '#eaf1fb', '#1f3d70', name) },
        section: { ...sectionFor(name, fixture), ...sectionPatch },
        ...(layout ? { layout } : {}),
        ...axisProps,
      },
      ...(slots ? { slots } : {}),
    });

    // `data-astro-source-*` are dev annotations carrying absolute paths — they
    // would make the emitted HTML machine-specific and churn every diff.
    const clean = html
      .replace(/\sdata-astro-source-(file|loc)="[^"]*"/g, '')
      // A processed `<script>` (e.g. `_CountUp.astro`'s count-up runtime,
      // #2529) renders as a `?astro&type=script` module reference carrying the
      // absolute on-disk path — machine-specific (churns `--check` across
      // boxes) and dead in a static story anyway (the preview is the static
      // state). Same strip the SiteHeader block applies to its client script.
      .replace(/<script type="module" src="[^"]*\?astro&type=script[^"]*"><\/script>/g, '')
      .trim();
    writeFile(join(outDir, `${slug}.html`), `${clean}\n`);
    emitted.push(`${slug}.html`);
  };

  for (const { name, layouts } of BLOCKS) {
    const mod = await server.ssrLoadModule(join(astroDir, `${name}.astro`));
    const source = readFileSync(join(astroDir, `${name}.astro`), 'utf8');

    // One stylesheet per block — shared by every layout of that block, which is
    // what lets the three former per-layout files coexist (#2302).
    writeFile(join(outDir, `${name}.css`), `${extractStyle(source, name)}\n`);
    emitted.push(`${name}.css`);

    for (const layout of layouts) {
      await renderBlock(mod, name, layout, slugFor(name, layout));
    }
  }

  for (const { name, layout, slug, props, slots, fixture, sectionPatch } of AXIS_VARIANTS) {
    const mod = await server.ssrLoadModule(join(astroDir, `${name}.astro`));
    await renderBlock(mod, name, layout, slug, props, slots, fixture, sectionPatch);
  }

  // SiteHeader — the site-shell nav component. Not a blueprint (it takes direct
  // shell props, not BlueprintProps), but shipped in this package and browsable
  // as the real Astro output per #2431. ADR-039's pre-render mechanism governs
  // it too: #2339 decided the path once, and the shell component reuses it
  // rather than re-mocking — this is what retires `NavigationIASpec`. One entry
  // per `NAV_ARCHETYPE_VALUES`, so the whole vocabulary is browsable.
  {
    const { SITE_HEADER_FIXTURES } = await server.ssrLoadModule(
      join(astroDir, '__fixtures__/site-header.ts'),
    );
    const mod = await server.ssrLoadModule(join(astroDir, 'SiteHeader.astro'));
    const source = readFileSync(join(astroDir, 'SiteHeader.astro'), 'utf8');

    writeFile(join(outDir, 'SiteHeader.css'), `${extractStyle(source, 'SiteHeader')}\n`);
    emitted.push('SiteHeader.css');

    for (const props of SITE_HEADER_FIXTURES) {
      const container = await experimental_AstroContainer.create();
      const html = await container.renderToString(mod.default, { props });
      const clean = html
        .replace(/\sdata-astro-source-(file|loc)="[^"]*"/g, '')
        // SiteHeader ships a client `<script>` (scroll + drawer runtime); the
        // container emits it as a `<script src="…SiteHeader.astro?astro&type=
        // script…">` reference carrying the absolute on-disk path. That path is
        // machine-specific (churns `--check` across boxes) and dead in a static
        // story anyway — the preview is the top/rest state, not the runtime.
        .replace(/<script type="module" src="[^"]*\?astro&type=script[^"]*"><\/script>/g, '')
        .trim();
      writeFile(join(outDir, `SiteHeader--${props.slug ?? props.archetype}.html`), `${clean}\n`);
      emitted.push(`SiteHeader--${props.slug ?? props.archetype}.html`);
    }
  }

  // HeroMediaCard / HeroMediaCardImage / HeroMediaCardPrice — presentational
  // hero media-card partials `Hero.astro`'s `with-pricing-card` layout
  // composes for its right-hand column (brik-bds#2312). Not a dispatched
  // blueprint (no `blueprintKey`, no `BlueprintDispatcher` entry), so they
  // render off a dedicated fixture rather than `sections.ts`, following the
  // `SiteHeader` precedent above. Their classes (`bds-hero__*`) are already
  // covered by `Hero.css` (ADR-040 mirror) — no new stylesheet is emitted;
  // the stories import the same `__generated__/Hero.css` the `Hero` stories do.
  {
    const {
      HERO_MEDIA_CARD_IMAGE_FIXTURE,
      HERO_MEDIA_CARD_PRICE_FIXTURE,
      HERO_MEDIA_CARD_CTA_HTML,
      HERO_MEDIA_CARD_MISSING_FIXTURE,
    } = await server.ssrLoadModule(join(astroDir, '__fixtures__/hero-media-card.ts'));

    const imageMod = await server.ssrLoadModule(join(astroDir, 'HeroMediaCardImage.astro'));
    const priceMod = await server.ssrLoadModule(join(astroDir, 'HeroMediaCardPrice.astro'));
    const cardMod = await server.ssrLoadModule(join(astroDir, 'HeroMediaCard.astro'));

    const renderOne = async (mod, opts) => {
      const container = await experimental_AstroContainer.create();
      const html = await container.renderToString(mod.default, opts);
      return html.replace(/\sdata-astro-source-(file|loc)="[^"]*"/g, '').trim();
    };

    const imageHtml = await renderOne(imageMod, { props: HERO_MEDIA_CARD_IMAGE_FIXTURE });
    writeFile(join(outDir, 'HeroMediaCardImage.html'), `${imageHtml}\n`);
    emitted.push('HeroMediaCardImage.html');

    const priceHtml = await renderOne(priceMod, {
      props: HERO_MEDIA_CARD_PRICE_FIXTURE,
      slots: { default: HERO_MEDIA_CARD_CTA_HTML },
    });
    writeFile(join(outDir, 'HeroMediaCardPrice.html'), `${priceHtml}\n`);
    emitted.push('HeroMediaCardPrice.html');

    // The populated card composes the two partials above as its slotted
    // content — the same shape `Hero.astro` composes them in.
    const cardHtml = await renderOne(cardMod, {
      props: {},
      slots: { default: `${imageHtml}${priceHtml}` },
    });
    writeFile(join(outDir, 'HeroMediaCard.html'), `${cardHtml}\n`);
    emitted.push('HeroMediaCard.html');

    const cardMissingHtml = await renderOne(cardMod, { props: HERO_MEDIA_CARD_MISSING_FIXTURE });
    writeFile(join(outDir, 'HeroMediaCard--missing.html'), `${cardMissingHtml}\n`);
    emitted.push('HeroMediaCard--missing.html');
  }

  // GhlForm — a GoHighLevel form iframe (brik-client-portal#5364). Not a
  // dispatched blueprint (no `blueprintKey`), so it renders off direct props,
  // following the `SiteHeader` precedent. Its `bds-ghl-form` class is owned by
  // `components/ui/GhlForm/GhlForm.css`, imported by `_AstroFrame.tsx`.
  {
    const mod = await server.ssrLoadModule(join(astroDir, 'GhlForm.astro'));
    const container = await experimental_AstroContainer.create();
    const html = await container.renderToString(mod.default, {
      props: { formId: 'rvGeUFEFytjrjxr7XiDE', formName: 'Contact Us', height: 838 },
    });
    writeFile(join(outDir, 'GhlForm.html'), `${html.replace(/\sdata-astro-source-(file|loc)="[^"]*"/g, '').trim()}\n`);
    emitted.push('GhlForm.html');
  }

  // Decor axis (brik-client-portal#8930) — rendered by the DISPATCHER, not a block, so these
  // go through `BlueprintDispatcher.astro` rather than `renderBlock`. `no-decor` is the same
  // section through the dispatcher with no `decor`: the story-side test pins it byte-identical
  // to the bare `CardGrid--card-grid.html`, which is the "additive" proof for this rail.
  {
    const mod = await server.ssrLoadModule(join(astroDir, 'BlueprintDispatcher.astro'));
    const art = placeholderImage(512, 512, '#cfe8d5', '#2f6b45', 'decor');
    const cardGrid = (patch) => ({ ...sectionFor('CardGrid', 'card-grid'), ...patch });
    const runs = [
      { slug: 'BlueprintDispatcher--no-decor', sections: [cardGrid({})] },
      {
        slug: 'BlueprintDispatcher--decor-edge-start',
        // A band above, so the art straddling the top edge has something to overlap.
        sections: [
          cardGrid({ sectionKey: 'above', surface: 'subtle', title: 'The band above' }),
          cardGrid({ decor: { src: art, placement: 'edge-start' } }),
        ],
      },
      {
        slug: 'BlueprintDispatcher--decor-spot-end',
        sections: [cardGrid({ surface: 'tint', decor: { src: art, placement: 'spot-end' } })],
      },
    ];
    for (const { slug, sections } of runs) {
      const container = await experimental_AstroContainer.create();
      const html = await container.renderToString(mod.default, {
        props: {
          sections,
          theme: baseTheme,
          clientFacts: { ...baseClientFacts, heroImageUrl: placeholderImage(960, 1200, '#eaf1fb', '#1f3d70', 'CardGrid') },
        },
      });
      writeFile(join(outDir, `${slug}.html`), `${html.replace(/\sdata-astro-source-(file|loc)="[^"]*"/g, '').trim()}\n`);
      emitted.push(`${slug}.html`);
    }
  }

  await assertDispatcherRendersEveryKey(server, {
    theme: baseTheme,
    clientFacts: baseClientFacts,
    placeholderImage,
    sectionFor,
  });

  await assertFieldContracts(server, {
    theme: baseTheme,
    clientFacts: baseClientFacts,
    placeholderImage,
    sectionFor,
  });

  await server.close();
  assertStylesheetCoverage();
  return emitted;
}

/**
 * Field-contract gate (brik-bds#3810). Every blueprint page renders its
 * `Content` table from `BLUEPRINT_FIELD_CONTRACTS`, so a declared field the
 * block no longer reads would put a wrong field in front of the agent that
 * builds a site section from the page.
 *
 * Renders every canonical fixture through `BlueprintDispatcher` with its
 * `section` and `clientFacts` wrapped in a read-recording Proxy, unions the
 * reads per blueprint key, and fails on any declared Astro-rail field no
 * fixture of that key read. A slot field is checked against the block's
 * source instead, since a slot is never in `section`. React-only fields are
 * traced in `content-system/blueprints/field-contracts.test.ts`.
 */
async function assertFieldContracts(server, { theme, clientFacts, placeholderImage, sectionFor }) {
  const { BLUEPRINT_FIELD_CONTRACTS, traceFieldReads, unreadDeclaredFields } = await server.ssrLoadModule(
    join(root, 'content-system/blueprints/field-contracts.ts'),
  );
  const { TRACE_ONLY_SECTIONS } = await server.ssrLoadModule(join(astroDir, '__fixtures__/sections.ts'));
  const mod = await server.ssrLoadModule(join(astroDir, 'BlueprintDispatcher.astro'));

  const runs = [
    ...BLOCKS.flatMap(({ name, layouts }) => layouts.map((l) => ({ name, section: sectionFor(name, l) }))),
    ...AXIS_VARIANTS.map(({ name, layout, fixture = layout, sectionPatch }) => ({
      name,
      section: { ...sectionFor(name, fixture), ...sectionPatch },
    })),
    ...TRACE_ONLY_SECTIONS.map(({ block, section }) => ({ name: block, section })),
  ];

  const traced = new Map();
  const blockOf = new Map();
  for (const { name, section } of runs) {
    const key = section.visualNotes?.blueprintKey;
    if (!key) continue;
    if (!traced.has(key)) traced.set(key, new Set());
    blockOf.set(key, name);
    const seen = traced.get(key);
    const container = await experimental_AstroContainer.create();
    await container.renderToString(mod.default, {
      props: {
        sections: [traceFieldReads(section, 'section', seen)],
        clientFacts: traceFieldReads(
          { ...clientFacts, heroImageUrl: placeholderImage(960, 1200, '#eaf1fb', '#1f3d70', 'trace') },
          'clientFacts',
          seen,
        ),
        theme,
      },
    });
  }

  const failures = [];
  for (const [key, fields] of Object.entries(BLUEPRINT_FIELD_CONTRACTS)) {
    const seen = traced.get(key);
    if (!seen) {
      failures.push(`${key}: no canonical fixture dispatches this key, so its fields cannot be traced`);
      continue;
    }
    for (const path of unreadDeclaredFields(fields, seen, 'astro')) {
      failures.push(`${key}: declares \`${path}\`, which no ${blockOf.get(key)} fixture read`);
    }
    const source = readFileSync(join(astroDir, `${blockOf.get(key)}.astro`), 'utf8');
    for (const { path } of fields.filter((f) => f.source === 'slot')) {
      if (!source.includes(`Astro.slots.has('${path}')`) && !source.includes(`<slot name="${path}"`)) {
        failures.push(`${key}: declares the slot \`${path}\`, which ${blockOf.get(key)}.astro does not read`);
      }
    }
  }

  if (failures.length > 0) {
    console.error('✗ A blueprint field contract declares a field its block does not read:');
    for (const f of failures) console.error(`    ${f}`);
    console.error('\n  Fix content-system/blueprints/field-contracts.ts, or enrich the fixture in');
    console.error('  content-system/blueprints/astro/__fixtures__/sections.ts when the read sits behind a guard.');
    process.exit(1);
  }
}

/**
 * Coverage gate (#2496, ADR-039 §Enforcement guardrail 3). Renders every
 * canonical section fixture through `BlueprintDispatcher` — the one component a
 * client page imports — and fails if any section falls back to
 * `<BlueprintFallback>` (it stamps `data-blueprint-unknown-key`).
 *
 * The block loop above renders each block component directly, so it can never
 * exercise the dispatcher's registry lookup. This does: a fixture key drifting
 * out of `BLUEPRINT_REGISTRY`, or a registry entry removed while a fixture still
 * references it, turns the marker up here rather than in a shipped client
 * `dist/` (where `check-unknown-blueprint-keys.mjs --root dist` is the same gate
 * on the client side). Runs in `verify:astro-stories`, so no new CI job.
 */
async function assertDispatcherRendersEveryKey(server, { theme, clientFacts, placeholderImage, sectionFor }) {
  const mod = await server.ssrLoadModule(join(astroDir, 'BlueprintDispatcher.astro'));
  const sections = BLOCKS.flatMap(({ name, layouts }) => layouts.map((l) => sectionFor(name, l)));
  const container = await experimental_AstroContainer.create();
  const html = await container.renderToString(mod.default, {
    props: {
      sections,
      clientFacts: { ...clientFacts, heroImageUrl: placeholderImage(960, 1200, '#eaf1fb', '#1f3d70', 'dispatch') },
      theme,
    },
  });

  if (containsUnknownKey(html)) {
    console.error(`✗ BlueprintDispatcher fell back on a canonical fixture — ${UNKNOWN_KEY_ATTR} rendered.`);
    console.error('  A section fixture references a blueprintKey not in BLUEPRINT_REGISTRY (content-system/blueprints/astro/BlueprintDispatcher.astro).');
    console.error('  Wire the key (registry + WIRED_BLUEPRINT_KEYS) or fix the fixture.');
    process.exit(1);
  }
}

/**
 * Every `bds-*` root class the rail emits must resolve to a stylesheet the story
 * shell imports. Blueprints reach for BDS components directly (`bds-button`,
 * `bds-breadcrumb`, `bds-service-tag`) — in a real site the consumer's BDS
 * stylesheet covers them, but in Storybook only the React component module pulls
 * that CSS in, and an Astro story never imports one.
 *
 * Without this check a block that reaches for a fourth component renders
 * unstyled and no gate notices. That is not hypothetical: the first cut of this
 * codegen shipped `Hero` with its CTA as a bare underlined link, because
 * `Button.css` had nowhere to come from.
 */
function assertStylesheetCoverage() {
  const shell = readFileSync(join(astroDir, '_AstroFrame.tsx'), 'utf8');
  const blockHtml = [
    ...BLOCKS.flatMap(({ name, layouts }) => layouts.map((l) => slugFor(name, l))),
    ...AXIS_VARIANTS.map(({ slug }) => slug),
  ].map((slug) => readFileSync(join(outDir, `${slug}.html`), 'utf8'));
  // SiteHeader's generated markup is checked too, so a future edit that reaches
  // for a BDS component class (`bds-button`, …) is caught even though today it
  // emits only its own `bp-site-header__*` classes.
  const shellHtml = readdirSync(outDir)
    .filter((f) => f.startsWith('SiteHeader--') && f.endsWith('.html'))
    .map((f) => readFileSync(join(outDir, f), 'utf8'));
  // HeroMediaCard / -Image / -Price (brik-bds#2312) — not a BLOCKS entry (no
  // `blueprintKey`), so scanned explicitly here alongside SiteHeader.
  const heroMediaCardHtml = ['HeroMediaCardImage.html', 'HeroMediaCardPrice.html', 'HeroMediaCard.html', 'HeroMediaCard--missing.html']
    .map((f) => readFileSync(join(outDir, f), 'utf8'));
  const ghlFormHtml = [readFileSync(join(outDir, 'GhlForm.html'), 'utf8')];
  const html = [...blockHtml, ...shellHtml, ...heroMediaCardHtml, ...ghlFormHtml].join('\n');

  // Root class only — `bds-hero__title` and `bds-button--variant-primary` are covered by
  // whatever stylesheet owns `bds-hero` / `bds-button`.
  const roots = new Set([...html.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/))
    .filter((c) => c.startsWith('bds-'))
    .map((c) => c.split(/--|__/)[0]));

  // A block's own `<style>` is emitted beside it and imported by its story file.
  const ownedByBlock = new Set(BLOCKS.map(({ name }) =>
    `bds-${name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()}`));

  // Components whose CSS the shell imports, as bare lowercase names: Button, …
  // Two import shapes: BDS components (`components/ui/<Name>/<file>.css`) and
  // blueprint-local primitives whose CSS is single-sourced on the React rail
  // (`../react/<Name>.css`, e.g. `BlockMedia.css` for the media axis, #2493).
  const shellComponents = new Set([
    ...[...shell.matchAll(/components\/ui\/(\w+)\/\w+\.css/g)].map((m) => m[1].toLowerCase()),
    ...[...shell.matchAll(/\.\.\/react\/(\w+)\.css/g)].map((m) => m[1].toLowerCase()),
  ]);
  const shellHasSectionShell = shell.includes('section-shell.css');

  const uncovered = [...roots].filter((cls) => {
    if (ownedByBlock.has(cls)) return false;
    const stem = cls.replace(/^bds-/, '').replace(/-/g, '');
    // section-shell.css owns the shared section chrome + the utilities (ADR-021).
    if (shellHasSectionShell && /^(blueprintsection|visuallyhidden)$/.test(stem)) return false;
    return !shellComponents.has(stem);
  });

  if (uncovered.length > 0) {
    console.error('✗ Generated markup uses classes no imported stylesheet covers:');
    for (const c of uncovered) console.error(`    ${c}`);
    console.error('\n  Add the owning stylesheet to content-system/blueprints/astro/_AstroFrame.tsx');
    process.exit(1);
  }
}

const drift = [];

function writeFile(path, contents) {
  if (CHECK) {
    const current = existsSync(path) ? readFileSync(path, 'utf8') : null;
    if (current !== contents) drift.push(path.replace(`${root}/`, ''));
    return;
  }
  writeFileSync(path, contents);
}

const emitted = await main();

if (CHECK && drift.length > 0) {
  console.error('✗ Generated Astro blueprint output is stale:');
  for (const f of drift) console.error(`    ${f}`);
  console.error('\n  Run: npm run render:astro-stories');
  process.exit(1);
}

console.log(
  CHECK
    ? `✓ Generated Astro blueprint output is current (${emitted.length} files)`
    : `✓ Rendered ${emitted.length} files to content-system/blueprints/astro/__generated__/`,
);
