import type { Meta, StoryObj } from '@storybook/react-vite';
import { ColorSwatch } from './ColorSwatch';

/**
 * ColorSwatch — one palette colour: fill, name, tier, hex and Pantone. The hex
 * is always printed, so colour is never the only carrier of the value.
 * @summary One palette colour with its name and values
 */
const meta: Meta<typeof ColorSwatch> = {
  title: 'Content/color-swatch',
  component: ColorSwatch,
  tags: ['surface-shared'],
  parameters: { layout: 'padded' },
  argTypes: {
    hex: { control: 'text', description: 'CSS hex colour. Drives the fill and is printed as text.' },
    name: { control: 'text' },
    tier: { control: 'text', description: 'Palette tier label, shown as a Badge.' },
    pantone: { control: 'text', description: 'Pantone reference, printed as text.' },
    ramp: {
      control: 'object',
      description: 'Ordered hex steps. Thin strip under the fill, `card` size only.',
    },
    size: {
      control: 'inline-radio',
      options: ['card', 'compact'],
      description: '`card` for a profile or grid; `compact` for sheets and table rows.',
    },
  },
};

export default meta;
type Story = StoryObj<typeof ColorSwatch>;

const POPPY_RAMP = ['#FDECE8', '#F8C5B9', '#F09A86', '#E35335', '#B83D24', '#7F2917'];

/** @summary Card with ramp, tier and Pantone — the full profile swatch */
export const Default: Story = {
  args: {
    name: 'Poppy',
    hex: '#E35335',
    tier: 'Primary',
    pantone: 'PMS 7625 C',
    ramp: POPPY_RAMP,
    size: 'card',
  },
  decorators: [(Story) => <div style={{ width: '240px' }}><Story /></div>],
};

/** @summary Card without a ramp — no strip is drawn */
export const WithoutRamp: Story = {
  args: { ...Default.args, ramp: undefined },
  decorators: Default.decorators,
};

/** @summary Card with only a name and hex — tier and Pantone omitted */
export const Minimal: Story = {
  args: { name: 'Slate', hex: '#475569', size: 'card' },
  decorators: Default.decorators,
};

/** @summary Compact row for sheets and table rows — ramp is ignored */
export const Compact: Story = {
  args: { ...Default.args, size: 'compact' },
};

/** @summary Compact without tier or Pantone */
export const CompactMinimal: Story = {
  args: { name: 'Slate', hex: '#475569', size: 'compact' },
};
