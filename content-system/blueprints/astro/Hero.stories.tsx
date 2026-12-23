import { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor, within } from 'storybook/test';

import { AstroFrame } from './_AstroFrame';
import './__generated__/Hero.css';
import split from './__generated__/Hero--split.html?raw';
import interiorMinimal from './__generated__/Hero--interior-minimal.html?raw';
import withPricingCard from './__generated__/Hero--with-pricing-card.html?raw';
import centered from './__generated__/Hero--centered.html?raw';
import statement from './__generated__/Hero--statement.html?raw';
import statementDecoration from './__generated__/Hero--statement-decoration.html?raw';
import splitMediaStart from './__generated__/Hero--split-media-start.html?raw';
import splitVertical from './__generated__/Hero--split-vertical.html?raw';
import splitParallax from './__generated__/Hero--split-parallax.html?raw';
import splitZoom from './__generated__/Hero--split-zoom.html?raw';
import splitMaskReveal from './__generated__/Hero--split-mask-reveal.html?raw';
import splitKinetic from './__generated__/Hero--split-kinetic.html?raw';
import splitAmbient from './__generated__/Hero--split-ambient.html?raw';
import { AmbientField } from '../../../components/ui/AmbientField';
import driftField from '../../../components/ui/AmbientField/_examples/drift-field.json';
import { initScrollMotion } from './scroll-motion';
import { initKineticType } from './kinetic-type';

/**
 * `Hero.astro` on the canonical rail (ADR-037), pre-rendered by
 * `scripts/render-astro-blueprints.mjs`. The React twin is `Blueprints/hero`.
 *
 * Render-mode by necessity (ADR-010 Q4): the subject is server-rendered markup,
 * which no arg can express. Section content is fixed to the React twin's fixture
 * so the two entries differ only by rail.
 */
const meta: Meta<typeof AstroFrame> = {
  title: 'Blueprints/astro-hero',
  component: AstroFrame,
  tags: ['surface-web'],
  argTypes: {
    html: { control: false, description: 'Pre-rendered Astro markup. Generated, not authored.' },
  },
  parameters: { layout: 'fullscreen', canvas: 'section' },
};

export default meta;
type Story = StoryObj<typeof AstroFrame>;

/** @summary Split — the default hero layout, content beside photography. */
export const Default: Story = { render: () => <AstroFrame html={split} /> };

/** @summary Interior-minimal — headline + lead only, for interior pages. */
export const InteriorMinimal: Story = { render: () => <AstroFrame html={interiorMinimal} /> };

/** @summary With-pricing-card — service hero with a price overlay. */
export const WithPricingCard: Story = { render: () => <AstroFrame html={withPricingCard} /> };

/** @summary Centered — single centred column, no media. */
export const Centered: Story = { render: () => <AstroFrame html={centered} /> };

/** @summary Split, media-start — media column first */
export const SplitMediaStart: Story = { render: () => <AstroFrame html={splitMediaStart} /> };

/** @summary Split, vertical — content over 16-9 media */
export const SplitVertical: Story = { render: () => <AstroFrame html={splitVertical} /> };

/** @summary Statement — short headline + one CTA, no decoration */
export const Statement: Story = { render: () => <AstroFrame html={statement} /> };

/** @summary Statement, light — with right-hand decoration */
export const StatementLight: Story = {
  globals: { themeNumber: 'brik', atmosphere: 'none' },
  render: () => <AstroFrame html={statementDecoration} />,
};

/**
 * The dark surface is the theme mode (`brik-dark`), not a class on the block:
 * `Hero.astro` pins no surface, so background, headline, eyebrow and CTA all
 * resolve from the section's own tokens, with the `cinematic-dramatic`
 * atmosphere layered on top.
 *
 * @summary Statement, dark — same markup, dark theme + atmosphere
 */
export const StatementDark: Story = {
  globals: { themeNumber: 'brik-dark', atmosphere: 'cinematic-dramatic' },
  render: () => <AstroFrame html={statementDecoration} />,
};

