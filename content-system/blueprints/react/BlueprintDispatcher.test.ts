/**
 * React rail parity with the Astro rail (brik-bds#2352, AC1 + AC2).
 *
 * Since #2302 the Astro rail is one component per BLOCK with the layout as a
 * prop, and `BlueprintDispatcher.astro` maps key → (block, layout). This pins
 * the React rail to the same shape, and pins its rendered markup:
 *
 *   1. Every blueprint key, dispatched through `<BlueprintDispatcher>`, renders
 *      the committed golden markup in `__golden__/`. The goldens were captured
 *      from the per-key adapters this collapse deleted, so a green run proves
 *      the collapse changed no DOM, class or attribute.
 *   2. Each generic block, called directly with `section` + `layout` (the same
 *      props the dispatcher passes), renders the SAME markup as the dispatcher
 *      — so the layout branch lives in the block, not in a per-key wrapper.
 *      (These never write a golden: only the dispatcher tests may, so a broken
 *      block cannot overwrite the baseline it is compared to.)
 *
 * JSX is avoided to keep this a `.test.ts` file (the `content-system` vitest
 * project's include glob is `**\/*.test.ts`).
 */
import { describe, it, expect } from 'vitest';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import libraryJson from '../../../blueprints/blueprint-library.json';

import type {
  BlueprintProps,
  BlueprintSection,
  BlueprintSectionContent,
  BlueprintSectionDecor,
  ClientFacts,
  KnownBlueprintKey,
} from '../astro/types';
import {
  GALLERY_MAX_ITEMS,
  GALLERY_MIN_ITEMS,
  WIRED_BLUEPRINT_KEYS,
  resolveSectionTitles,
  visibleGalleryItems,
} from '../astro/types';
import { Narrative } from './Narrative';
import { BlueprintDispatcher } from './BlueprintDispatcher';
import { CalloutPanel } from './CalloutPanel';
import { CardGrid } from './CardGrid';
import { Cta } from './Cta';
import { GalleryMasonry } from './GalleryMasonry';
import { TierCards } from './TierCards';
import { CenteredProfileGrid } from './CenteredProfileGrid';
import { Features } from './Features';
import { Hero } from './Hero';
import { HeroSplitImageCardOverlay } from './HeroSplitImageCardOverlay';
import { baseClientFacts, baseTheme } from './_fixtures';

/* ─── Fixtures ─────────────────────────────────────────────────── */

const section = (
  blueprintKey: KnownBlueprintKey,
  sectionKey: string,
  rest: Partial<BlueprintSectionContent> & { title?: string | null; subtitle?: string | null },
): BlueprintSection => ({
  sectionKey,
  sectionType: 'content_block',
  title: 'A clear, compelling headline',
  subtitle: 'Eyebrow',
  body: 'Supporting copy that sets the type rhythm.',
  cta: { label: 'Learn more', url: '#go' },
  items: [],
  visualNotes: {
    blueprintKey,
    moodKeywords: [],
    layoutBlueprint: blueprintKey,
    imageOpportunity: null,
    illustrationOpportunity: null,
  },
  ...rest,
});

const facts = (rest: Partial<ClientFacts> = {}): ClientFacts => ({
  ...baseClientFacts,
  phone: '(555) 123-4567',
  email: 'hello@acme.test',
  heroImageUrl: '/hero.jpg',
  ...rest,
});

const serviceItems: BlueprintSection['items'] = [
  { title: 'With image', description: 'Has an image, a category and options.', href: '/a', imageUrl: '/a.jpg', imageAlt: 'A', category: 'marketing', hasOptions: true },
  { title: 'Category only', description: 'No image, so the ServiceTag icon fills the media frame.', href: '/b', category: 'brand' },
  { title: 'Bare', description: '' },
];

