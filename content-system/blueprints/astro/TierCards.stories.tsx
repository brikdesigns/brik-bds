import type { Meta, StoryObj } from '@storybook/react-vite';

import { AstroFrame } from './_AstroFrame';
import './__generated__/TierCards.css';
import html from './__generated__/TierCards.html?raw';
import twoTiers from './__generated__/TierCards--tiers-2.html?raw';
import fourTiers from './__generated__/TierCards--tiers-4.html?raw';

/**
 * `TierCards.astro` on the canonical rail (ADR-037), pre-rendered by
 * `scripts/render-astro-blueprints.mjs`. The React twin is `Blueprints/tier-cards`.
 */
const meta: Meta<typeof AstroFrame> = {
  title: 'Blueprints/astro-tier-cards',
  component: AstroFrame,
  tags: ['surface-web'],
  argTypes: {
    html: { control: false, description: 'Pre-rendered Astro markup. Generated, not authored.' },
  },
  parameters: { layout: 'fullscreen', canvas: 'section' },
};

export default meta;
type Story = StoryObj<typeof AstroFrame>;

/** @summary Default — three tiers. */
export const Default: Story = { render: () => <AstroFrame html={html} /> };

/** @summary Two tiers — one desktop row of two */
export const TwoTiers: Story = { render: () => <AstroFrame html={twoTiers} /> };

/** @summary Four tiers — one desktop row of four */
export const FourTiers: Story = { render: () => <AstroFrame html={fourTiers} /> };