/**
 * A static render never runs the block's `<script>`, so the story starts the
 * shared runtime itself — the same `initScrollMotion` the `_ScrollMotion` partial
 * loads on a consumer page. Spacers above and below give the page a scroll range.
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
 * Scroll the preview: the image moves slower than its section. The runtime is
 * reduced-motion-gated, so under `prefers-reduced-motion: reduce` the image rests.
 *
 * @summary Split, parallax — the image trails its section on scroll
 */
export const SplitParallax: Story = {
  render: () => <ScrollMotionPreview html={splitParallax} />,
  play: async ({ canvasElement }) => {
    const media = canvasElement.querySelector<HTMLElement>('[data-bds-scroll-motion="parallax"]');
    await expect(media).not.toBeNull();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      await expect(media!.hasAttribute('data-bds-scroll-motion-active')).toBe(false);
      return;
    }
    await waitFor(() => expect(media!.hasAttribute('data-bds-scroll-motion-active')).toBe(true));
    const offsetAt = async (y: number) => {
      window.scrollTo(0, y);
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return parseFloat(media!.style.getPropertyValue('--bds-scroll-motion-y'));
    };
    const top = media!.getBoundingClientRect().top + window.scrollY;
    // Image offset grows as the section scrolls up through the viewport.
    const early = await offsetAt(Math.max(0, top - window.innerHeight * 0.9));
    const late = await offsetAt(top + media!.getBoundingClientRect().height * 0.9);
    await expect(late).toBeGreaterThan(early);
    window.scrollTo(0, 0);
  },
};

/**
 * Scroll the preview: the hero image scales up from rest as the section crosses the
 * viewport. Under `prefers-reduced-motion: reduce` the runtime does not start and the
 * image stays at rest.
 *
 * @summary Split, scroll-zoom — the image scales up on scroll
 */
export const SplitZoom: Story = {
  render: () => <ScrollMotionPreview html={splitZoom} />,
  play: async ({ canvasElement }) => {
    const media = canvasElement.querySelector<HTMLElement>('[data-bds-scroll-motion="zoom"]');
    await expect(media).not.toBeNull();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      await expect(media!.hasAttribute('data-bds-scroll-motion-active')).toBe(false);
      return;
    }
    await waitFor(() => expect(media!.hasAttribute('data-bds-scroll-motion-active')).toBe(true));
    const scaleAt = async (y: number) => {
      window.scrollTo(0, y);
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return parseFloat(media!.style.getPropertyValue('--bds-scroll-motion-scale'));
    };
    const top = media!.getBoundingClientRect().top + window.scrollY;
    const early = await scaleAt(Math.max(0, top - window.innerHeight * 0.9));
    const late = await scaleAt(top + media!.getBoundingClientRect().height * 0.9);
    await expect(late).toBeGreaterThan(early);
    await expect(early).toBeGreaterThanOrEqual(1);
    window.scrollTo(0, 0);
  },
};

/**
 * Scroll the preview: the hero image is uncovered by a mask that opens as the section
 * enters the viewport, fully open by its middle. Under `prefers-reduced-motion: reduce`
 * the runtime does not start and the image is fully uncovered.
 *
 * @summary Split, mask reveal — a mask opens on scroll
 */
