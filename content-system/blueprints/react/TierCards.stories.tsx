import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import { TierCards } from './TierCards';
import type { BlueprintProps } from '../astro/types';
import { baseTheme, baseClientFacts } from './_fixtures';

/* ─── Fixtures ─────────────────────────────────────────────────── */

/** One tier per item: `title` = name, `stat` = price label (authored text, never
 *  computed), `description` = tagline, `features` = list, `href` = action link.
 *  Price labels are placeholder text, not prices. */
const tiers = [
  { title: 'Starter', description: 'For getting going.', stat: 'Free', features: ['One user', 'Core features', 'Email support'], href: '#starter' },
  { title: 'Standard', description: 'For a growing team.', stat: 'Per quote', features: ['Up to ten users', 'Everything in Starter', 'Priority support', 'Reporting'], href: '#standard' },
  { title: 'Premium', description: 'For the whole organisation.', stat: 'Custom', features: ['Unlimited users', 'Everything in Standard', 'Dedicated contact'], href: '#premium' },
  { title: 'Enterprise', description: 'For multi-site needs.', stat: 'Contact us', features: ['Everything in Premium', 'Custom terms'], href: '#enterprise' },
];

const section: BlueprintProps['section'] = {
  sectionKey: 'tier-cards',
  sectionType: 'pricing',
  title: 'Choose a tier',
  subtitle: 'Tiers',
  body: 'Compare what each tier includes.',
  cta: { label: 'Choose tier', url: '#start' },
  visualNotes: {
    blueprintKey: 'tier_cards',
    moodKeywords: ['modern', 'trustworthy'],
    layoutBlueprint: 'tier_cards',
    imageOpportunity: null,
    illustrationOpportunity: null,
  },
  items: tiers.slice(0, 3),
};

const propsFor = (count: number): BlueprintProps => ({
  section: { ...section, sectionKey: `tier-cards-${count}`, items: tiers.slice(0, count) },
  clientFacts: baseClientFacts,
  theme: baseTheme,
});

/* ─── Meta ─────────────────────────────────────────────────────── */

const meta: Meta<typeof TierCards> = {
  title: 'Blueprints/tier-cards',
  component: TierCards,
  tags: ['surface-web'],
  argTypes: {
    section: { control: false, description: 'Section content shape — sectionKey, title, cta (shared action label), items (tiers). Set in code.' },
    clientFacts: { control: false, description: 'Site-wide client facts. Set in code.' },
    theme: { control: false, description: 'Theme + archetype config. Set in code.' },
  },
  parameters: {
    layout: 'fullscreen',
    canvas: 'section',
    docs: {
      description: {
        component:
          'Renderer for the `tier_cards` blueprint key — a row of 2 to 4 tier cards: name, price label, feature list and one action. The price label is the author\'s text, never computed. Token pairs: name uses `--bds-font-family-label` + `--bds-label-lg`; price uses `--bds-font-family-heading` + `--bds-display-md`; tagline and features use `--bds-font-family-body` + `--bds-body-md`.',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof TierCards>;

/* ─── Stories ──────────────────────────────────────────────────── */

/**
 * @summary Default — three tiers.
 */
export const Default: Story = {
  args: propsFor(3),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll('.bds-tier-cards__card')).toHaveLength(3);
    await expect(canvasElement.querySelector('.bds-tier-cards--cols-3')).not.toBeNull();
    await expect(canvasElement.querySelectorAll('.bds-tier-cards__card a')).toHaveLength(3);
  },
};

/**
 * @summary Two tiers — one desktop row of two
 */
export const TwoTiers: Story = {
  args: propsFor(2),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll('.bds-tier-cards__card')).toHaveLength(2);
    await expect(canvasElement.querySelector('.bds-tier-cards--cols-2')).not.toBeNull();
  },
};

/**
 * @summary Four tiers — one desktop row of four
 */
export const FourTiers: Story = {
  args: propsFor(4),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll('.bds-tier-cards__card')).toHaveLength(4);
    await expect(canvasElement.querySelector('.bds-tier-cards--cols-4')).not.toBeNull();
  },
};
