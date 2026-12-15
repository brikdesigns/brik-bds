import type { Meta, StoryObj } from '@storybook/react-vite';
import { StatusStripChart } from './StatusStripChart';

/* ─── Sample data ─────────────────────────────────────────────── */

/** 45 days, oldest first — mostly healthy, with a short degraded run and one outage. */
const days = Array.from({ length: 45 }, (_, i) => {
  const date = new Date(2026, 10, 1 + i);
  const status = i === 17 ? 'down' : i >= 30 && i <= 32 ? 'degraded' : i === 8 ? 'unknown' : 'healthy';
  return { day: date, status };
});

/* ─── Meta ────────────────────────────────────────────────────── */

const meta: Meta<typeof StatusStripChart> = {
  title: 'Charts/status-strip-chart',
  component: StatusStripChart,
  tags: ['surface-shared'],
  parameters: {
    layout: 'padded',
  },
  argTypes: {
    title: { control: 'text', description: 'Chart title — rendered as an `<h2>`' },
    description: { control: 'text', description: 'One line under the title — period, unit, source' },
    showLegend: { control: 'boolean', description: 'Show the text legend. Default `true`' },
    periodLabel: { control: 'text', description: 'Heads the data table\'s first column. Default `"Period"`' },
    height: { control: { type: 'number', min: 16, max: 120, step: 4 }, description: 'Strip height in px. Default `40`' },
    loading: { control: 'boolean', description: 'Render the loading skeleton' },
    error: { control: 'text', description: 'Render an error Banner with this message' },
    errorTitle: { control: 'text', description: 'Title for the error Banner. Default `"Couldn\'t load"`' },
    empty: { control: 'boolean', description: 'Render the empty state. Defaults to `true` when `data` is empty' },
    emptyState: { control: false, description: 'Empty-state copy — `{ title, description }`. Set via code.' },
    skeleton: { control: false, description: 'Override the loading skeleton. Set via code.' },
    data: { control: false, description: 'One row per period, oldest first. Set via code.' },
    periodKey: { control: false, description: 'The `data` field naming each period' },
    statusKey: { control: false, description: 'The `data` field holding each period\'s status value' },
    statuses: {
      control: false,
      description: 'The statuses a period can hold — `{ value, label, color }`. Default healthy, degraded, down, no data. Set via code.',
    },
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
type Story = StoryObj<typeof StatusStripChart>;

/* ─── Default — 45 periods ────────────────────────────────────── */

/** @summary Status strip — 45 days of health, one tick per day */
export const Default: Story = {
  args: {
    title: 'Site health',
    description: 'Last 45 days',
    data: days,
    periodKey: 'day',
    statusKey: 'status',
    periodLabel: 'Day',
  },
};
