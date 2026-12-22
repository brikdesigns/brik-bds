import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Icon } from '@iconify/react';
import { ServiceTag } from '../ServiceTag/ServiceTag';
import {
  MultiSelect,
  type MultiSelectOption,
  type MultiSelectOptionGroup,
} from './MultiSelect';

/* ─── Sample data ─────────────────────────────────────────────── */

const serviceOptions: MultiSelectOption[] = [
  { label: 'Brand Design', value: 'brand', icon: <Icon icon="ph:paint-brush" /> },
  { label: 'Marketing', value: 'marketing', icon: <Icon icon="ph:megaphone" /> },
  { label: 'Information Design', value: 'information', icon: <Icon icon="ph:info" /> },
  { label: 'Product Design', value: 'product', icon: <Icon icon="ph:cube" /> },
  { label: 'Service Design', value: 'service', icon: <Icon icon="ph:gear" /> },
];

// Offerings grouped under their service line — renders one labelled group per line.
const groupedOfferings: MultiSelectOptionGroup[] = [
  {
    label: 'Brand',
    options: [
      { label: 'Logo & identity', value: 'logo', icon: <Icon icon="ph:paint-brush" /> },
      { label: 'Brand guidelines', value: 'guidelines', icon: <Icon icon="ph:book-open" /> },
    ],
  },
  {
    label: 'Marketing',
    options: [
      { label: 'Campaign design', value: 'campaign', icon: <Icon icon="ph:megaphone" /> },
      { label: 'Social templates', value: 'social', icon: <Icon icon="ph:share-network" /> },
    ],
  },
  {
    label: 'Product',
    options: [
      { label: 'UI design', value: 'ui', icon: <Icon icon="ph:cube" /> },
      { label: 'Design system', value: 'design-system', icon: <Icon icon="ph:stack" /> },
    ],
  },
];

// Options whose selected chip is a line-colored ServiceTag (not a neutral Tag).
const serviceTagOptions: MultiSelectOption[] = [
  { label: 'Brand identity', value: 'brand-id', category: 'brand' },
  { label: 'Email campaign', value: 'email', category: 'marketing' },
  { label: 'Design system', value: 'design-system', category: 'product' },
].map((o) => ({
  label: o.label,
  value: o.value,
  // Dropdown row glyph: the line-colored ServiceTag glyph shows in the list too.
  icon: <ServiceTag category={o.category as 'brand' | 'marketing' | 'product'} variant="icon" serviceName={o.label} size="sm" />,
  // Function form: the remove control goes into ServiceTag's trailing slot, so
  // it renders inside the pill and inherits the service text color.
  chip: (remove) => (
    <ServiceTag category={o.category as 'brand' | 'marketing' | 'product'} variant="icon-text" serviceName={o.label} label={o.label} size="sm" trailing={remove} />
  ),
}));

/* ─── Meta ────────────────────────────────────────────────────── */

const meta: Meta<typeof MultiSelect> = {
  title: 'Components/multi-select',
  component: MultiSelect,
  tags: ['surface-shared'],
  parameters: { layout: 'padded' },
  decorators: [(Story) => <div style={{ width: 420 }}><Story /></div>],
  argTypes: {
    size: {
      control: 'select',
      options: ['sm', 'md', 'lg'],
      description: 'Size token (sm=32px, md=40px, lg=48px). Matches Select / TextInput scale. Default `md`.',
    },
    label: {
      control: 'text',
      description: 'Optional label rendered above the dropdown. Names the trigger button and the listbox.',
    },
    placeholder: {
      control: 'text',
      description: 'Placeholder text shown in the dropdown when more options are available.',
    },
    helperText: {
      control: 'text',
      description: 'Hint text under the dropdown. Hidden when `error` is present.',
    },
    error: {
      control: 'text',
      description: 'Error message. Shown as an alert and linked to the trigger via `aria-describedby`.',
    },
    fullWidth: {
      control: 'boolean',
      description: 'Stretch wrapper to its container width. Default `true`.',
    },
    disabled: {
      control: 'boolean',
      description: 'Locks the dropdown and disables Tag remove buttons.',
    },
    tagSize: {
      control: 'select',
      options: ['sm', 'md', 'lg'],
      description: 'Tag size for selected items. Defaults to matching the `size` prop.',
    },
    options: {
      control: false,
      description: 'Array of `MultiSelectOption` ({ label, value, icon?, chip? }) or `MultiSelectOptionGroup` ({ label, options }). `chip` renders a custom node (e.g. a line-colored `ServiceTag`) as the selected pill; entries with an `options` key render as a labelled group in the dropdown. Mix freely. Set in code; Storybook Controls cannot render a complex array editor usefully.',
    },
    value: {
      control: false,
      description: 'Controlled selected values (array of `value` strings). Pair with `onChange`. Use `defaultValue` for uncontrolled.',
    },
    defaultValue: {
      control: false,
      description: 'Initial selected values for uncontrolled use.',
    },
    onChange: {
      action: 'changed',
      description: 'Called with the full updated array of selected values whenever the selection changes.',
    },
  },
};