const teamItems: BlueprintSection['items'] = [
  {
    title: 'Dr. Ada Lovelace',
    description: 'Leads clinical strategy and mentors the care team.',
    role: 'Host',
    organisation: 'Acme Health',
    imageUrl: '/ada.jpg',
    imageAlt: 'Portrait of Dr. Ada Lovelace',
  },
  { title: 'Grace Hopper', description: '', role: 'Speaker' },
  { title: 'Alan Turing', description: 'Builds the systems behind the practice.', organisation: 'Acme Labs' },
];

const tierItems = (n: number): BlueprintSection['items'] =>
  Array.from({ length: n }, (_, i) => ({
    title: `Tier ${i + 1}`,
    description: i === 0 ? 'A short tagline' : '',
    stat: `Label ${i + 1}`,
    features: [`Feature ${i + 1}a`, `Feature ${i + 1}b`],
    ...(i === 0 ? {} : { href: `/tier-${i + 1}` }),
  }));

const galleryItems = (n: number): BlueprintSection['items'] =>
  Array.from({ length: n }, (_, i) => ({
    title: `Photo ${i + 1}`,
    description: i % 2 === 0 ? `Caption ${i + 1}` : '',
    imageUrl: `/photo-${i + 1}.jpg`,
    ...(i === 0 ? { imageAlt: 'A described photo' } : {}),
  }));

interface Case {
  /** Golden file name under `__golden__/`. */
  name: string;
  key: KnownBlueprintKey;
  section: BlueprintSection;
  clientFacts: ClientFacts;
  /** Set for the keys that collapse into a generic block; the direct call. */
  direct?: { block: ComponentType<any>; props: Record<string, unknown> };
}

