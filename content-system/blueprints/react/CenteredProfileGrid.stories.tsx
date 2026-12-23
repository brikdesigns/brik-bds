import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import { CenteredProfileGrid } from './CenteredProfileGrid';
import type { BlueprintProps } from '../astro/types';
import { baseTheme, baseClientFacts, placeholderImage } from './_fixtures';

/* ─── Fixtures ─────────────────────────────────────────────────── */

/** One member per `SpeakerProps` shape: `title` = name, `role`, `organisation`,
 *  `description` = bio, `imageUrl` + `imageAlt` = avatar. */
const members = [
  { name: 'Dr. Avery Quinn', role: 'Host', organisation: 'Northside Clinic', bio: 'Leads clinical strategy and mentors the care team.' },
  { name: 'Jordan Ellis', role: 'Speaker', organisation: 'Summit Health', bio: 'Keeps every appointment and every record in order.' },
  { name: 'Dr. Priya Raman', role: 'Speaker', organisation: 'Lakeview University', bio: 'Researches how patients choose and stay with a practice.' },
  { name: 'Sam Okafor', role: 'Consultant', organisation: 'Okafor Advisory', bio: 'Helps practices turn a plan into a schedule.' },
].map((m) => ({
  title: m.name,
  description: m.bio,
  role: m.role,
  organisation: m.organisation,
  imageUrl: placeholderImage(320, 320, '#eaf1fb', '#1f3d70', m.name),
  imageAlt: `Portrait of ${m.name}`,
}));

const section: BlueprintProps['section'] = {
  sectionKey: 'centered-profile-grid',
  sectionType: 'team',
  title: 'Meet the team',
  subtitle: 'People',
  body: 'The clinicians and staff you will see when you visit.',
  cta: null,
  visualNotes: {
    blueprintKey: 'centered_profile_grid',
    moodKeywords: ['approachable', 'professional'],
    layoutBlueprint: 'centered_profile_grid',
    imageOpportunity: null,
    illustrationOpportunity: null,
  },
  items: members,
};

const propsFor = (s: BlueprintProps['section']): BlueprintProps => ({
  section: s,
  clientFacts: baseClientFacts,
  theme: baseTheme,
});

/* ─── Meta ─────────────────────────────────────────────────────── */

const meta: Meta<typeof CenteredProfileGrid> = {
  title: 'Blueprints/centered-profile-grid',
  component: CenteredProfileGrid,
  tags: ['surface-web'],
  argTypes: {
    section: { control: false, description: 'Section content shape — sectionKey, title, items (members). Set in code.' },
    clientFacts: { control: false, description: 'Site-wide client facts. Set in code.' },
    theme: { control: false, description: 'Theme + archetype config. Set in code.' },
    columns: { control: 'inline-radio', options: [2, 3, 4], description: 'Desktop column count (structure axis, ADR-039). Default 4.' },
  },
  parameters: {
    layout: 'fullscreen',
    canvas: 'section',
    docs: {
      description: {
        component:
          'Renderer for the `centered_profile_grid` blueprint key — a centred grid of team-member cards: avatar, name, role, organisation and a short bio. Each item maps losslessly from the brikdesigns `SpeakerProps` shape. Token pairs: name uses `--bds-font-family-heading` + `--bds-heading-sm`; role, organisation and bio use `--bds-font-family-body` + `--bds-body-sm`.',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof CenteredProfileGrid>;

/* ─── Stories ──────────────────────────────────────────────────── */

/**
 * @summary Default — four centred team-member cards.
 */
export const Default: Story = {
  args: propsFor(section),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll('.bds-profile-grid__member')).toHaveLength(4);
    const avatar = canvasElement.querySelector('.bds-profile-grid__avatar');
    await expect(avatar?.getAttribute('alt')).toBe('Portrait of Dr. Avery Quinn');
  },
};

/**
 * `columns: 3` — the structure axis sets the desktop column count.
 *
 * @summary Three columns — `columns: 3`
 */
export const ThreeColumns: Story = {
  args: { ...propsFor({ ...section, sectionKey: 'profile-grid-three', items: members.slice(0, 3) }), columns: 3 },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('.bds-profile-grid--cols-3')).not.toBeNull();
  },
};

/**
 * A member with no avatar, role, organisation or bio renders name only — no
 * generated fallback image.
 *
 * @summary Name only — optional fields omitted
 */
export const NameOnly: Story = {
  args: propsFor({
    ...section,
    sectionKey: 'profile-grid-name-only',
    items: [{ title: 'Taylor Reed', description: '' }],
  }),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('.bds-profile-grid__avatar')).toBeNull();
    await expect(canvasElement.querySelector('.bds-profile-grid__bio')).toBeNull();
  },
};
