import type { Meta, StoryObj } from '@storybook/react-vite';
import { IndustryTag, INDUSTRIES } from './IndustryTag';

/* ─── Meta ────────────────────────────────────────────────────── */

const meta: Meta<typeof IndustryTag> = {
  title: 'Components/industry-tag',
  component: IndustryTag,
  tags: ['surface-shared'],
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    industry: {
      control: 'select',
      options: INDUSTRIES,
      description: 'Which industry to name. Sets the canonical icon and label — neither is a prop.',
    },
    size: {
      control: 'select',
      options: ['xs', 'sm', 'md', 'lg'],
      description: 'Shared Tag size scale. `xs` is icon-only; the label becomes the accessible name.',
    },
    appearance: {
      control: 'select',
      options: ['solid', 'subtle', 'outline'],
    },
    color: {
      control: 'select',
      options: ['neutral', 'blue', 'green', 'orange', 'purple', 'yellow', 'red'],
    },
    density: {
      control: 'select',
      options: ['comfortable', 'compact'],
    },
  },
};

export default meta;
type Story = StoryObj<typeof IndustryTag>;

/* ═══════════════════════════════════════════════════════════════
   DEFAULT — args-driven sandbox. Controls work.
   ═══════════════════════════════════════════════════════════════ */

/** @summary Interactive playground for prop tweaking */
export const Default: Story = {
  args: { industry: 'smb', size: 'md' },
};

/* ═══════════════════════════════════════════════════════════════
   VARIANTS — one story per industry (each carries its own icon + label).
   ═══════════════════════════════════════════════════════════════ */

/** @summary Small and medium business — storefront glyph */
export const Smb: Story = {
  args: { industry: 'smb' },
};

/** @summary Dental practices — tooth glyph */
export const Dental: Story = {
  args: { industry: 'dental' },
};

/** @summary Real estate — house glyph */
export const RealEstate: Story = {
  args: { industry: 'real-estate' },
};
