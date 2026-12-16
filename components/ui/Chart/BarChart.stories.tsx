import type { Meta, StoryObj } from '@storybook/react-vite';
import { BarChart } from './BarChart';
import { Stat } from '../Stat';
import { Card } from '../Card';
import { Grid } from '../Grid';
import { Stack } from '../Stack';
import { DonutChart } from './DonutChart';

/* ─── Sample data ─────────────────────────────────────────────── */

const monthlyRevenue = [
  { month: 'Jan', revenue: 18400, target: 20000 },
  { month: 'Feb', revenue: 21250, target: 20000 },
  { month: 'Mar', revenue: 19800, target: 21000 },
  { month: 'Apr', revenue: 24100, target: 21000 },
  { month: 'May', revenue: 26350, target: 22000 },
  { month: 'Jun', revenue: 23900, target: 22000 },
];

const servicesByHours = [
  { service: 'Website maintenance and hosting', hours: 142 },
  { service: 'Brand identity refresh', hours: 96 },
  { service: 'Search engine optimisation', hours: 74 },
  { service: 'Email campaign production', hours: 51 },
  { service: 'Photography direction', hours: 23 },
];

const invoiceStatus = [
  { status: 'Paid', count: 42 },
  { status: 'Due', count: 11 },
  { status: 'Overdue', count: 4 },
];

