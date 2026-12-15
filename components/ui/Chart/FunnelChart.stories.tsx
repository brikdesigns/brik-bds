import type { Meta, StoryObj } from '@storybook/react-vite';
import { FunnelChart } from './FunnelChart';

/* ─── Sample data ─────────────────────────────────────────────── */

const proposals = [
  { stage: 'Sent', count: 120 },
  { stage: 'Viewed', count: 84 },
  { stage: 'Signed', count: 39 },
];

/* ─── Meta ────────────────────────────────────────────────────── */

const meta: Meta<typeof FunnelChart> = {
  title: 'Charts/funnel-chart',
  component: FunnelChart,
  tags: ['surface-shared'],
  parameters: {
    layout: 'padded',
  },
  argTypes: {
    title: { control: 'text', description: 'Chart title — rendered as an `<h2>`' },
    description: { control: 'text', description: 'One line under the title — period, unit, source' },
    stageLabel: { control: 'text', description: 'Heads the data table\'s first column. Default `"Stage"`' },
    height: { control: { type: 'number', min: 120, max: 480, step: 20 }, description: 'Plot height in px. Default `240`' },
    loading: { control: 'boolean', description: 'Render the loading skeleton' },
    error: { control: 'text', description: 'Render an error Banner with this message' },
    errorTitle: { control: 'text', description: 'Title for the error Banner. Default `"Couldn\'t load"`' },
    empty: { control: 'boolean', description: 'Render the empty state. Defaults to `true` when `data` is empty' },
    emptyState: { control: false, description: 'Empty-state copy — `{ title, description }`. Set via code.' },
    skeleton: { control: false, description: 'Override the loading skeleton. Set via code.' },
    data: { control: false, description: 'One row per stage in funnel order; the first stage is the whole. Set via code.' },
    stageKey: { control: false, description: 'The `data` field naming each stage' },
    valueKey: { control: false, description: 'The numeric `data` field counting each stage' },
    color: { control: false, description: 'Colour of every stage. Default `categorical-1`. Set via code.' },
    valueFormatter: { control: false, description: 'Formats counts in the labels, tooltip and table. Set via code.' },
  },
  decorators: [
    (Story) => (
      <div style={{ width: '100%', maxWidth: 720 }}>
        <Story />
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof FunnelChart>;

/* ─── Default — three stages ──────────────────────────────────── */

/** @summary Funnel chart — three stages, count and share beside each */
export const Default: Story = {
  args: {
    title: 'Proposal funnel',
    description: 'Last 90 days',
    data: proposals,
    stageKey: 'stage',
    valueKey: 'count',
    stageLabel: 'Stage',
  },
};
