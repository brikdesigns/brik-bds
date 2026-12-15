import type { Meta, StoryObj } from '@storybook/react-vite';
import { AreaChart } from './AreaChart';

/* ─── Sample data ─────────────────────────────────────────────── */

const month = (n: number) => new Date(Date.UTC(2026, n, 1));
const billed = [
  { month: month(0), retainers: 4200, projects: 1800, hosting: 600 },
  { month: month(1), retainers: 4200, projects: 2600, hosting: 600 },
  { month: month(2), retainers: 4800, projects: 3100, hosting: 650 },
  { month: month(3), retainers: 4800, projects: 2900, hosting: 650 },
  { month: month(4), retainers: 5400, projects: 3800, hosting: 700 },
  { month: month(5), retainers: 5400, projects: 4400, hosting: 700 },
];
const money = (v: number) => `$${v.toLocaleString('en-US')}`;

/* ─── Meta ────────────────────────────────────────────────────── */

const meta: Meta<typeof AreaChart> = {
  title: 'Charts/area-chart',
  component: AreaChart,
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
    series: { control: false, description: 'Numeric fields to plot, up to 6, each `{ key, label, color? }`. More than one stacks. Set via code.' },
    valueFormatter: { control: false, description: 'Formats axis, tooltip and table values. Set via code.' },
    xFormatter: { control: false, description: 'Formats x values in the tooltip and in the table. Set via code.' },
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
type Story = StoryObj<typeof AreaChart>;

/* ─── Default — one series ────────────────────────────────────── */

/** @summary Area chart — a single series filled to the axis */
export const Default: Story = {
  args: {
    title: 'Retainer revenue',
    description: 'January to June',
    data: billed,
    xKey: 'month',
    series: [{ key: 'retainers', label: 'Retainers' }],
    valueFormatter: money,
    yAxisLabel: 'Billed (USD)',
  },
};

/* ─── Stacked — the top edge is the total ─────────────────────── */

/** @summary Area chart — three stacked series, the top edge is the total */
export const Stacked: Story = {
  args: {
    ...Default.args,
    title: 'Billed by service line',
    series: [
      { key: 'retainers', label: 'Retainers' },
      { key: 'projects', label: 'Projects' },
      { key: 'hosting', label: 'Hosting' },
    ],
  },
};

/* ─── Dark theme ──────────────────────────────────────────────── */

/** @summary Area chart in the dark theme */
export const AreaDark: Story = {
  ...Stacked,
  globals: { themeNumber: 'brik-dark' },
};
