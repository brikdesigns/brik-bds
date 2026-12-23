import { useEffect } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import { initSmoothScroll } from './smooth-scroll';

/**
 * The page-level smooth-scroll option (`ResolvedTheme.smoothScroll`, ADR-039 § B3),
 * on the canonical rail. The site layout renders `_SmoothScroll.astro` once when the
 * option is on; a static render never runs that `<script>`, so the story starts the
 * same `initSmoothScroll` itself.
 *
 * Render-mode by necessity (ADR-010 Q4): the subject is a page-wide runtime, not a
 * component, so no arg can express it. Under `prefers-reduced-motion: reduce` the
 * runtime does not start and the browser's native scroll is untouched.
 */
function Page() {
  useEffect(() => initSmoothScroll(), []);
  return (
    <main style={{ padding: 'var(--bds-page-inset)' }}>
      <h1>Smooth scroll</h1>
      <p>Scroll with the mouse wheel: the page eases toward where the wheel points. Keyboard and anchor links scroll natively.</p>
      <a href="#lower">Jump to the lower section</a>
      <div style={{ height: '160vh' }} />
      <h2 id="lower" tabIndex={-1}>Lower section</h2>
      <div style={{ height: '120vh' }} />
    </main>
  );
}

const meta: Meta<typeof Page> = {
  title: 'Blueprints/astro-smooth-scroll',
  component: Page,
  tags: ['surface-web'],
  parameters: { layout: 'fullscreen', canvas: 'section' },
};

export default meta;
type Story = StoryObj<typeof Page>;

/**
 * Wheel over the preview: the page eases. Off by default in the theme contract.
 *
 * @summary Smooth scroll on — wheel eases, the rest stays native
 */
export const Default: Story = {
  render: () => <Page />,
  play: async () => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const event = new WheelEvent('wheel', { deltaY: 200, bubbles: true, cancelable: true });
    document.body.dispatchEvent(event);
    // Reduced motion: runtime not started, the wheel is the browser's. Otherwise it is taken over.
    await expect(event.defaultPrevented).toBe(!reduced);
    window.scrollTo(0, 0);
  },
};