const CASES: Case[] = [
  {
    name: 'hero_split',
    key: 'hero_split',
    section: section('hero_split', 'hero', {}),
    clientFacts: facts(),
    direct: { block: Hero, props: { layout: 'split', blueprintKey: 'hero_split' } },
  },
  {
    name: 'hero_split-missing-image',
    key: 'hero_split',
    section: section('hero_split', 'hero-missing', {}),
    clientFacts: facts({ heroImageUrl: null }),
    direct: { block: Hero, props: { layout: 'split', blueprintKey: 'hero_split' } },
  },
  {
    name: 'hero_interior_minimal',
    key: 'hero_interior_minimal',
    section: section('hero_interior_minimal', 'interior', { cta: null }),
    clientFacts: facts(),
    direct: { block: Hero, props: { layout: 'interior-minimal', blueprintKey: 'hero_interior_minimal' } },
  },
  {
    name: 'card_grid',
    key: 'card_grid',
    section: section('card_grid', 'grid', { items: serviceItems }),
    clientFacts: facts(),
    direct: { block: CardGrid, props: { layout: 'card-grid' } },
  },
  {
    name: 'card_grid-accent',
    key: 'card_grid',
    section: section('card_grid', 'grid', { items: serviceItems, title: 'Care that *feels* human' }),
    clientFacts: facts(),
    direct: { block: CardGrid, props: { layout: 'card-grid' } },
  },
  {
    name: 'two_column_detail',
    key: 'two_column_detail',
    section: section('two_column_detail', 'two-col', { items: serviceItems }),
    clientFacts: facts(),
    direct: { block: CardGrid, props: { layout: 'two-column-list' } },
  },
  {
    name: 'callout_split',
    key: 'callout_split',
    section: section('callout_split', 'callout', {
      items: [{ title: 'Monthly Support Plan', description: 'What the cadence covers.' }],
    }),
    clientFacts: facts(),
    direct: { block: CalloutPanel, props: {} },
  },
  {
    name: 'callout_split-no-plan',
    key: 'callout_split',
    section: section('callout_split', 'callout-bare', { cta: null }),
    clientFacts: facts(),
    direct: { block: CalloutPanel, props: {} },
  },
  {
    name: 'feature_grid',
    key: 'feature_grid',
    section: section('feature_grid', 'features', {
      items: [
        { title: 'Image', description: 'With an image.', href: '/a', imageUrl: '/a.jpg', imageAlt: 'A' },
        { title: 'Service line', description: 'ServiceTag fallback.', serviceLine: 'marketing' },
        { title: 'Blank', description: '' },
      ],
    }),
    clientFacts: facts(),
    direct: { block: Features, props: { blueprintKey: 'feature_grid' } },
  },
  {
    name: 'story_split',
    key: 'story_split',
    section: section('story_split', 'about', {
      items: [{ title: 'Sample Quote, Role', description: 'A short pull-quote.' }],
    }),
    clientFacts: facts(),
    direct: { block: Narrative, props: { blueprintKey: 'story_split' } },
  },
  {
    name: 'story_split-narrative-only',
    key: 'story_split',
    section: section('story_split', 'about-narrative', {}),
    clientFacts: facts(),
    direct: { block: Narrative, props: { blueprintKey: 'story_split' } },
  },
  {
    name: 'cta_centered',
    key: 'cta_centered',
    section: section('cta_centered', 'cta', {}),
    clientFacts: facts(),
    direct: { block: Cta, props: { layout: 'default', blueprintKey: 'cta_centered' } },
  },
  {
    name: 'cta_centered-accent',
    key: 'cta_centered',
    section: section('cta_centered', 'cta', { title: 'Ready to *begin*?' }),
    clientFacts: facts(),
    direct: { block: Cta, props: { layout: 'default', blueprintKey: 'cta_centered' } },
  },
  {
    name: 'cta_centered-no-body',
    key: 'cta_centered',
    section: section('cta_centered', 'cta-bare', { body: null, cta: null }),
    clientFacts: facts(),
    direct: { block: Cta, props: { layout: 'default', blueprintKey: 'cta_centered' } },
  },
  {
    name: 'cta_split_contact',
    key: 'cta_split_contact',
    section: section('cta_split_contact', 'cta-split', {}),
    clientFacts: facts(),
    direct: { block: Cta, props: { layout: 'split', blueprintKey: 'cta_split_contact' } },
  },
  {
    name: 'cta_split_contact-missing-facts',
    key: 'cta_split_contact',
    section: section('cta_split_contact', 'cta-split-missing', {}),
    clientFacts: facts({ phone: null, email: null }),
    direct: { block: Cta, props: { layout: 'split', blueprintKey: 'cta_split_contact' } },
  },
  // Keys that are NOT collapsed — pinned through the dispatcher only, so the
  // registry rewrite cannot move them.
  {
    name: 'hero_split_image_card_overlay',
    key: 'hero_split_image_card_overlay',
    section: section('hero_split_image_card_overlay', 'overlay', {
      breadcrumb: [{ label: 'Home', href: '/' }, { label: 'Services' }],
      serviceLine: 'marketing',
      priceCard: {
        imageUrl: '/card.jpg',
        priceLabel: 'Starting at',
        price: '$99/mo',
        cta: { label: 'Get started', url: '#start' },
      },
    }),
    clientFacts: facts(),
  },
  {
    name: 'stats_bar',
    key: 'stats_bar',
    section: section('stats_bar', 'stats', {
      items: [
        { title: '120+', description: 'Projects' },
        { title: '15', description: 'Years' },
      ],
    }),
    clientFacts: facts(),
  },
  {
    name: 'testimonials_featured_large',
    key: 'testimonials_featured_large',
    section: section('testimonials_featured_large', 'testimonial', {
      items: [{ title: 'Sample Name', description: 'A featured quote.' }],
    }),
    clientFacts: facts(),
  },
  {
    name: 'logo_wall',
    key: 'logo_wall',
    section: section('logo_wall', 'logos', {
      items: [
        { title: 'Acme', description: '', imageUrl: '/acme.svg' },
        { title: 'Globex', description: '', imageUrl: '/globex.svg' },
      ],
    }),
    clientFacts: facts(),
  },
  {
    name: 'centered_profile_grid',
    key: 'centered_profile_grid',
    section: section('centered_profile_grid', 'team', {
      sectionType: 'team',
      items: teamItems,
    }),
    clientFacts: facts(),
    direct: { block: CenteredProfileGrid, props: { blueprintKey: 'centered_profile_grid' } },
  },
  {
    name: 'masonry_gallery',
    key: 'masonry_gallery',
    section: section('masonry_gallery', 'gallery', {
      sectionType: 'gallery',
      items: galleryItems(4),
    }),
    clientFacts: facts(),
    direct: { block: GalleryMasonry, props: { blueprintKey: 'masonry_gallery' } },
  },
  {
    name: 'tier_cards',
    key: 'tier_cards',
    section: section('tier_cards', 'pricing', {
      sectionType: 'pricing',
      cta: { label: 'Choose tier', url: '/start' },
      items: tierItems(3),
    }),
    clientFacts: facts(),
    direct: { block: TierCards, props: { blueprintKey: 'tier_cards' } },
  },
];

