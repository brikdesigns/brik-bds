import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { Metric } from './Metric';
import { Sparkline } from './Sparkline';
import { Grid } from '../Grid';
import { TextLink } from '../TextLink';

const meta: Meta<typeof Metric> = {
  title: 'Charts/metric',
  component: Metric,
  tags: ['surface-shared'],
  parameters: { layout: 'padded' },
  argTypes: {
    label: { control: 'text', description: 'What the figure counts. Shown above the value' },
    value: { control: 'text', description: 'The figure, pre-formatted. The tile applies no numeric formatting' },
    detail: {
      control: 'text',
      description: 'One line under the value, at most one figure. Use it or `description`, not both',
    },
    description: { control: 'text', description: 'Context for the figure, clamped to two lines' },
    trend: {
      control: 'object',
      description: '`{ direction: up | down | flat, delta }`: an arrow plus the pre-formatted change against a prior period',
    },
    supplementary: { control: false, description: 'One Sparkline, ProgressBar or Meter under the figure. Set via code' },
    action: { control: false, description: 'Trailing action slots: 1 primary + 1 secondary, or two secondary. Set via code' },
  },
  decorators: [
    (Story) => (
      <div style={{ width: '100%', maxWidth: 320 }}>
        <Story />
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof Metric>;

/** @summary Label, value and detail: the plain dashboard tile */
export const Default: Story = {
  args: {
    label: 'Collected this month',
    value: '$12,400',
    detail: 'Across 14 invoices',
  },
};

/** @summary With a trend: change against a prior period */
export const WithTrend: Story = {
  args: {
    label: 'Q1 revenue',
    value: '$48,250.75',
    detail: 'Across 14 invoices',
    trend: { direction: 'up', delta: '+12.4%' },
  },
};

/** @summary With a Sparkline in supplementary */
export const WithSparkline: Story = {
  args: {
    label: 'Monthly recurring revenue',
    value: '$48,250',
    trend: { direction: 'up', delta: '+12.4%' },
    supplementary: (
      <Sparkline
        label="Monthly recurring revenue, last 8 weeks"
        data={[31, 34, 33, 38, 41, 40, 45, 48]}
      />
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('img', { name: 'Monthly recurring revenue, last 8 weeks' }),
    ).toBeInTheDocument();
  },
};

/** @summary With a trailing action */
export const WithAction: Story = {
  args: {
    label: 'Collected this month',
    value: '$12,400',
    detail: 'Across 14 invoices',
    action: { primary: <TextLink href="#" size="sm">View billing</TextLink> },
  },
};

/**
 * A row of tiles stretched to equal height by a `Grid`: the dashboard KPI row.
 * Only the first tile adds an `action`; the trailing action sizes to its
 * content, so the label and detail do not wrap against it.
 *
 * @summary KPI row: a Grid of three metrics
 */
export const KpiRow: Story = {
  render: () => (
    <Grid columns={3} gap="md">
      <Metric
        label="Collected this month"
        value="$12,400"
        detail="Across 14 invoices"
        action={{ primary: <TextLink href="#" size="sm">View billing</TextLink> }}
      />
      <Metric label="Open projects" value="3" detail="1 due this week" />
      <Metric label="Active clients" value="27" detail="3 onboarding" />
    </Grid>
  ),
  parameters: { controls: { disable: true } },
  decorators: [
    (Story) => (
      <div style={{ width: '100%', maxWidth: 960 }}>
        <Story />
      </div>
    ),
  ],
};
