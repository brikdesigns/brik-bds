import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import { GalleryMasonry } from './GalleryMasonry';
import type { BlueprintProps } from '../astro/types';
import { baseTheme, baseClientFacts, placeholderImage } from './_fixtures';

/* ─── Fixtures ─────────────────────────────────────────────────── */

/** Mixed aspect ratios so the masonry has something to balance. `description`
 *  is the optional caption; an empty one renders no `<figcaption>`. */
const photos = [
  { title: 'Reception', caption: 'The front desk, early morning.', w: 640, h: 480, bg: '#eaf1fb', fg: '#1f3d70' },
  { title: 'Treatment room', caption: '', w: 480, h: 640, bg: '#eef2f7', fg: '#33415a' },
  { title: 'Team lunch', caption: 'Friday lunch, every week.', w: 640, h: 640, bg: '#fff4cc', fg: '#5b4500' },
  { title: 'Waiting area', caption: '', w: 640, h: 427, bg: '#d6e4f5', fg: '#1f3d70' },
  { title: 'Lab bench', caption: 'Where the work gets made.', w: 480, h: 720, bg: '#eaf1fb', fg: '#1f3d70' },
  { title: 'Front entrance', caption: '', w: 640, h: 480, bg: '#eef2f7', fg: '#33415a' },
].map((p) => ({
  title: p.title,
  description: p.caption,
  imageUrl: placeholderImage(p.w, p.h, p.bg, p.fg, p.title),
  imageAlt: `Photo: ${p.title}`,
}));

const section: BlueprintProps['section'] = {
  sectionKey: 'gallery-masonry',
  sectionType: 'gallery',
  title: 'Around the practice',
  subtitle: 'Gallery',
  body: 'A look at the space, the team and the work.',
  cta: null,
  visualNotes: {
    blueprintKey: 'masonry_gallery',
    moodKeywords: ['warm', 'modern'],
    layoutBlueprint: 'masonry_gallery',
    imageOpportunity: null,
    illustrationOpportunity: null,
  },
  items: photos,
};

const propsFor = (s: BlueprintProps['section']): BlueprintProps => ({
  section: s,
  clientFacts: baseClientFacts,
  theme: baseTheme,
});

/** `n` photos, cycling through the fixture set. */
const photosN = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ ...photos[i % photos.length], title: `Photo ${i + 1}` }));

/* ─── Meta ─────────────────────────────────────────────────────── */

const meta: Meta<typeof GalleryMasonry> = {
  title: 'Blueprints/gallery-masonry',
  component: GalleryMasonry,
  tags: ['surface-web'],
  argTypes: {
    section: { control: false, description: 'Section content shape — sectionKey, title, items (photos). Set in code.' },
    clientFacts: { control: false, description: 'Site-wide client facts. Set in code.' },
    theme: { control: false, description: 'Theme + archetype config. Set in code.' },
  },
  parameters: {
    layout: 'fullscreen',
    canvas: 'section',
    docs: {
      description: {
        component:
          'Renderer for the `masonry_gallery` blueprint key — a three-column masonry photo gallery. Each item carries an image, alt text (falls back to the title) and an optional caption. The section renders 3 to 12 photos: extras are dropped, and a set under three renders nothing. Token pairs: title uses `--bds-font-family-heading` + a clamp heading scale; caption uses `--bds-font-family-body` + `--bds-body-sm`.',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof GalleryMasonry>;

/* ─── Stories ──────────────────────────────────────────────────── */

/**
 * @summary Default — six photos in a three-column masonry.
 */
export const Default: Story = {
  args: propsFor(section),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll('.bds-gallery-masonry__item')).toHaveLength(6);
    // Only the three captioned photos render a <figcaption>.
    await expect(canvasElement.querySelectorAll('.bds-gallery-masonry__caption')).toHaveLength(3);
  },
};

/**
 * The upper bound — twelve photos render, any beyond are dropped.
 *
 * @summary Twelve photos — the maximum rendered
 */
export const MaxItems: Story = {
  args: propsFor({ ...section, sectionKey: 'gallery-masonry-max', items: photosN(14) }),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll('.bds-gallery-masonry__item')).toHaveLength(12);
  },
};

/**
 * The lower bound — three photos is the smallest gallery that renders.
 *
 * @summary Three photos — the minimum rendered
 */
export const MinItems: Story = {
  args: propsFor({ ...section, sectionKey: 'gallery-masonry-min', items: photosN(3) }),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll('.bds-gallery-masonry__item')).toHaveLength(3);
  },
};