export default meta;
type Story = StoryObj<typeof MultiSelect>;

/* ═══════════════════════════════════════════════════════════════
   DEFAULT — single canonical story per ADR-010 §components without
   a variant axis. All variation (size, tagSize, error, disabled,
   helper text, fullWidth) is exposed via Controls. Slot props
   (options, value, defaultValue) are documented but set in code.
   ═══════════════════════════════════════════════════════════════ */

/** @summary Multi-select dropdown with removable Tag chips */
export const Default: Story = {
  args: {
    label: 'Service lines',
    placeholder: 'Select service lines...',
    helperText: 'Choose all services that apply',
    size: 'md',
    fullWidth: true,
    options: serviceOptions,
    defaultValue: ['brand', 'marketing'],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('button', { name: 'Service lines' });
    await expect(trigger).toBeVisible();
    // Pre-selected chips render below the trigger.
    await expect(canvas.getByText('Brand Design')).toBeVisible();
    await expect(canvas.getByText('Marketing')).toBeVisible();
    // The picker is an ARIA multi-select listbox, not a native <select>.
    await expect(canvasElement.querySelector('select')).toBeNull();
    await userEvent.click(trigger);
    const listbox = await within(document.body).findByRole('listbox');
    await expect(listbox).toHaveAttribute('aria-multiselectable', 'true');
    // Picked options stay in the list, marked selected; a click toggles without closing.
    await expect(within(listbox).getByRole('option', { name: 'Brand Design' })).toHaveAttribute('aria-selected', 'true');
    await userEvent.click(within(listbox).getByRole('option', { name: 'Product Design' }));
    await expect(canvas.getByRole('button', { name: 'Remove Product Design' })).toBeVisible();
    await expect(listbox).toBeVisible();
    await userEvent.click(within(listbox).getByRole('option', { name: 'Product Design' }));
    await expect(canvas.queryByRole('button', { name: 'Remove Product Design' })).toBeNull();
    // Esc closes the list.
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(within(document.body).queryByRole('listbox')).toBeNull());
  },
};

/** Options segmented under service-line headers — the dropdown renders one
 *  labelled group per line; selecting from any group adds a chip as usual.
 *  @summary Grouped options under service-line headers */
export const Grouped: Story = {
  args: {
    label: 'Offerings',
    placeholder: 'Select offerings...',
    helperText: 'Grouped by service line',
    size: 'md',
    fullWidth: true,
    options: groupedOfferings,
    defaultValue: ['logo'],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('button', { name: 'Offerings' });
    await expect(trigger).toBeVisible();
    await userEvent.click(trigger);
    const listbox = await within(document.body).findByRole('listbox');
    // Each service line renders as a labelled group inside the listbox.
    await expect(within(listbox).getByRole('group', { name: 'Marketing' })).toBeInTheDocument();
    await expect(within(listbox).getByRole('group', { name: 'Brand' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    // Pre-selected option renders as a chip below.
    await expect(canvas.getByText('Logo & identity')).toBeVisible();
  },
};

/** Selected items render as line-colored `ServiceTag` chips (via `option.chip`)
 *  instead of the neutral default `Tag`, each with an owned remove control.
 *  @summary Custom ServiceTag chips for selections */
export const Custom: Story = {
  args: {
    label: 'Services you’re interested in',
    placeholder: 'Select services...',
    size: 'md',
    fullWidth: true,
    options: serviceTagOptions,
    defaultValue: ['brand-id', 'email'],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Services you’re interested in' })).toBeVisible();
    // Selected items render as ServiceTag pills (not neutral Tags) + a remove button.
    await expect(canvas.getByRole('button', { name: 'Remove Brand identity' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Remove Email campaign' })).toBeVisible();
    // The dropdown rows render each option's `icon` node (a ServiceTag glyph) beside its label.
    await userEvent.click(canvas.getByRole('button', { name: 'Services you’re interested in' }));
    const listbox = await within(document.body).findByRole('listbox');
    const row = within(listbox).getByRole('option', { name: /Design system/ });
    await expect(row.querySelector('.bds-multi-select__option-icon svg, .bds-multi-select__option-icon img, .bds-multi-select__option-icon [class*="service-tag"]')).not.toBeNull();
    await userEvent.keyboard('{Escape}');
  },
};
