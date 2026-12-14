import type { Meta, StoryObj } from '@storybook/react-vite';
import { Sparkline } from './Sparkline';
import { Stat } from '../Stat';
import { Card } from '../Card';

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

const weeklyTotals = weeklyVisits.map((d) => d.organic + d.paid + d.referral);
const weekLabels = weeklyVisits.map((d) =>
  d.week.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }),
);

/* ─── Meta ────────────────────────────────────────────────────── */

const meta: Meta<typeof Sparkline> = {
  title: 'Charts/sparkline',
  component: Sparkline,
  tags: ['surface-shared'],
  parameters: {
    layout: 'padded',
  },
  argTypes: {
    label: { control: 'text', description: 'Accessible name — what the trend is. Also captions the hidden data table' },
    color: {
      control: 'select',
      options: [
        'neutral',
        'categorical-1',
        'categorical-2',
        'categorical-3',
        'categorical-4',
        'categorical-5',
        'categorical-6',
        'positive',
        'warning',
        'negative',
        'info',
      ],
      description: 'Colour token suffix. Default `categorical-1`',
    },
    height: { control: { type: 'number', min: 16, max: 96, step: 4 }, description: 'Height in px. Default `32`. Width fills the container' },
    data: { control: false, description: 'The values, oldest first. Set via code.' },
    pointLabels: { control: false, description: 'Name for each point in the hidden data table. Set via code.' },
    valueFormatter: { control: false, description: 'Formats values in the hidden data table. Set via code.' },
  },
  decorators: [
    (Story) => (
      <div style={{ width: '100%', maxWidth: 280 }}>
        <Story />
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof Sparkline>;

/* ─── Default — the bare sparkline ────────────────────────────── */

/** @summary Bare sparkline — a trend with no axes or legend */
export const Default: Story = {
  args: {
    data: weeklyTotals,
    pointLabels: weekLabels,
    label: 'Weekly visits, last 8 weeks',
  },
};

/* ─── Pattern — inside a Stat ─────────────────────────────────── */

/** @summary Sparkline in a Stat's supplementary slot */
export const SparklineInStat: Story = {
  render: () => (
    <Card>
      <Stat
        label="Weekly visits"
        value="4,100"
        order="label-first"
        trend={{ direction: 'up', delta: '+6% vs last week' }}
        supplementary={
          <Sparkline
            data={weeklyTotals}
            pointLabels={weekLabels}
            label="Weekly visits, last 8 weeks"
          />
        }
      />
    </Card>
  ),
};

/* ─── Dark theme ──────────────────────────────────────────────── */

/** @summary Sparkline in a Stat, dark theme */
export const SparklineDark: Story = {
  ...SparklineInStat,
  globals: { themeNumber: 'brik-dark' },
};
