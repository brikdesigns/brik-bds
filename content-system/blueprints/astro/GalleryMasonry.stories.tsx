import type { Meta, StoryObj } from '@storybook/react-vite';

import { AstroFrame } from './_AstroFrame';
import './__generated__/GalleryMasonry.css';
import html from './__generated__/GalleryMasonry.html?raw';

/**
 * `GalleryMasonry.astro` on the canonical rail (ADR-037), pre-rendered by
 * `scripts/render-astro-blueprints.mjs`. The React twin is `Blueprints/gallery-masonry`.
 */
const meta: Meta<typeof AstroFrame> = {
  title: 'Blueprints/astro-gallery-masonry',
  component: AstroFrame,
  tags: ['surface-web'],
  argTypes: {
    html: { control: false, description: 'Pre-rendered Astro markup. Generated, not authored.' },
  },
  parameters: { layout: 'fullscreen', canvas: 'section' },
};

export default meta;
type Story = StoryObj<typeof AstroFrame>;

/** @summary Default — six photos in a three-column masonry. */
export const Default: Story = { render: () => <AstroFrame html={html} /> };
