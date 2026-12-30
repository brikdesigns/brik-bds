import { useEffect } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor } from 'storybook/test';

import { AstroFrame } from './_AstroFrame';
import './__generated__/Cta.css';
import defaultLayout from './__generated__/Cta--default.html?raw';
import defaultCollage from './__generated__/Cta--default-collage.html?raw';
import splitLayout from './__generated__/Cta--split.html?raw';
import surfaceBase from './__generated__/Cta--default-surface-base.html?raw';
import surfaceBrand from './__generated__/Cta--default-surface-brand.html?raw';
import accent from './__generated__/Cta--default-accent.html?raw';
import { initScrollMotion } from './scroll-motion';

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
 * Scroll the preview: from the tablet rung up the section pins and six photos fly
 * out from behind the message to a ring around it (`scrollMotion: collage`, #9092).
 * Under `prefers-reduced-motion: reduce`, or on a phone, the photos sit in a grid
 * under the message.
 *
 * @summary Collage — photos fly out around the CTA on scroll
 */
export const DefaultCollage: Story = {
  render: () => <ScrollMotionPreview html={defaultCollage} />,
  play: async ({ canvasElement }) => {
    const collage = canvasElement.querySelector<HTMLElement>('[data-bds-scroll-motion="collage"]');
    await expect(collage).not.toBeNull();
    await expect(collage!.querySelectorAll('.bds-cta__photo')).toHaveLength(6);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      await expect(collage!.hasAttribute('data-bds-scroll-motion-active')).toBe(false);
      return;
    }
    await waitFor(() => expect(collage!.hasAttribute('data-bds-scroll-motion-active')).toBe(true));
    const revealAt = async (p: number) => {
      const rect = collage!.getBoundingClientRect();
      window.scrollTo(0, window.scrollY + rect.top + p * (rect.height - window.innerHeight));
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return parseFloat(collage!.style.getPropertyValue('--bds-scroll-motion-reveal'));
    };
    const start = await revealAt(0);
    const end = await revealAt(1);
    await expect(start).toBeCloseTo(0, 1);
    await expect(end).toBeCloseTo(1, 1);
    window.scrollTo(0, 0);
  },
};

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
