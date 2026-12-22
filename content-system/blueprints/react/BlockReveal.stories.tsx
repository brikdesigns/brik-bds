import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor, within } from 'storybook/test';

import { BlockReveal } from './BlockReveal';

const meta: Meta<typeof BlockReveal> = {
  title: 'Blueprints/block reveal',
  component: BlockReveal,
  tags: ['surface-web'],
  argTypes: {
    reveal: {
      control: 'inline-radio',
      options: ['none', 'fade', 'rise', 'stagger', 'kinetic'],
      description: 'The motion axis (ADR-039) — which entrance the block reveals with.',
    },
  },
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'The shared block-entrance primitive (ADR-039 §Decision 2, brik-bds#2494). Applies a `fade` / `rise` / `stagger` entrance selected by the `reveal` axis, via the shared `bds-fade-in` / `bds-slide-up` keyframes and `--stagger-*` delays. Reduced-motion-gated by construction (pure CSS). The Astro rail applies the same `bds-block-reveal--*` class directly (a modifier needs no wrapper). `fade` / `rise` settle to the same static end-state, so they are Controls here; `stagger` is a distinct shape (its direct children animate in turn); `kinetic` splits the heading into its rendered lines in the browser.',
      },
    },
  },
  render: (args) => (
    <BlockReveal {...args}>
      <p style={{ margin: 0 }}>A revealed block</p>
    </BlockReveal>
  ),
};

export default meta;
type Story = StoryObj<typeof BlockReveal>;

/** @summary Reveal primitive — switch `reveal` via Controls */
export const Default: Story = {
  args: { reveal: 'fade' },
};

/**
 * `stagger` animates the element's DIRECT children in sequence via the
 * `--stagger-*` scale — for content stacks (hero copy) and item grids.
 *
 * @summary Stagger — direct children fade in sequentially
 */
export const Stagger: Story = {
  args: { reveal: 'stagger' },
  render: (args) => (
    <BlockReveal {...args} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ padding: 12, border: '1px solid currentColor' }}>Item one</div>
      <div style={{ padding: 12, border: '1px solid currentColor' }}>Item two</div>
      <div style={{ padding: 12, border: '1px solid currentColor' }}>Item three</div>
    </BlockReveal>
  ),
};

const KINETIC_HEADLINE = 'A clear, compelling headline that enters one line at a time as the page loads.';

/**
 * `kinetic` splits the heading into its rendered lines and raises them in turn.
 * The heading keeps its own text nodes, so a screen reader still reads one heading
 * with its full text. Under `prefers-reduced-motion: reduce` nothing splits.
 *
 * @summary Kinetic — the heading enters line by line
 */
export const Kinetic: Story = {
  args: { reveal: 'kinetic' },
  render: (args) => (
    <BlockReveal {...args} style={{ maxWidth: 320 }}>
      <h2 style={{ margin: 0 }}>{KINETIC_HEADLINE}</h2>
    </BlockReveal>
  ),
  play: async ({ canvasElement }) => {
    const heading = await within(canvasElement).findByRole('heading', { name: KINETIC_HEADLINE });
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      await expect(heading.querySelector('.bds-block-reveal__line')).toBeNull();
      return;
    }
    await waitFor(() => expect(heading.querySelectorAll('.bds-block-reveal__line').length).toBeGreaterThan(1));
    await expect(heading.textContent).toBe(KINETIC_HEADLINE);
  },
};