const dollars = (v: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(v);

/* ─── Meta ────────────────────────────────────────────────────── */

const meta: Meta<typeof BarChart> = {
  title: 'Charts/bar-chart',
  component: BarChart,
  tags: ['surface-shared'],
  parameters: {
    layout: 'padded',
  },
  argTypes: {
    title: { control: 'text', description: 'Chart title — rendered as an `<h2>`' },
    description: { control: 'text', description: 'One line under the title — period, unit, source' },
    orientation: {
      control: 'inline-radio',
      options: ['vertical', 'horizontal'],
      description: '`vertical` (column, default) or `horizontal` (bar, for long labels)',
    },
    stacked: { control: 'boolean', description: 'Stack the series into one bar per category instead of grouping them' },
    tableMode: {
      control: 'inline-radio',
      options: ['inline', 'sheet'],
      description: '`inline` (default) reveals the data table under the plot; `sheet` opens it in a Sheet titled with the chart title',
    },
    bordered: { control: 'boolean', description: 'Frame the chart as a panel — the fill, border, radius and padding of `Card layout="metric"`. Default `false`' },
    height: { control: { type: 'number', min: 120, max: 480, step: 20 }, description: 'Plot height in px' },
    loading: { control: 'boolean', description: 'Render the loading skeleton' },
    error: { control: 'text', description: 'Render an error Banner with this message' },
    errorTitle: { control: 'text', description: 'Title for the error Banner. Default `"Couldn\'t load"`' },
    empty: { control: 'boolean', description: 'Render the empty state. Defaults to `true` when `data` is empty' },
    emptyState: { control: false, description: 'Empty-state copy — `{ title, description }`. Set via code.' },
    skeleton: { control: false, description: 'Override the loading skeleton. Set via code.' },
    categoryAxisLabel: { control: 'text', description: 'Caption for the category axis. Also heads the data table\'s first column' },
    valueAxisLabel: { control: 'text', description: 'Caption for the value axis — the unit' },
    data: { control: false, description: 'One row per category. Set via code.' },
    series: { control: false, description: 'Numeric fields to plot, each `{ key, label, color? }`. Set via code.' },
    categoryKey: { control: false, description: 'The `data` field naming each category' },
    valueFormatter: { control: false, description: 'Formats axis, tooltip and table values. Set via code.' },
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
type Story = StoryObj<typeof BarChart>;

/* ─── Default — single-series column ──────────────────────────── */

/** @summary Single-series column chart — no legend, title names it */
export const Default: Story = {
  args: {
    title: 'Monthly revenue',
    description: 'January – June 2026',
    data: monthlyRevenue,
    categoryKey: 'month',
    series: [{ key: 'revenue', label: 'Revenue' }],
    valueFormatter: dollars,
  },
};

/** @summary Data table opens in a Sheet, no page reflow */
export const TableInSheet: Story = {
  args: { ...Default.args, tableMode: 'sheet' },
};

/** @summary Horizontal bar — long category labels */
export const Horizontal: Story = {
  args: {
    title: 'Hours by service',
    description: 'Last 90 days',
    data: servicesByHours,
    categoryKey: 'service',
    series: [{ key: 'hours', label: 'Hours' }],
    orientation: 'horizontal',
    valueAxisLabel: 'Hours logged',
  },
};

/** @summary Horizontal bars with a legend showing each series total */
export const HorizontalValuedLegend: Story = {
  args: {
    title: 'Hours by service line',
    description: 'Last 90 days',
    data: [
      { service: 'Design', billable: 120, internal: 30 },
      { service: 'Development', billable: 210, internal: 45 },
      { service: 'Marketing', billable: 90, internal: 20 },
    ],
    categoryKey: 'service',
    series: [
      { key: 'billable', label: 'Billable', detail: '420 h' },
      { key: 'internal', label: 'Internal', detail: '95 h' },
    ],
    orientation: 'horizontal',
    valueAxisLabel: 'Hours logged',
  },
};

/** @summary Grouped columns — two series with a toggling legend */
export const GroupedSeries: Story = {
  args: {
    title: 'Revenue against target',
    description: 'January – June 2026',
    data: monthlyRevenue,
    categoryKey: 'month',
    series: [
      { key: 'revenue', label: 'Revenue', color: 'categorical-1' },
      { key: 'target', label: 'Target', color: 'neutral' },
    ],
    valueFormatter: dollars,
  },
};

const serviceLines = ['Brand', 'Web', 'SEO', 'Content', 'Social', 'Reporting'];
const engagementsByStatus = serviceLines.map((line, i) => ({
  line,
  active: 6 + ((i * 3) % 5),
  onboarding: 2 + (i % 3),
  paused: 1 + ((i + 1) % 2),
  completed: 4 + ((i * 2) % 6),
}));

/** @summary Stacked columns — 6 categories, 4 series */
export const Stacked: Story = {
  args: {
    title: 'Engagements by service line',
    description: 'Split by delivery status',
    data: engagementsByStatus,
    categoryKey: 'line',
    stacked: true,
    series: [
      { key: 'active', label: 'Active' },
      { key: 'onboarding', label: 'Onboarding' },
      { key: 'paused', label: 'Paused' },
      { key: 'completed', label: 'Completed' },
    ],
    valueAxisLabel: 'Engagements',
  },
};

/* ─── Chart block slots ───────────────────────────────────────── */

/** @summary Chart block, stacked — headline, KPI strip, plot, table */
export const BlockStacked: Story = {
  args: {
    title: 'Revenue',
    description: 'January to June',
    data: monthlyRevenue,
    categoryKey: 'month',
    series: [{ key: 'revenue', label: 'Revenue' }],
    valueFormatter: dollars,
    headline: {
      value: '$48.2k',
      label: 'Revenue, last 6 months',
      trend: { delta: '+12%', direction: 'up' },
    },
    kpis: [
      { value: '$8.0k', label: 'Monthly average' },
      { value: '$26.4k', label: 'Best month' },
      { value: '3', label: 'Months over target' },
    ],
  },
};

/** @summary Chart block, split — plot beside an aside */
export const BlockSplit: Story = {
  args: {
    title: 'Hours by service',
    description: 'Last 90 days',
    data: servicesByHours,
    categoryKey: 'service',
    series: [{ key: 'hours', label: 'Hours' }],
    orientation: 'horizontal',
    arrangement: 'split',
    headline: { value: '1,240 h', label: 'Logged', trend: { delta: '+8%', direction: 'up' } },
    aside: (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--bds-gap-md)' }}>
        <Stat size="lg" value="62%" label="Billable share" />
        <Stat size="lg" value="14" label="Active engagements" />
      </div>
    ),
  },
};

/* ─── Bordered — a chart level with the KPI cards beside it ───── */

/** @summary Bordered charts level with a row of metric cards */
export const Bordered: Story = {
  args: { ...Default.args, bordered: true },
  render: (args) => (
    <Stack gap="lg">
      <Grid columns="auto-fit" minColumnWidth="160px" gap="lg">
        <Card layout="metric" overline="Revenue" title="$143,800" detail="Last 6 months" />
        <Card layout="metric" overline="Hours logged" title="1,240" detail="Last 90 days" />
        <Card layout="metric" overline="Active engagements" title="14" detail="3 of 12 clients" />
        <Card layout="metric" overline="Overdue invoices" title="4" detail="Of 57 this period" />
      </Grid>
      <BarChart {...args} />
      <Grid columns="auto-fit" minColumnWidth="320px" gap="lg">
        <BarChart
          bordered
          title="Hours by service"
          description="Last 90 days"
          data={servicesByHours}
          categoryKey="service"
          series={[{ key: 'hours', label: 'Hours' }]}
          orientation="horizontal"
        />
        <DonutChart
          bordered
          title="Invoices by status"
          data={invoiceStatus}
          categoryKey="status"
          valueKey="count"
          centerLabel="Invoices"
        />
      </Grid>
    </Stack>
  ),
};

/* ─── States — loading, empty, error via the DataView shell ───── */

/** @summary Loading — the DataView skeleton fills the plot */
export const Loading: Story = {
  args: { ...Default.args, loading: true },
};

/** @summary Empty — no rows renders the empty state */
export const Empty: Story = {
  args: {
    ...Default.args,
    data: [],
    emptyState: { title: 'No revenue yet', description: 'Invoices paid this period appear here.' },
  },
};

/** @summary Error — a negative Banner replaces the plot */
export const ErrorState: Story = {
  args: { ...Default.args, error: 'The revenue report timed out. Try again in a minute.' },
};

/* ─── Dark theme — each chart in brik-dark ────────────────────── */

/** @summary Grouped columns in the dark theme */
export const BarDark: Story = {
  ...GroupedSeries,
  globals: { themeNumber: 'brik-dark' },
};
