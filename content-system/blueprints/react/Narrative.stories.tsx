import type { Meta, StoryObj } from '@storybook/react-vite';

import type { BlueprintProps } from '../astro/types';
import { Narrative } from './Narrative';
import { baseClientFacts, baseTheme } from './_fixtures';

const meta: Meta<typeof Narrative> = {
  title: 'Blueprints/narrative',
  component: Narrative,
  tags: ['surface-web'],
  argTypes: {
    sectionKey: { control: 'text', description: 'Unique section key — drives element ids.' },
    subtitle: { control: 'text', description: 'Eyebrow above the heading.' },
    title: { control: 'text', description: 'Section heading (the narrative h2).' },
    body: { control: 'text', description: 'Narrative body copy.' },
    align: { control: 'inline-radio', options: ['left', 'center'], description: 'Narrative-column placement (structure axis, ADR-039). `left` default; `center` emits `bds-narrative--align-center`.' },
    mediaPosition: { control: 'inline-radio', options: ['end', 'start'], description: 'Pull-quote column side (structure axis, ADR-039, #3051). `end` default; `start` emits `data-media-position="start"` and places the pull-quote first.' },
    orientation: { control: 'inline-radio', options: ['horizontal', 'vertical'], description: 'Narrative / pull-quote stacking (structure axis, ADR-039, #3051). `horizontal` default; `vertical` emits `data-orientation="vertical"` and stacks them at every width.' },
    testimonial: { control: false, description: 'Optional pull-quote `{ quote, author, authorRole }` — renders a composed CardTestimonial aside and flips to two columns.' },
  },
  parameters: {
    layout: 'fullscreen',
    canvas: 'section',
    docs: {
      description: {
        component:
          'The `bds-narrative` narrative section primitive (brik-bds#1198) — the last Phase D family consolidation, retiring `bp-about-story-split`. A single-member family, so there is no layout modifier: the block is the narrative section. An optional `testimonial` renders as a composed `<CardTestimonial>` aside (the ADR-008 pull-quote primitive) and flips the layout to two columns via `:has()`; without one it is a single narrative column.',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof Narrative>;

/* ─── Stories ──────────────────────────────────────────────────── */

/**
 * The full about section: eyebrow + heading + narrative alongside a
 * `CardTestimonial` pull-quote. Replaces the legacy `story_split`.
 *
 * @summary Narrative column + pull-quote callout aside
 */
export const Default: Story = {
  args: {
    sectionKey: 'about-story',
    subtitle: 'Who we are',
    title: 'A story-led section that introduces the brand.',
    body: 'A short paragraph of about-copy that sets context for the visitor — who you are, what you do, and the posture you bring to the work. Long enough to set the type rhythm but short enough that a visitor will actually read it.',
    testimonial: {
      quote:
        'A short pull-quote that reinforces the section narrative — typically two sentences attributed to a leader or customer.',
      author: 'Sample Quote',
      authorRole: 'Role, Company',
    },
  },
};

/**
 * Distinct meaningful state: with no `testimonial`, the `:has()` rule stays
 * inactive and the section renders as a single narrative column.
 *
 * @summary Narrative only — no pull-quote callout
 */
export const NarrativeOnly: Story = {
  args: {
    sectionKey: 'about-story-narrative-only',
    subtitle: 'Who we are',
    title: 'A story-led section that introduces the brand.',
    body: 'A short paragraph of about-copy that sets context for the visitor — who you are, what you do, and the posture you bring to the work.',
  },
};

/**
 * Distinct meaningful state: `align="center"` centres the narrative column
 * (structure axis, ADR-039) — reads most naturally on the single-column form.
 *
 * @summary Align-center — centred narrative column
 */
export const AlignCenter: Story = {
  args: {
    ...NarrativeOnly.args,
    sectionKey: 'about-align-center',
    align: 'center',
  },
};

/**
 * Distinct meaningful state: `mediaPosition="start"` places the pull-quote
 * column first from the tablet rung up (structure axis, ADR-039, #3051). DOM
 * order is unchanged — the narrative still reads first.
 *
 * @summary Media-start — pull-quote column first
 */
export const MediaStart: Story = {
  args: {
    ...Default.args,
    sectionKey: 'about-media-start',
    mediaPosition: 'start',
  },
};

/**
 * Distinct meaningful state: `orientation="vertical"` stacks the narrative and
 * the pull-quote at every width (structure axis, ADR-039, #3051).
 *
 * @summary Vertical — narrative and pull-quote stacked
 */
export const Vertical: Story = {
  args: {
    ...Default.args,
    sectionKey: 'about-vertical',
    orientation: 'vertical',
  },
};

/* ─── Dispatched (section-driven) ──────────────────────────────────
 *
 * The same block, driven by a `BlueprintSection` — the first item becomes the
 * pull-quote. What `BlueprintDispatcher` renders for the `story_split` key (#2352).
 */

const storySection: BlueprintProps['section'] = {
  sectionKey: 'about-story-default',
  sectionType: 'content_block',
  title: 'A story-led section that introduces the brand.',
  subtitle: 'Who we are',
  body: 'A short paragraph of about-copy that sets context for the visitor — who you are, what you do, and the posture you bring to the work. Long enough to set the type rhythm but short enough that a visitor will actually read it.',
  cta: null,
  visualNotes: {
    blueprintKey: 'story_split',
    moodKeywords: ['warm', 'professional'],
    layoutBlueprint: 'story_split',
    imageOpportunity: null,
    illustrationOpportunity: null,
  },
  items: [
    {
      title: 'Sample Quote, Role',
      description:
        'A short pull-quote that reinforces the section narrative — typically two sentences attributed to a leader or customer.',
    },
  ],
};

/** @summary Dispatched story — narrative + pull-quote */
export const DispatchedStory: Story = {
  args: {
    section: storySection,
    clientFacts: baseClientFacts,
    theme: baseTheme,
    blueprintKey: 'story_split',
  },
};

/** @summary Dispatched story — narrative only, no pull-quote callout */
export const DispatchedNarrativeOnly: Story = {
  args: {
    ...DispatchedStory.args,
    section: { ...storySection, sectionKey: 'about-story-narrative-only', items: [] },
  },
};
