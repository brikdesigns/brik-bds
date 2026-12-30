import type { Meta, StoryObj } from '@storybook/react-vite';

import { AstroFrame } from './_AstroFrame';
import './__generated__/CardGrid.css';
import edgeStart from './__generated__/BlueprintDispatcher--decor-edge-start.html?raw';
import spotEnd from './__generated__/BlueprintDispatcher--decor-spot-end.html?raw';

/**
 * `BlueprintDispatcher.astro` on the canonical rail (ADR-037), pre-rendered by
 * `scripts/render-astro-blueprints.mjs`. The decor axis (brik-client-portal#8930) is rendered
 * here, once, for every block; the art in these stories is a static placeholder, not client art.
 */
const meta: Meta<typeof AstroFrame> = {
  title: 'Blueprints/astro-blueprint-dispatcher',
  component: AstroFrame,
  tags: ['surface-web'],
  argTypes: {
    html: { control: false, description: 'Pre-rendered Astro markup. Generated, not authored.' },
  },
  parameters: { layout: 'fullscreen', canvas: 'section' },
};

export default meta;
type Story = StoryObj<typeof AstroFrame>;

/**
 * The art straddles the top edge of the band at the inline start, about half above it, over the
 * band above.
 *
 * @summary Decor axis — `edge-start`, straddling the band's top edge.
 */
export const DecorEdgeStart: Story = { render: () => <AstroFrame html={edgeStart} /> };

/**
 * The art sits in the bottom inline-end corner, inside the section's own padding zone, clear of
 * the copy. Hidden below the tablet width.
 *
 * @summary Decor axis — `spot-end`, in the bottom corner.
 */
export const DecorSpotEnd: Story = { render: () => <AstroFrame html={spotEnd} /> };
