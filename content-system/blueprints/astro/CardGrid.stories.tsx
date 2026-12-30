import type { Meta, StoryObj } from '@storybook/react-vite';

import { AstroFrame } from './_AstroFrame';
import './__generated__/CardGrid.css';
import './CardGrid.stories.css';
import cardGrid from './__generated__/CardGrid--card-grid.html?raw';
import twoColumnList from './__generated__/CardGrid--two-column-list.html?raw';
import surfaceBase from './__generated__/CardGrid--card-grid-surface-base.html?raw';
import surfaceSubtle from './__generated__/CardGrid--card-grid-surface-subtle.html?raw';
import surfaceTint from './__generated__/CardGrid--card-grid-surface-tint.html?raw';
import surfaceInverse from './__generated__/CardGrid--card-grid-surface-inverse.html?raw';
import surfaceBrand from './__generated__/CardGrid--card-grid-surface-brand.html?raw';
import ambientTopRight from './__generated__/CardGrid--card-grid-ambient-top-right.html?raw';
import edge from './__generated__/CardGrid--card-grid-edge.html?raw';
import accent from './__generated__/CardGrid--card-grid-accent.html?raw';
import accentInverse from './__generated__/CardGrid--card-grid-accent-inverse.html?raw';
import accentBrand from './__generated__/CardGrid--card-grid-accent-brand.html?raw';

/**
 * `CardGrid.astro` on the canonical rail (ADR-037), pre-rendered by
 * `scripts/render-astro-blueprints.mjs`. The React twin is `Blueprints/card_grid`.
 */
const meta: Meta<typeof AstroFrame> = {
  title: 'Blueprints/astro-card-grid',
  component: AstroFrame,
  tags: ['surface-web'],
  argTypes: {
    html: { control: false, description: 'Pre-rendered Astro markup. Generated, not authored.' },
  },
  parameters: { layout: 'fullscreen', canvas: 'section' },
};

export default meta;
type Story = StoryObj<typeof AstroFrame>;

/** @summary Card-grid — three image-led service cards. */
export const Default: Story = { render: () => <AstroFrame html={cardGrid} /> };

/** @summary Two-column-list — dense text catalog, no imagery. */
export const TwoColumnList: Story = { render: () => <AstroFrame html={twoColumnList} /> };

/** @summary Heading accent — a `*word*` in the title renders as `<em>`. */
export const HeadingAccent: Story = { render: () => <AstroFrame html={accent} /> };

/**
 * Cards keep their own fill and dark text on `inverse` and `brand`; only the band and
 * the section-level text flip.
 *
 * @summary Surface axis — all five bands on one card grid.
 */
export const Surfaces: Story = {
  render: () => (
    <>
      <AstroFrame html={surfaceBase} />
      <AstroFrame html={surfaceSubtle} />
      <AstroFrame html={surfaceTint} />
      <AstroFrame html={surfaceInverse} />
      <AstroFrame html={surfaceBrand} />
    </>
  ),
};

/**
 * The palette is a `[data-brand-palette]` scope; the section markup does not change.
 *
 * @summary Brand palettes — tint and brand under three palettes.
 */
export const BrandPalettes: Story = {
  render: () => (
    <>
      {['ocean', 'forest', 'plum'].map((palette) => (
        <div key={palette} data-brand-palette={palette}>
          <AstroFrame html={surfaceTint} />
          <AstroFrame html={surfaceBrand} />
        </div>
      ))}
    </>
  ),
};

/** @summary Heading accent, colour — brand colour, upright. */
export const HeadingAccentColor: Story = {
  render: () => (
    <div data-heading-accent="color">
      <AstroFrame html={accent} />
    </div>
  ),
};

/** @summary Heading accent, both — italic and brand colour. */
export const HeadingAccentBoth: Story = {
  render: () => (
    <div data-heading-accent="both">
      <AstroFrame html={accent} />
    </div>
  ),
};

/** @summary Heading accent colour on dark bands — italic only. */
export const HeadingAccentColorOnBands: Story = {
  render: () => (
    <div data-heading-accent="color">
      <AstroFrame html={accentInverse} />
      <AstroFrame html={accentBrand} />
    </div>
  ),
};

/**
 * The markup carries `data-ambient="top-right"`; the glow is drawn by the active
 * atmosphere's stylesheet (`ATMOSPHERE_MANIFEST[slug].sectionHooks` lists which).
 *
 * @summary Ambient axis — `data-ambient` on the section root.
 */
export const Ambient: Story = { render: () => <AstroFrame html={ambientTopRight} /> };

/**
 * `edge: true` stamps a bare `data-edge`; the active atmosphere fades the section's top
 * and bottom into the page colour.
 *
 * @summary Edge axis — `data-edge` on the section root.
 */
export const Edge: Story = { render: () => <AstroFrame html={edge} /> };
