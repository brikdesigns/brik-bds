import type { Meta, StoryObj } from '@storybook/react-vite';

import { AstroFrame } from './_AstroFrame';
import './__generated__/TickerStrip.css';
import html from './__generated__/TickerStrip.html?raw';

/**
 * `TickerStrip.astro` on the canonical rail (ADR-037), pre-rendered by
 * `scripts/render-astro-blueprints.mjs`. Astro-only block: no React twin (`rails: ["astro"]`, brik-client-portal#8070).
 */
const meta: Meta<typeof AstroFrame> = {
  title: 'Blueprints/astro-ticker-strip',
  component: AstroFrame,
  tags: ['surface-web'],
  argTypes: {
    html: { control: false, description: 'Pre-rendered Astro markup. Generated, not authored.' },
  },
  parameters: { layout: 'fullscreen', canvas: 'section' },
};

export default meta;
type Story = StoryObj<typeof AstroFrame>;

/** @summary Default — a scrolling text strip. */
export const Default: Story = { render: () => <AstroFrame html={html} /> };
