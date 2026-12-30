import { useEffect } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor } from 'storybook/test';

import { AstroFrame } from './_AstroFrame';
import './__generated__/Features.css';
import html from './__generated__/Features.html?raw';
import alternatingSplit from './__generated__/Features--alternating-split.html?raw';
import alternatingSplitImages from './__generated__/Features--alternating-split-images.html?raw';
import alternatingSplitMediaStart from './__generated__/Features--alternating-split-media-start.html?raw';
import alternatingSplitPin from './__generated__/Features--alternating-split-pin.html?raw';
import bento from './__generated__/Features--bento.html?raw';
import bentoImages from './__generated__/Features--bento-images.html?raw';
import { initScrollMotion } from './scroll-motion';

/**
 * `Features.astro` on the canonical rail (ADR-037), pre-rendered by
 * `scripts/render-astro-blueprints.mjs`. The React twin is `Blueprints/features`.
 */
const meta: Meta<typeof AstroFrame> = {
  title: 'Blueprints/astro-features',
  component: AstroFrame,
  tags: ['surface-web'],
  argTypes: {
    html: { control: false, description: 'Pre-rendered Astro markup. Generated, not authored.' },
  },
  parameters: { layout: 'fullscreen', canvas: 'section' },
};

export default meta;
type Story = StoryObj<typeof AstroFrame>;

/** @summary Default — three capability cards on a branded dark surface. */
export const Default: Story = { render: () => <AstroFrame html={html} /> };

/** @summary Alternating split — no images, placeholder media */
export const AlternatingSplit: Story = { render: () => <AstroFrame html={alternatingSplit} /> };

/** @summary Alternating split, with images — sides swapped on even rows */
export const AlternatingSplitImages: Story = { render: () => <AstroFrame html={alternatingSplitImages} /> };

/** @summary Alternating split — media-start */
export const AlternatingSplitMediaStart: Story = { render: () => <AstroFrame html={alternatingSplitMediaStart} /> };

/**
 * A static render never runs the block's `<script>`, so the story starts the shared
 * runtime itself, between two spacers that give the page a scroll range.
 */
function ScrollMotionPreview({ html }: { html: string }) {
  useEffect(() => initScrollMotion(), []);
  return (
    <>
      <div style={{ height: '120vh' }} />
      <AstroFrame html={html} />
      <div style={{ height: '120vh' }} />
    </>
  );
}

/**
 * Scroll the preview: from the tablet rung up the section pins and its rows slide
 * sideways, one full-viewport panel each, media first (`scrollMotion: pin-horizontal`,
 * #8931). Tabbing to an off-screen panel's link scrolls the page to it. Under
 * `prefers-reduced-motion: reduce` the runtime does not start and the rows read as
 * the plain split.
 *
 * @summary Pin-horizontal — split rows slide sideways on scroll
 */
export const AlternatingSplitPinHorizontal: Story = {
  render: () => <ScrollMotionPreview html={alternatingSplitPin} />,
  play: async ({ canvasElement }) => {
    const pin = canvasElement.querySelector<HTMLElement>('[data-bds-scroll-motion="pin-horizontal"]');
    await expect(pin).not.toBeNull();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      await expect(pin!.hasAttribute('data-bds-scroll-motion-active')).toBe(false);
      return;
    }
    await waitFor(() => expect(pin!.hasAttribute('data-bds-scroll-motion-active')).toBe(true));
    const progressAt = async (p: number) => {
      const rect = pin!.getBoundingClientRect();
      window.scrollTo(0, window.scrollY + rect.top + p * (rect.height - window.innerHeight));
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return parseFloat(pin!.style.getPropertyValue('--bds-scroll-motion-x'));
    };
    const start = await progressAt(0);
    const end = await progressAt(1);
    await expect(start).toBeCloseTo(0, 1);
    await expect(end).toBeCloseTo(1, 1);
    window.scrollTo(0, 0);
  },
};

/** @summary Bento — featured cell, placeholder media and a stat cell */
export const Bento: Story = { render: () => <AstroFrame html={bento} /> };

/** @summary Bento, with images */
export const BentoImages: Story = { render: () => <AstroFrame html={bentoImages} /> };