const golden = (name: string) => `./__golden__/${name}.golden`;
const dispatch = (c: Case) =>
  renderToStaticMarkup(
    createElement(BlueprintDispatcher, {
      sections: [c.section],
      clientFacts: c.clientFacts,
      theme: baseTheme,
    }),
  );

/* ─── Tests ────────────────────────────────────────────────────── */

describe('BlueprintDispatcher (React) — key → (block, layout), markup pinned (#2352)', () => {
  it('covers every wired blueprint key that declares the react rail', () => {
    const covered = new Set(CASES.map((c) => c.key));
    // A key declaring `rails: ["astro"]` (#872) has no React block to pin.
    const astroOnly = new Set(
      (libraryJson.blueprints as { key: string; rails?: string[] }[])
        .filter((bp) => bp.rails && !bp.rails.includes('react'))
        .map((bp) => bp.key),
    );
    expect([...WIRED_BLUEPRINT_KEYS].filter((k) => !astroOnly.has(k) && !covered.has(k))).toEqual([]);
  });

  for (const c of CASES) {
    it(`dispatches ${c.name} to its golden markup`, async () => {
      await expect(dispatch(c)).toMatchFileSnapshot(golden(c.name));
    });
  }

  it('renders the fallback for an unknown key', () => {
    const html = renderToStaticMarkup(
      createElement(BlueprintDispatcher, {
        sections: [{ ...CASES[0].section, visualNotes: null }],
        clientFacts: facts(),
        theme: baseTheme,
      }),
    );
    expect(html).toContain('data-blueprint-unknown-key');
  });
});

describe('generic blocks render a section directly via `layout` (#2352)', () => {
  for (const c of CASES.filter((x) => x.direct)) {
    const { block, props } = c.direct!;
    it(`${c.name}: <${block.displayName ?? block.name} ${JSON.stringify(props)}> renders what the dispatcher renders`, () => {
      const blueprintProps: BlueprintProps = {
        section: c.section,
        clientFacts: c.clientFacts,
        theme: baseTheme,
      };
      const html = renderToStaticMarkup(createElement(block, { ...blueprintProps, ...props }));
      expect(html).toBe(dispatch(c));
    });
  }
});

