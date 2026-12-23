import type { Meta, StoryObj } from '@storybook/react-vite';

import { AstroFrame } from './_AstroFrame';
import './__generated__/CenteredProfileGrid.css';
import html from './__generated__/CenteredProfileGrid.html?raw';

/**
 * `CenteredProfileGrid.astro` on the canonical rail (ADR-037), pre-rendered by
 * `scripts/render-astro-blueprints.mjs`. The React twin is `Blueprints/centered-profile-grid`.
 */
const meta: Meta<typeof AstroFrame> = {
  title: 'Blueprints/astro-centered-profile-grid',
  component: AstroFrame,
  tags: ['surface-web'],
  argTypes: {
    html: { control: false, description: 'Pre-rendered Astro markup. Generated, not authored.' },
  },
  parameters: { layout: 'fullscreen', canvas: 'section' },
};

export default meta;
type Story = StoryObj<typeof AstroFrame>;

/** @summary Default — four centred team-member cards. */
export const Default: Story = { render: () => <AstroFrame html={html} /> };
