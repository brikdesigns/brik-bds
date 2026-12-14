import type { Meta, StoryObj } from '@storybook/react-vite';
import { BarChart } from './BarChart';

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
