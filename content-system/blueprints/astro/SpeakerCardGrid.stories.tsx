import type { Meta, StoryObj } from '@storybook/react-vite';

import { AstroFrame } from './_AstroFrame';
import './__generated__/SpeakerCardGrid.css';
import html from './__generated__/SpeakerCardGrid.html?raw';

/**
 * `SpeakerCardGrid.astro` on the canonical rail (ADR-037), pre-rendered by
 * `scripts/render-astro-blueprints.mjs`. Astro-only block: no React twin (`rails: ["astro"]`, brik-client-portal#8070).
 */
const meta: Meta<typeof AstroFrame> = {
  title: 'Blueprints/astro-speaker-card-grid',
  component: AstroFrame,
  tags: ['surface-web'],
  argTypes: {
    html: { control: false, description: 'Pre-rendered Astro markup. Generated, not authored.' },
  },
  parameters: { layout: 'fullscreen', canvas: 'section' },
};

export default meta;
type Story = StoryObj<typeof AstroFrame>;

/** @summary Default — four speaker cards with headshots. */
export const Default: Story = { render: () => <AstroFrame html={html} /> };
