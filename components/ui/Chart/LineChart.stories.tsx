import type { Meta, StoryObj } from '@storybook/react-vite';
import { LineChart } from './LineChart';

/* ─── Sample data ─────────────────────────────────────────────── */

const week = (n: number) => new Date(Date.UTC(2026, 8, 7 + n * 7));
const weeklyVisits = [
  { week: week(0), organic: 1820, paid: 640, referral: 310 },
  { week: week(1), organic: 1910, paid: 720, referral: 290 },
  { week: week(2), organic: 2050, paid: 810, referral: 350 },
  { week: week(3), organic: 1980, paid: 905, referral: 330 },
  { week: week(4), organic: 2240, paid: 870, referral: 410 },
  { week: week(5), organic: 2390, paid: 960, referral: 380 },
  { week: week(6), organic: 2310, paid: 1040, referral: 450 },
  { week: week(7), organic: 2520, paid: 1110, referral: 470 },
];

/* ─── Meta ────────────────────────────────────────────────────── */

const meta: Meta<typeof LineChart> = {
  title: 'Charts/line-chart',
  component: LineChart,
  tags: ['surface-shared'],
  parameters: {
    layout: 'padded',
  },
  argTypes: {
    title: { control: 'text', description: 'Chart title — rendered as an `<h2>`' },
    description: { control: 'text', description: 'One line under the title — period, unit, source' },
    xAxisLabel: { control: 'text', description: 'Caption for the x (time / category) axis' },
    yAxisLabel: { control: 'text', description: 'Caption for the value axis — the unit' },
    height: { control: { type: 'number', min: 120, max: 480, step: 20 }, description: 'Plot height in px. Default `240`' },
    loading: { control: 'boolean', description: 'Render the loading skeleton' },
    error: { control: 'text', description: 'Render an error Banner with this message' },
    errorTitle: { control: 'text', description: 'Title for the error Banner. Default `"Couldn\'t load"`' },
    empty: { control: 'boolean', description: 'Render the empty state. Defaults to `true` when `data` is empty' },
    emptyState: { control: false, description: 'Empty-state copy — `{ title, description }`. Set via code.' },
    skeleton: { control: false, description: 'Override the loading skeleton. Set via code.' },
    data: { control: false, description: 'One row per x position. Set via code.' },
    xKey: { control: false, description: 'The `data` field holding the x value — a string, number or Date' },
    series: { control: false, description: 'Numeric fields to plot, each `{ key, label, color? }`. Set via code.' },
    valueFormatter: { control: false, description: 'Formats axis, tooltip and table values. Set via code.' },
    xFormatter: { control: false, description: 'Formats x values on the axis, in the tooltip and in the table. Set via code.' },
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
type Story = StoryObj<typeof LineChart>;

/* ─── Default — three series labelled at their ends ───────────── */

/** @summary Line chart — three series labelled at their ends */
export const Default: Story = {
  args: {
    title: 'Weekly visits by channel',
    description: 'Last 8 weeks',
    data: weeklyVisits,
    xKey: 'week',
    series: [
      { key: 'organic', label: 'Organic' },
      { key: 'paid', label: 'Paid' },
      { key: 'referral', label: 'Referral' },
    ],
    yAxisLabel: 'Visits',
  },
};

/* ─── Dark theme ──────────────────────────────────────────────── */

/** @summary Line chart in the dark theme */
export const LineDark: Story = {
  ...Default,
  globals: { themeNumber: 'brik-dark' },
};