export const SplitMaskReveal: Story = {
  render: () => <ScrollMotionPreview html={splitMaskReveal} />,
  play: async ({ canvasElement }) => {
    const media = canvasElement.querySelector<HTMLElement>('[data-bds-scroll-motion="mask-reveal"]');
    await expect(media).not.toBeNull();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      await expect(media!.hasAttribute('data-bds-scroll-motion-active')).toBe(false);
      return;
    }
    await waitFor(() => expect(media!.hasAttribute('data-bds-scroll-motion-active')).toBe(true));
    const insetAt = async (y: number) => {
      window.scrollTo(0, y);
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return parseFloat(media!.style.getPropertyValue('--bds-scroll-motion-inset'));
    };
    const top = media!.getBoundingClientRect().top + window.scrollY;
    const entering = await insetAt(Math.max(0, top - window.innerHeight * 0.9));
    // Just past centre, so rounding of the scroll position cannot leave progress a hair under MASK_OPEN_AT.
    const centred = await insetAt(top + media!.getBoundingClientRect().height / 2 - window.innerHeight * 0.4);
    await expect(entering).toBeGreaterThan(0);
    await expect(centred).toBe(0);
    window.scrollTo(0, 0);
  },
};

/**
 * A static render never runs the block's `<script>`, so the story starts the
 * shared runtime itself — the same `initKineticType` the `_KineticType` partial
 * loads on a consumer page.
 */
function KineticPreview({ html }: { html: string }) {
  useEffect(() => initKineticType(), []);
  return <AstroFrame html={html} />;
}

const KINETIC_HEADLINE = 'A clear, compelling headline that enters one line at a time as the page loads.';

/**
 * The headline enters line by line: the runtime splits it at the lines the browser
 * draws and raises them in turn. It stays one heading with its full text. Under
 * `prefers-reduced-motion: reduce` the runtime does not start and the headline is
 * plain static text.
 *
 * @summary Split, kinetic — the headline enters line by line
 */
export const SplitKinetic: Story = {
  render: () => <KineticPreview html={splitKinetic} />,
  play: async ({ canvasElement }) => {
    // One heading, one accessible name: its full text, split or not.
    const heading = await within(canvasElement).findByRole('heading', { level: 1, name: KINETIC_HEADLINE });
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      await expect(heading.querySelector('.bds-block-reveal__line')).toBeNull();
      await expect(heading.hasAttribute('data-bds-kinetic-active')).toBe(false);
      return;
    }
    await waitFor(() => expect(heading.querySelectorAll('.bds-block-reveal__line').length).toBeGreaterThan(1));
    await expect(heading.textContent).toBe(KINETIC_HEADLINE);
    await expect(within(canvasElement).getAllByRole('heading', { level: 1 })).toHaveLength(1);
    await waitFor(() => expect(heading.hasAttribute('data-bds-kinetic-play')).toBe(true));
  },
};

/**
 * The Astro rail has no `AmbientField` twin (ADR-039 § B2): `_Media.astro` emits
 * the still layer and a `[data-bds-ambient-slot]` hook. A page that wants the loop
 * mounts the existing React `AmbientField` into that slot — no second ambient
 * implementation. The story does the same.
 */
function AmbientPreview({ html }: { html: string }) {
  useEffect(() => {
    const slot = document.querySelector<HTMLElement>('[data-bds-ambient-slot]');
    if (!slot) return;
    const root = createRoot(slot);
    root.render(<AmbientField src={driftField} />);
    return () => root.unmount();
  }, []);
  return <AstroFrame html={html} />;
}

/**
 * A looping field behind the split hero's media column. Under
 * `prefers-reduced-motion: reduce` it holds one still frame — present, not hidden.
 *
 * @summary Split, ambient — a looping field fills the media column
 */
export const SplitAmbient: Story = {
  // no-visual: a looping Lottie is JS-driven motion the visual gate's freeze CSS
  // cannot stop — the same carve-out as AmbientField's own stories.
  tags: ['no-visual'],
  render: () => <AmbientPreview html={splitAmbient} />,
  play: async ({ canvasElement }) => {
    const slot = canvasElement.querySelector<HTMLElement>('[data-bds-ambient-slot]');
    await expect(slot).not.toBeNull();
    await waitFor(() => expect(slot!.querySelector('.bds-ambient-field svg')).not.toBeNull());
    await expect(slot!.querySelector('.bds-ambient-field')!.getAttribute('aria-hidden')).toBe('true');
  },
};