describe('masonry_gallery renders 3 to 12 items', () => {
  const html = (n: number) =>
    dispatch({
      name: 'gallery-n',
      key: 'masonry_gallery',
      section: section('masonry_gallery', 'gallery-n', { sectionType: 'gallery', items: galleryItems(n) }),
      clientFacts: facts(),
    });
  const figures = (markup: string) => (markup.match(/<figure/g) ?? []).length;

  it('pins the bounds at 3 and 12', () => {
    expect([GALLERY_MIN_ITEMS, GALLERY_MAX_ITEMS]).toEqual([3, 12]);
  });

  it('visibleGalleryItems keeps the first 12 and drops a set under 3', () => {
    expect(visibleGalleryItems(galleryItems(2))).toEqual([]);
    expect(visibleGalleryItems(galleryItems(3))).toHaveLength(3);
    expect(visibleGalleryItems(galleryItems(20))).toHaveLength(12);
  });

  it('renders every item from 3 to 12, caps at 12, and renders nothing under 3', () => {
    expect(figures(html(3))).toBe(3);
    expect(figures(html(12))).toBe(12);
    expect(figures(html(13))).toBe(12);
    expect(html(2)).toBe('');
  });

  it('falls back to the title for alt text and omits an empty caption', () => {
    const markup = html(3);
    expect(markup).toContain('alt="A described photo"');
    expect(markup).toContain('alt="Photo 2"');
    expect(markup.match(/<figcaption/g)).toHaveLength(2);
  });
});

describe('centered_profile_grid carries the speaker fields', () => {
  it('renders name, role, organisation, bio and avatar with alt', () => {
    const markup = dispatch(CASES.find((c) => c.name === 'centered_profile_grid')!);
    for (const text of ['Dr. Ada Lovelace', 'Host', 'Acme Health', 'Leads clinical strategy']) {
      expect(markup).toContain(text);
    }
    expect(markup).toContain('alt="Portrait of Dr. Ada Lovelace"');
  });
});

describe('tier_cards renders 2, 3 and 4 tiers', () => {
  const html = (n: number) =>
    dispatch({
      name: `tier_cards_${n}`,
      key: 'tier_cards',
      section: section('tier_cards', `tiers-${n}`, {
        sectionType: 'pricing',
        cta: { label: 'Choose tier', url: '/start' },
        items: tierItems(n),
      }),
      clientFacts: facts(),
    });

  for (const n of [2, 3, 4]) {
    it(`${n} tiers: one card, one price label, one feature list and one action each`, () => {
      const markup = html(n);
      expect(markup.match(/class="bds-tier-cards__card"/g)).toHaveLength(n);
      expect(markup.match(/class="bds-tier-cards__price"/g)).toHaveLength(n);
      expect(markup.match(/class="bds-tier-cards__features"/g)).toHaveLength(n);
      expect(markup.match(/bds-button--variant-primary/g)).toHaveLength(n);
      expect(markup).toContain(`bds-tier-cards--cols-${n}`);
    });
  }

  it('renders the price label it is given, falls back to the section CTA url, hides an empty tagline', () => {
    const markup = html(2);
    expect(markup).toContain('Label 1');
    expect(markup).toContain('href="/start"');
    expect(markup).toContain('href="/tier-2"');
    expect(markup.match(/class="bds-tier-cards__tagline"/g)).toHaveLength(1);
  });

  it('renders no price element and no action when the tier supplies neither', () => {
    const markup = dispatch({
      name: 'tier_cards_bare',
      key: 'tier_cards',
      section: section('tier_cards', 'tiers-bare', {
        sectionType: 'pricing',
        cta: null,
        items: [{ title: 'Bare', description: '' }, { title: 'Bare two', description: '' }],
      }),
      clientFacts: facts(),
    });
    expect(markup).not.toContain('bds-tier-cards__price');
    expect(markup).not.toContain('bds-button');
  });
});

