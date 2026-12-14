import type { Meta, StoryObj } from '@storybook/react-vite';
import { DonutChart } from './DonutChart';

/* ─── Sample data ─────────────────────────────────────────────── */

const invoiceStatus = [
  { status: 'Paid', count: 42 },
  { status: 'Due', count: 11 },
  { status: 'Overdue', count: 4 },
];

const trafficShare = [
  { channel: 'Organic', visits: 2520 },
  { channel: 'Paid', visits: 1110 },
  { channel: 'Referral', visits: 470 },
  { channel: 'Social', visits: 260 },
];

/* ─── Meta ────────────────────────────────────────────────────── */

const meta: Meta<typeof DonutChart> = {
  title: 'Charts/donut-chart',
  component: DonutChart,
  tags: ['surface-shared'],
  parameters: {
    layout: 'padded',
  },
  argTypes: {
    title: { control: 'text', description: 'Chart title — rendered as an `<h2>`' },
    description: { control: 'text', description: 'One line under the title — period, unit, source' },
    centerLabel: { control: 'text', description: 'Text under the centre total. Default `"Total"`' },
    categoryLabel: { control: 'text', description: 'Heads the data table\'s first column. Default `"Category"`' },
    height: { control: { type: 'number', min: 120, max: 480, step: 20 }, description: 'Plot height in px. Default `240`' },
    loading: { control: 'boolean', description: 'Render the loading skeleton' },
    error: { control: 'text', description: 'Render an error Banner with this message' },
    errorTitle: { control: 'text', description: 'Title for the error Banner. Default `"Couldn\'t load"`' },
    empty: { control: 'boolean', description: 'Render the empty state. Defaults to `true` when `data` is empty' },
    emptyState: { control: false, description: 'Empty-state copy — `{ title, description }`. Set via code.' },
    skeleton: { control: false, description: 'Override the loading skeleton. Set via code.' },
    data: { control: false, description: 'One row per slice, clockwise from 12 o\'clock. Keep it to 5 or fewer. Set via code.' },
    categoryKey: { control: false, description: 'The `data` field naming each slice' },
    valueKey: { control: false, description: 'The numeric `data` field sizing each slice' },
    colors: {
      control: false,
      description: 'Colour per category name — `positive` / `warning` / `negative` for a status split. Unset categories take `categorical-1` … `-6` by position. Set via code.',
    },
    valueFormatter: { control: false, description: 'Formats centre, legend, tooltip and table values. Set via code.' },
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
type Story = StoryObj<typeof DonutChart>;

/* ─── Default — share of a whole ──────────────────────────────── */

/** @summary Donut — share of a whole, total in the centre */
export const Default: Story = {
  args: {
    title: 'Traffic share',
    description: 'Week of Oct 26',
    data: trafficShare,
    categoryKey: 'channel',
    valueKey: 'visits',
    centerLabel: 'Visits',
  },
};

/** @summary Status donut — slices coloured by valence */
export const StatusDonut: Story = {
  args: {
    title: 'Invoices by status',
    data: invoiceStatus,
    categoryKey: 'status',
    valueKey: 'count',
    centerLabel: 'Invoices',
    categoryLabel: 'Status',
    colors: { Paid: 'positive', Due: 'warning', Overdue: 'negative' },
  },
};

/* ─── Dark theme ──────────────────────────────────────────────── */

/** @summary Donut in the dark theme */
export const DonutDark: Story = {
  ...Default,
  globals: { themeNumber: 'brik-dark' },
};
