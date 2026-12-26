import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { Image } from './Image';
import { placeholderImage } from '../../../stories/_components/placeholderImage';

/* Default `src` — swapped for a placeholder at the selected `ratio` in the Default render. */
const DEFAULT_SRC = placeholderImage('16-9');

const meta: Meta<typeof Image> = {
  title: 'Assets/image',
  component: Image,
  tags: ['surface-shared'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'SEO- and CLS-aware `<img>` wrapper that renders a semantic `<figure>` + `<img>` (+ optional `<figcaption>`), lazy loaded and async-decoded by default. Set `ratio` to reserve layout space from the `--aspect-*` tokens, or `eager` for the above-the-fold LCP image.',
      },
    },
  },
  argTypes: {
    src: { control: 'text' },
    alt: { control: 'text' },
    ratio: {
      control: 'select',
      options: ['1-1', '3-2', '4-3', '3-4', '4-5', '16-9', '9-16', '21-9'],
    },
    fit: { control: 'select', options: ['cover', 'contain', 'fill', 'none'] },
    position: { control: 'text' },
    eager: { control: 'boolean' },
    caption: { control: 'text' },
  },
};

export default meta;
type Story = StoryObj<typeof Image>;

/** @summary Interactive playground */
export const Default: Story = {
  args: {
    src: DEFAULT_SRC,
    alt: 'Team collaborating at a whiteboard',
    ratio: '16-9',
    fit: 'cover',
  },
  // Placeholder is regenerated at the selected `ratio` unless `src` is overridden.
  render: (args) => (
    <div style={{ maxWidth: 520 }}>
      <Image {...args} src={args.src === DEFAULT_SRC ? placeholderImage(args.ratio) : args.src} />
    </div>
  ),
};

/* `ratio` is a Control on Default — the slug gallery lives in Image.mdx
   as a docs-local demo (rule 5, #1489 / #1502). */

/* `fit` is a Control on Default — the mode gallery lives in Image.mdx
   as a docs-local demo (rule 5, #1489 / #1502). */

/**
 * `eager` is non-visual (Rule 3) — it renders identically to `Default`,
 * differing only in the `<img>` loading hints. Assert the wiring instead of
 * snapshotting an identical frame: `eager` must set `loading="eager"` +
 * `fetchpriority="high"` (Image.tsx), the LCP-image contract.
 *
 * @summary InteractionTest — eager sets loading + fetchpriority hints
 */
export const InteractionTestEagerHints: Story = {
  tags: ['!manifest', 'interaction-test'],
  args: {
    src: placeholderImage('21-9'),
    alt: 'Above-the-fold hero image',
    ratio: '21-9',
    eager: true,
  },
  play: async ({ canvasElement }) => {
    const img = within(canvasElement).getByRole('img');
    await expect(img).toHaveAttribute('loading', 'eager');
    await expect(img).toHaveAttribute('fetchpriority', 'high');
  },
};