describe('deprecated `heading` / `subheading` spelling still renders (#2563)', () => {
  const deprecated = (s: BlueprintSection): BlueprintSection => {
    const { title, subtitle, ...rest } = s as Extract<BlueprintSection, { title: string | null }>;
    return { ...rest, heading: title, subheading: subtitle };
  };

  for (const c of CASES) {
    it(`${c.name}: the deprecated spelling renders what the canonical spelling renders`, () => {
      expect(dispatch({ ...c, section: deprecated(c.section) })).toBe(dispatch(c));
    });
  }

  it('resolveSectionTitles reads either spelling, and null stays null', () => {
    const base = CASES[0].section;
    expect(resolveSectionTitles(base)).toEqual({
      title: 'A clear, compelling headline',
      subtitle: 'Eyebrow',
    });
    expect(resolveSectionTitles(deprecated(base))).toEqual({
      title: 'A clear, compelling headline',
      subtitle: 'Eyebrow',
    });
    expect(resolveSectionTitles(section('cta_centered', 'nulls', { title: null, subtitle: null }))).toEqual({
      title: null,
      subtitle: null,
    });
  });

  it('a section mixing the two spellings fails to typecheck', () => {
    const { title, subtitle, ...content } = CASES[0].section as Extract<BlueprintSection, { title: string | null }>;
    // @ts-expect-error — canonical `title` with deprecated `subheading`
    const mixedA: BlueprintSection = { ...content, title, subheading: subtitle };
    // @ts-expect-error — both spellings of the title
    const mixedB: BlueprintSection = { ...content, title, subtitle, heading: title };
    expect([mixedA, mixedB]).toHaveLength(2);
  });
});

describe('mediaPosition / orientation section axes reach the dispatched path (#3051)', () => {
  const axisCase = (name: string, rest: Partial<BlueprintSectionContent>): Case => {
    const base = CASES.find((x) => x.name === name)!;
    return { ...base, section: { ...base.section, ...rest } };
  };

  it('hero_split: non-default axes emit their attributes; vertical defaults media to 16-9', () => {
    const start = dispatch(axisCase('hero_split', { mediaPosition: 'start' }));
    expect(start).toContain('data-media-position="start"');
    expect(start).not.toContain('data-orientation');
    expect(start).toContain('ratio-4-5');

    const vertical = dispatch(axisCase('hero_split', { orientation: 'vertical' }));
    expect(vertical).toContain('data-orientation="vertical"');
    expect(vertical).toContain('ratio-16-9');
  });

  it('hero_interior_minimal: the axes are split-only and never emitted', () => {
    const html = dispatch(axisCase('hero_interior_minimal', { mediaPosition: 'start', orientation: 'vertical' }));
    expect(html).not.toContain('data-media-position');
    expect(html).not.toContain('data-orientation');
  });

  it('story_split: the axes reach the narrative section', () => {
    const html = dispatch(axisCase('story_split', { mediaPosition: 'start', orientation: 'vertical' }));
    expect(html).toContain('data-media-position="start"');
    expect(html).toContain('data-orientation="vertical"');
  });

  it('default values emit nothing, so existing markup is unchanged', () => {
    const c = CASES.find((x) => x.name === 'hero_split')!;
    expect(dispatch(axisCase('hero_split', { mediaPosition: 'end', orientation: 'horizontal' }))).toBe(dispatch(c));
  });
});

