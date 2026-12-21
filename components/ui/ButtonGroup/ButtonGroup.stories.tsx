import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { ButtonGroup } from './ButtonGroup';
import { Button } from '../Button';

/* ─── Meta ────────────────────────────────────────────────────── */

const meta: Meta<typeof ButtonGroup> = {
  title: 'Containers/button-group',
  component: ButtonGroup,
  tags: ['surface-shared'],
  parameters: { layout: 'centered' },
  argTypes: {
    orientation: {
      control: 'select',
      options: ['horizontal', 'vertical'],
      description: 'Stack direction. Default `horizontal`.',
    },
    align: {
      control: 'select',
      options: ['start', 'center', 'end', 'between'],
      description:
        'Horizontal alignment within the container. ' +
        '`end` is the canonical modal / sheet action-row choice (primary far right, secondary to its left). ' +
        '`between` places the first child against the leading edge and the last against the trailing edge.',
    },
    size: {
      control: 'select',
      options: ['xs', 'sm', 'md', 'lg', 'xl'],
      description: 'Size applied to every child that sets no `size` of its own, so text and icon buttons share one height.',
    },
    maxVisible: {
      control: 'number',
      description: 'Buttons shown before the rest roll into an overflow Menu. Default 3, primary included. Horizontal groups only.',
    },
    fullWidth: {
      control: 'boolean',
      description: 'Stretch buttons to fill container width equally. When true, `align` is ignored.',
    },
    children: {
      control: false,
      description: 'Button / IconButton children. Story args render canonical 3-4 button compositions.',
    },
  },
};

export default meta;
type Story = StoryObj<typeof ButtonGroup>;

/* ═══════════════════════════════════════════════════════════════
   DEFAULT — canonical action set: 1 primary + 2 secondary buttons
   in horizontal layout. Use Controls to flip orientation / align /
   fullWidth.
   ═══════════════════════════════════════════════════════════════ */

/** @summary Default — primary + outline + secondary action set */
export const Default: Story = {
  args: {
    orientation: 'horizontal',
    align: 'start',
    fullWidth: false,
  },
  render: (args) => (
    <ButtonGroup {...args}>
      <Button variant="primary">Save</Button>
      <Button variant="outline">Preview</Button>
      <Button variant="secondary">Cancel</Button>
    </ButtonGroup>
  ),
};

/* ═══════════════════════════════════════════════════════════════
   ICON-BUTTON GROUP — composing IconButton children. Common for
   inline toolbars on rows / cards (edit, copy, share, delete).
   ═══════════════════════════════════════════════════════════════ */

/** @summary Icon-button toolbar — up to 3 actions */
export const IconButtonGroup: Story = {
  args: {
    orientation: 'horizontal',
    align: 'start',
    fullWidth: false,
  },
  render: (args) => (
    <ButtonGroup {...args}>
      <Button iconPurpose="edit" label="Edit" variant="secondary" />
      <Button iconPurpose="copy" label="Copy" variant="secondary" />
      <Button iconPurpose="delete" label="Delete" variant="negative" />
    </ButtonGroup>
  ),
};

/* ═══════════════════════════════════════════════════════════════
   ACTION-BAR — modal / sheet action row. Per platform conventions
   (macOS HIG, Material, Carbon), the primary action sits on the
   far right with secondary actions to its LEFT. align="end" with
   [secondary, primary] order achieves this.
   ═══════════════════════════════════════════════════════════════ */

/** @summary Action bar — modal / sheet row, primary far right */
export const ActionBar: Story = {
  parameters: { layout: 'padded' },
  decorators: [(Story) => <div style={{ width: 480 }}><Story /></div>],
  args: {
    orientation: 'horizontal',
    align: 'end',
    fullWidth: false,
  },
  render: (args) => (
    <ButtonGroup {...args}>
      <Button variant="secondary">Cancel</Button>
      <Button variant="primary">Save</Button>
    </ButtonGroup>
  ),
};

/* ═══════════════════════════════════════════════════════════════
   OVERFLOW — a 4th and later button rolls into a Menu. Icon groups
   get a [⋯] icon button; text groups get a "View More" text button.
   ═══════════════════════════════════════════════════════════════ */

/** @summary Icon overflow — 5 icon buttons, 3 shown plus [⋯] */
export const IconOverflow: Story = {
  parameters: { layout: 'padded' },
  decorators: [(Story) => <div style={{ minHeight: 220 }}><Story /></div>],
  args: { size: 'sm' },
  render: (args) => (
    <ButtonGroup {...args}>
      <Button iconPurpose="edit" label="Edit" variant="secondary" />
      <Button iconPurpose="copy" label="Copy" variant="secondary" />
      <Button iconPurpose="view" label="View" variant="secondary" />
      <Button iconPurpose="delete" label="Delete" variant="negative" />
      <Button iconPurpose="edit" label="Rename" variant="secondary" />
    </ButtonGroup>
  ),
};

/** @summary Text overflow — 5 text buttons, 3 shown plus "View More" */
export const TextOverflow: Story = {
  parameters: { layout: 'padded' },
  decorators: [(Story) => <div style={{ minHeight: 220 }}><Story /></div>],
  args: { size: 'sm' },
  render: (args) => (
    <ButtonGroup {...args}>
      <Button variant="primary">Save</Button>
      <Button variant="outline">Preview</Button>
      <Button variant="secondary">Cancel</Button>
      <Button variant="secondary">Duplicate</Button>
      <Button variant="secondary">Archive</Button>
    </ButtonGroup>
  ),
};

/* ═══════════════════════════════════════════════════════════════
   INTERACTION TESTS — play-only, hidden from MCP + sidebar.
   ═══════════════════════════════════════════════════════════════ */

/** @summary Verifies the overflow Menu holds the buttons past the third */
export const InteractionTestOverflow: Story = {
  tags: ['!manifest', 'interaction-test'],
  args: { size: 'sm' },
  render: (args) => (
    <ButtonGroup {...args}>
      <Button iconPurpose="edit" label="Edit" variant="secondary" />
      <Button iconPurpose="copy" label="Copy" variant="secondary" />
      <Button iconPurpose="view" label="View" variant="secondary" />
      <Button iconPurpose="delete" label="Delete" variant="negative" />
      <Button iconPurpose="edit" label="Rename" variant="secondary" />
    </ButtonGroup>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole('button', { name: 'Delete' })).toBeNull();
    await expect(canvas.getByRole('button', { name: 'View' })).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'More actions' }));
    // Presence, not visibility: the Menu fades in, and the visual suite pauses animations at opacity 0.
    await expect(await canvas.findByRole('menuitem', { name: 'Delete' })).toBeInTheDocument();
    await expect(canvas.getByRole('menuitem', { name: 'Rename' })).toBeInTheDocument();
  },
};

/** @summary Verifies text and icon buttons share height at every size */
export const InteractionTestEqualHeight: Story = {
  tags: ['!manifest', 'interaction-test'],
  render: () => (
    <div>
      {(['xs', 'sm', 'md', 'lg', 'xl'] as const).map((size) => (
        <ButtonGroup key={size} size={size} data-testid={`group-${size}`}>
          <Button variant="secondary">Text</Button>
          <Button iconPurpose="edit" label="Edit" variant="secondary" />
        </ButtonGroup>
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    for (const size of ['xs', 'sm', 'md', 'lg', 'xl']) {
      const group = within(canvasElement).getByTestId(`group-${size}`);
      const [text, icon] = Array.from(group.querySelectorAll('button'));
      await expect(text.getBoundingClientRect().height).toBe(icon.getBoundingClientRect().height);
    }
  },
};
