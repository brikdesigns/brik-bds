import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import { LogoWall } from './LogoWall';
import type { BlueprintProps } from '../astro/types';
import { baseTheme, baseClientFacts, placeholderImage } from './_fixtures';

/* ─── Fixtures ─────────────────────────────────────────────────── */

/** Five placeholder logos — `item.imageUrl` is the asset, `item.title` the brand
 *  name (the alt fallback). A real consumer supplies pre-monochromed SVG/PNG. */
const logoItems = [
  'Northwind',
  'Acme Co.',
  'Globex',
  'Initech',
  'Umbra',
].map((name) => ({
  title: name,
  description: '',
  imageUrl: placeholderImage(160, 48, '#eef2f7', '#33415a', name),
  imageAlt: name,
}));

const staticSection: BlueprintProps['section'] = {
  sectionKey: 'logo-wall-static',
  sectionType: 'content_block',
  title: 'Trusted by teams everywhere',
  subtitle: null,
  body: null,
  cta: null,
  contentMotion: 'none',
  visualNotes: {
    blueprintKey: 'logo_wall',
    moodKeywords: ['trustworthy', 'professional'],
    layoutBlueprint: 'logo_wall',
    imageOpportunity: null,
    illustrationOpportunity: null,
  },
  items: logoItems,
};

const marqueeSection: BlueprintProps['section'] = {
  ...staticSection,
  sectionKey: 'logo-wall-marquee',
  contentMotion: 'marquee',
};

const propsFor = (section: BlueprintProps['section']): BlueprintProps => ({
  section,
  clientFacts: baseClientFacts,
  theme: baseTheme,
});

/* ─── Meta ─────────────────────────────────────────────────────── */

const meta: Meta<typeof LogoWall> = {
  title: 'Blueprints/logo-wall',
  component: LogoWall,
  tags: ['surface-web'],
  argTypes: {
    section: { control: false, description: 'Section content shape — sectionKey, heading, items (logos), contentMotion, visualNotes. Set in code.' },
    clientFacts: { control: false, description: 'Site-wide client facts. Set in code.' },
    theme: { control: false, description: 'Theme + archetype config. Set in code.' },
  },
  parameters: {
    layout: 'fullscreen',
    canvas: 'section',
    docs: {
      description: {
        component:
          'Renderer for the `logo_wall` blueprint key — a logo / partner / trust strip. The first block to adopt the content-motion axis (ADR-039 §Decision 2): its strip renders static (`contentMotion: none`) or scrolled through the `Marquee` primitive (`contentMotion: marquee`), reduced-motion-gated by construction.',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof LogoWall>;

/* ─── Stories ──────────────────────────────────────────────────── */

/**
 * @summary Static logo row — `contentMotion: none`.
 */
export const Default: Story = {
  args: propsFor(staticSection),
};

/**
 * @summary Marquee — logos scroll via the `Marquee` primitive.
 */
export const Marquee: Story = {
  args: propsFor(marqueeSection),
};

/**
 * `section.description` renders as a description under the title.
 *
 * @summary Description — `section.description` under the title
 */
export const WithDescription: Story = {
  args: propsFor({
    ...staticSection,
    sectionKey: 'logo-wall-description',
    description: 'Local partners who make the season possible.',
  }),
  play: async ({ canvasElement }) => {
    const description = canvasElement.querySelector('.bds-logo-wall__description');
    await expect(description?.textContent).toBe('Local partners who make the season possible.');
  },
};

/**
 * `item.href` + `item.external` — the logo links out in a new tab
 * (`target="_blank"`, `rel="noopener noreferrer"`) and the link is named by the
 * logo alt. Unlinked logos render as before.
 *
 * @summary Linked logos — new-tab target, named by alt
 */
export const LinkedLogos: Story = {
  args: propsFor({
    ...staticSection,
    sectionKey: 'logo-wall-links',
    items: logoItems.map((item, i) =>
      i < 3 ? { ...item, href: `https://example.com/${i}`, external: true } : item,
    ),
  }),
  play: async ({ canvasElement }) => {
    const links = canvasElement.querySelectorAll('a');
    await expect(links).toHaveLength(3);
    await expect(links[0].getAttribute('target')).toBe('_blank');
    await expect(links[0].getAttribute('rel')).toBe('noopener noreferrer');
    await expect(links[0].getAttribute('aria-label')).toBe('Northwind');
  },
};

/**
 * `section.logoSize: 'lg'` — the carded-strip scale — each logo is contained in a 250x150 box.
 *
 * @summary Large logos — `logoSize: 'lg'`
 */
export const LargeLogos: Story = {
  args: propsFor({
    ...staticSection,
    sectionKey: 'logo-wall-large',
    logoSize: 'lg',
  }),
  play: async ({ canvasElement }) => {
    const strip = canvasElement.querySelector('.bds-logo-wall__strip');
    await expect(strip?.getAttribute('data-logo-size')).toBe('lg');
    const img = strip?.querySelector('img') as HTMLImageElement;
    const style = getComputedStyle(img);
    await expect(style.width).toBe('250px');
    await expect(style.height).toBe('150px');
    await expect(style.objectFit).toBe('contain');
  },
};
