import type { Meta, StoryObj } from '@storybook/react-vite';
import { TextLink } from '../TextLink';
import { StatusList, type StatusListItem } from './StatusList';

/* ─── Meta ────────────────────────────────────────────────────── */

const meta: Meta<typeof StatusList> = {
  title: 'Containers/status-list',
  component: StatusList,
  tags: ['surface-product'],
  // color-contrast is off: Brik-owned surfaces carry no colour gate (ADR-057); structural rules stay.
  parameters: {
    layout: 'padded',
    a11y: { test: 'error', options: { rules: { 'color-contrast': { enabled: false } } } },
  },
  argTypes: {
    items: {
      control: 'object',
      description:
        'Rows — each `{ id, title, description?, status, message? }`. `status` is `complete`, `in-progress`, `not-started`, `blocked`, `on-hold` or `failed`.',
    },
    className: { control: 'text', description: 'Extra class on the wrapping `<ul>`.' },
  },
};

export default meta;
type Story = StoryObj<typeof StatusList>;

const ITEMS: StatusListItem[] = [
  {
    id: 'structure',
    title: 'Site Structure',
    description: 'Page inventory, navigation hierarchy and CMS collections.',
    status: 'complete',
  },
  {
    id: 'content',
    title: 'Page Content',
    description: 'Homepage and interior pages, synced to the CMS.',
    status: 'in-progress',
  },
  {
    id: 'cms',
    title: 'CMS Content',
    description: 'Collection schemas plus initial entries.',
    status: 'not-started',
  },
  {
    id: 'hosting',
    title: 'Hosting Setup',
    description: 'Waiting on DNS access before the site can go live.',
    status: 'blocked',
  },
  {
    id: 'analytics',
    title: 'Analytics Setup',
    description: 'Paused until the client approves the tracking plan.',
    status: 'on-hold',
  },
  {
    id: 'seo',
    title: 'SEO Metadata',
    description: 'Meta titles, descriptions and Open Graph tags.',
    status: 'failed',
    message: 'The agent run failed before it finished. Retry it from the Tasks tab.',
  },
  {
    id: 'legal',
    title: 'Legal Pages',
    description: (
      <>
        Privacy policy and terms of service.{' '}
        <TextLink href="#legal-pages" size="sm">
          View the template
        </TextLink>
      </>
    ),
    status: 'not-started',
  },
];

/* ═══════════════════════════════════════════════════════════════
   DEFAULT — all six states, including a failed row with a message
   and a row whose description holds a small TextLink.
   ═══════════════════════════════════════════════════════════════ */

/** @summary All six states, error message, and inline link */
export const Default: Story = {
  args: { items: ITEMS },
};
