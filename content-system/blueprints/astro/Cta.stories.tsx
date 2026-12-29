import type { Meta, StoryObj } from '@storybook/react-vite';

import { AstroFrame } from './_AstroFrame';
import './__generated__/Cta.css';
import defaultLayout from './__generated__/Cta--default.html?raw';
import splitLayout from './__generated__/Cta--split.html?raw';
import surfaceBase from './__generated__/Cta--default-surface-base.html?raw';
import surfaceBrand from './__generated__/Cta--default-surface-brand.html?raw';
import accent from './__generated__/Cta--default-accent.html?raw';

/**
 * `Cta.astro` on the canonical rail (ADR-037), pre-rendered by
 * `scripts/render-astro-blueprints.mjs`. The React twin is `Blueprints/cta`.
 */
const meta: Meta<typeof AstroFrame> = {
  title: 'Blueprints/astro-cta',
  component: AstroFrame,
  tags: ['surface-web'],
  argTypes: {
    html: { control: false, description: 'Pre-rendered Astro markup. Generated, not authored.' },
  },
  parameters: { layout: 'fullscreen', canvas: 'section' },
};

export default meta;
type Story = StoryObj<typeof AstroFrame>;

/** @summary Default — centred closing prompt on an inverse surface. */
export const Default: Story = { render: () => <AstroFrame html={defaultLayout} /> };

/** @summary Split — CTA beside direct contact details. */
export const Split: Story = { render: () => <AstroFrame html={splitLayout} /> };

/**
 * On `brand` the primary button is white with brand-colour text (portal#8925).
 *
 * @summary Surface axis — the prompt on a base and a brand band.
 */
export const Surfaces: Story = {
  render: () => (
    <>
      <AstroFrame html={surfaceBase} />
      <AstroFrame html={surfaceBrand} />
    </>
  ),
};

/** @summary Heading accent — a `*word*` in the title renders as `<em>`. */
export const HeadingAccent: Story = { render: () => <AstroFrame html={accent} /> };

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