describe('decor axis — rendered once, at the dispatcher (brik-client-portal#8930)', () => {
  const decorCase = (name: string, decor?: BlueprintSectionDecor): Case => {
    const base = CASES.find((x) => x.name === name)!;
    return { ...base, section: { ...base.section, ...(decor ? { decor } : {}) } };
  };
  const decor: BlueprintSectionDecor = { src: '/art/leaf.svg', placement: 'edge-start' };

  it('no `decor` renders no wrapper, byte-identical to the bare block', () => {
    for (const name of ['hero_split', 'card_grid', 'cta_centered']) {
      const html = dispatch(decorCase(name));
      expect(html).not.toContain('bp-section-decor');
      const c = CASES.find((x) => x.name === name)!;
      expect(html).toBe(dispatch(c));
    }
  });

  it('an explicit `decor: undefined` is the same as an omitted one', () => {
    const c = CASES.find((x) => x.name === 'card_grid')!;
    const html = dispatch({ ...c, section: { ...c.section, decor: undefined } });
    expect(html).toBe(dispatch(c));
  });

  it('`decor` wraps the block with a decorative, hidden image', () => {
    const html = dispatch(decorCase('card_grid', decor));
    const bare = dispatch(decorCase('card_grid'));
    expect(html).toContain('<div class="bp-section-decor" data-decor-placement="edge-start">');
    expect(html).toContain(
      '<img class="bp-section-decor__art" src="/art/leaf.svg" alt="" aria-hidden="true" loading="lazy" decoding="async"/>',
    );
    // The block is rendered inside the wrapper, unchanged.
    expect(html).toBe(
      `<div class="bp-section-decor" data-decor-placement="edge-start"><img class="bp-section-decor__art" src="/art/leaf.svg" alt="" aria-hidden="true" loading="lazy" decoding="async"/>${bare}</div>`,
    );
  });

  it('stamps each placement', () => {
    for (const placement of ['edge-start', 'edge-end', 'spot-start', 'spot-end'] as const) {
      const html = dispatch(decorCase('cta_centered', { src: '/a.svg', placement }));
      expect(html).toContain(`data-decor-placement="${placement}"`);
    }
  });

  it('wraps the fallback too (an unknown key still carries its decor)', () => {
    const c = CASES[0];
    const html = renderToStaticMarkup(
      createElement(BlueprintDispatcher, {
        sections: [{ ...c.section, visualNotes: null, decor }],
        clientFacts: facts(),
        theme: baseTheme,
      }),
    );
    expect(html).toContain('bp-section-decor');
    expect(html).toContain('data-blueprint-unknown-key');
  });
});

describe('atmosphere hooks — ambient and edge stamped on the section root (brik-client-portal#8928)', () => {
  // The blocks that stamp `data-surface` are the blocks that stamp the hooks: they share a root.
  const stamping = CASES.filter(
    (c) => dispatch({ ...c, section: { ...c.section, surface: 'base' } }).includes('data-surface="base"'),
  );

  it('every dispatched case stamps `data-surface`, so every case is checked below', () => {
    expect(stamping).toEqual(CASES);
  });

  it('omitted, `edge: false` and `ambient: undefined` add no attribute', () => {
    for (const c of stamping) {
      const bare = dispatch(c);
      expect(bare, c.name).not.toMatch(/data-ambient|data-edge/);
      expect(dispatch({ ...c, section: { ...c.section, edge: false, ambient: undefined } }), c.name).toBe(bare);
    }
  });

  it('`ambient` stamps data-ambient on the root', () => {
    for (const c of stamping) {
      const html = dispatch({ ...c, section: { ...c.section, ambient: 'top-right' } });
      expect(html, c.name).toContain('data-ambient="top-right"');
      expect(html, c.name).not.toContain('data-edge');
    }
  });

  it('`edge: true` stamps a bare data-edge on the root', () => {
    for (const c of stamping) {
      const html = dispatch({ ...c, section: { ...c.section, edge: true } });
      expect(html, c.name).toContain('data-edge=""');
      expect(html, c.name).not.toContain('data-ambient');
    }
  });

  it('HeroSplitImageCardOverlay: the `data-ambient` prop wins over `section.ambient`', () => {
    const c = CASES.find((x) => x.name === 'hero_split_image_card_overlay');
    expect(c, 'no hero_split_image_card_overlay case').toBeDefined();
    const withSection = { ...c!.section, ambient: 'center' as const };
    const viaDispatcher = dispatch({ ...c!, section: withSection });
    expect(viaDispatcher).toContain('data-ambient="center"');
    const viaProp = renderToStaticMarkup(
      createElement(HeroSplitImageCardOverlay, {
        section: withSection,
        clientFacts: c!.clientFacts,
        theme: baseTheme,
        'data-ambient': 'spotlight',
      }),
    );
    expect(viaProp).toContain('data-ambient="spotlight"');
    expect(viaProp).not.toContain('data-ambient="center"');
  });
});
