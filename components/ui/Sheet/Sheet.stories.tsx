import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Sheet } from './Sheet';
import { Button } from '../Button';
import { TextInput } from '../TextInput';
import { Field } from '../Field';

const meta: Meta<typeof Sheet> = {
  title: 'Containers/sheet',
  component: Sheet,
  tags: ['surface-product'],
  parameters: { layout: 'centered' },
  argTypes: {
    side: { control: 'select', options: ['right', 'left', 'bottom'], description: 'Screen edge the sheet anchors to.' },
    variant: { control: 'select', options: ['default', 'floating'], description: '`floating` drops the backdrop and elevates + rounds the panel.' },
    density: { control: 'select', options: ['comfortable', 'compact'], description: '`compact` tightens body + footer vertical padding for data-dense sheets.' },
    mode: { control: 'select', options: [undefined, 'read', 'edit'], description: 'Drives the auto-footer — `read` → `[Close] [Edit]`, `edit` → `[Cancel] [Save]`.' },
    editTarget: { control: 'select', options: ['inline', 'page'], description: 'Semantic hint — `page` means `onEdit` navigates rather than flipping in place.' },
    title: { control: 'text', description: 'Header title.' },
    subtitle: { control: 'text', description: 'Eyebrow above the title.' },
    description: { control: 'text', description: 'Secondary line below the title.' },
    width: { control: 'text', description: 'Panel width (e.g. `400px`). Ignored for `side="bottom"`.' },
    closeOnBackdrop: { control: 'boolean', description: 'Dismiss on backdrop click.' },
    closeOnEscape: { control: 'boolean', description: 'Dismiss on Escape.' },
    showCloseButton: { control: 'boolean', description: 'Render the header close (×) button.' },
    loading: {
      control: 'boolean',
      description:
        'Render header + body as Skeleton placeholders. Footer stays unchanged; secondaryAction and tabs are suppressed.',
    },
    onEdit: {
      control: false,
      description: 'Triggered from the primary action in read mode (switch to edit).',
    },
    onSave: {
      control: false,
      description: 'Triggered from the primary action in edit mode (commit changes).',
    },
    onCancel: {
      control: false,
      description: 'Triggered from the secondary action in edit mode. Falls back to `onClose`.',
    },
    saveDisabled: {
      control: 'boolean',
      description: 'Disable the save button (e.g. while form is invalid).',
    },
    saveLoading: {
      control: 'boolean',
      description: 'Show loading state on the save button.',
    },
    secondaryAction: {
      control: false,
      description: 'Optional left-aligned ancillary action rendered in the auto-footer alongside the mode-driven primary actions. Suppressed in edit mode. Ignored when a custom `footer` is supplied.',
    },
    viewDetailsAction: {
      control: false,
      description: 'Navigation-to-read-page action surfaced in the read-mode footer between `[Close]` and `[Edit]`. Omit when the table has no corresponding read page.',
    },
    tabs: {
      control: false,
      description: 'Optional tabs rendered below the header. When provided, `children` is ignored.',
    },
    activeTab: {
      control: 'text',
      description: 'Controlled active tab id (defaults to first tab).',
    },
    onTabChange: {
      control: false,
      description: 'Called when a tab is selected.',
    },
    footer: {
      control: false,
      description: 'Custom footer slots — `primary`, `secondary`, `destructive` (max 2 non-destructive). When provided, overrides mode-driven auto-footer.',
    },
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

/* ─── Story content helpers ──────────────────────────────────── */

const SampleContent = () => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--bds-gap-lg)', fontFamily: 'var(--bds-font-family-body)', fontSize: 'var(--bds-body-md)', color: 'var(--bds-text-primary)', lineHeight: 'var(--bds-font-line-height-normal)' }}>
    <p style={{ margin: 0 }}>This is the sheet panel content. Use it for detail views, settings panels, or contextual information.</p>
    <p style={{ margin: 0, color: 'var(--bds-text-secondary)' }}>The sheet slides in from the edge of the screen and overlays the main content with a backdrop.</p>
  </div>
);

const ReadOnlyFields = () => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--bds-gap-lg)' }}>
    <Field label="Company">Brik Designs</Field>
    <Field label="Owner">Nick Stanerson</Field>
    <Field label="Industry">Design & Engineering</Field>
    <Field label="Status">Active</Field>
  </div>
);

const EditFormFields = ({ onChange }: { onChange?: (k: string, v: string) => void }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--bds-gap-lg)' }}>
    <TextInput label="Company" defaultValue="Brik Designs" onChange={(e) => onChange?.('company', e.target.value)} />
    <TextInput label="Owner" defaultValue="Nick Stanerson" onChange={(e) => onChange?.('owner', e.target.value)} />
    <TextInput label="Industry" defaultValue="Design & Engineering" onChange={(e) => onChange?.('industry', e.target.value)} />
    <TextInput label="Status" defaultValue="Active" onChange={(e) => onChange?.('status', e.target.value)} />
  </div>
);

/* ═══════════════════════════════════════════════════════════════
   DEFAULT — args-driven sandbox
   ═══════════════════════════════════════════════════════════════ */

/**
 * Canonical sheet behind a trigger button. Edit `title` / `description`,
 * switch `side` / `variant` / `mode`, and toggle the `closeOn*` /
 * `showCloseButton` behaviors via Controls. The `mode` Control drives the
 * auto-footer — see the mode stories for realistic read/edit content.
 *
 * @summary Sliding edge panel — side / variant / mode are Controls
 */
export const Default: Story = {
  render: (args) => {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Button onClick={() => setOpen(true)}>Open sheet</Button>
        <Sheet {...args} isOpen={open} onClose={() => setOpen(false)}>
          <SampleContent />
        </Sheet>
      </>
    );
  },
  args: {
    isOpen: false,
    onClose: () => {},
    children: null,
    title: 'Details',
    description: 'Metadata for this company record',
    side: 'right',
    width: '400px',
  },
  // Modal variant a11y (#3069): named by its title, traps Tab, returns focus.
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(document.body);
    const trigger = canvas.getByRole('button', { name: 'Open sheet' });

    await userEvent.click(trigger);
    const dialog = await body.findByRole('dialog');
    await expect(dialog).toHaveAccessibleName('Details');

    await waitFor(() => expect(dialog).toContainElement(document.activeElement as HTMLElement));
    for (let i = 0; i < 5; i++) {
      await userEvent.tab();
      await expect(dialog).toContainElement(document.activeElement as HTMLElement);
    }
    for (let i = 0; i < 5; i++) {
      await userEvent.tab({ shift: true });
      await expect(dialog).toContainElement(document.activeElement as HTMLElement);
    }

    // Escape, the close button, and the backdrop each return focus to the opener.
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(trigger).toHaveFocus());

    await userEvent.click(trigger);
    await userEvent.click(within(await body.findByRole('dialog')).getByLabelText('Close'));
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(trigger).toHaveFocus());

    await userEvent.click(trigger);
    await body.findByRole('dialog');
    const backdrop = document.querySelector('.bds-sheet-backdrop') as HTMLElement;
    await userEvent.click(backdrop);
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

/**
 * A sheet with no `title` takes its accessible name from `aria-label`.
 *
 * @summary Titleless sheet — named by aria-label
 */
export const Titleless: Story = {
  render: () => {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Button onClick={() => setOpen(true)}>Open filters</Button>
        <Sheet isOpen={open} onClose={() => setOpen(false)} aria-label="Filters">
          <SampleContent />
        </Sheet>
      </>
    );
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Open filters' }));
    const dialog = await within(document.body).findByRole('dialog');
    await expect(dialog).toHaveAccessibleName('Filters');
    await expect(dialog).not.toHaveAttribute('aria-labelledby');
  },
};

/* ═══════════════════════════════════════════════════════════════
   VARIANTS — mode + variant semantic templates
   ═══════════════════════════════════════════════════════════════ */

/**
 * Read mode displays data with an auto-footer. When `onEdit` is supplied
 * the footer renders `[Close] [Edit]`.
 *
 * @summary Read mode — auto footer [Close] [Edit]
 */
export const ReadMode: Story = {
  render: () => {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Button onClick={() => setOpen(true)}>View company</Button>
        <Sheet
          isOpen={open}
          onClose={() => setOpen(false)}
          subtitle="Company"
          title="Brik Designs"
          description="Active · Updated 2 days ago"
          mode="read"
          onEdit={() => alert('Switch to edit mode')}
        >
          <ReadOnlyFields />
        </Sheet>
      </>
    );
  },
  // Opened in `play` so the body is actually captured. Without it the snapshot
  // is just the trigger button — which is how sheet-tier label sizing went
  // unphotographed until #1383: the `<Field>` rows the container tier applies
  // to had never appeared in a visual baseline at all.
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'View company' }));

    // Sheet renders in a portal — query from document.body. Scoped to the
    // field-label slot: "Company" is also the sheet's subtitle, and the tier
    // under test belongs to the Field, not the header.
    const label = await within(document.body).findByText('Owner', {
      selector: '.bds-field__label',
    });

    // No Field in `ReadOnlyFields` passes `tier`, so this asserts the tier
    // INHERITED from the sheet body rather than a prop — the #1383 regression
    // guard. Compared against the resolved tokens rather than a literal `14px`,
    // so retuning the type scale can't quietly make the assertion vacuous.
    const root = getComputedStyle(document.documentElement);
    const sheetTier = root.getPropertyValue('--bds-label-sm').trim();
    const pageTier = root.getPropertyValue('--bds-label-md').trim();
    await expect(sheetTier).not.toBe(pageTier);
    await expect(getComputedStyle(label).fontSize).toBe(sheetTier);
  },
};

/**
 * Edit mode is the active form state. The footer auto-renders
 * `[Cancel] [Save]`; pass `saveLoading` while the save promise is in
 * flight and `saveDisabled` when the form is invalid.
 *
 * @summary Edit mode — auto footer [Cancel] [Save]
 */
export const EditMode: Story = {
  render: () => {
    const [open, setOpen] = useState(false);
    const [saving, setSaving] = useState(false);
    const handleSave = () => {
      setSaving(true);
      setTimeout(() => {
        setSaving(false);
        setOpen(false);
      }, 900);
    };
    return (
      <>
        <Button onClick={() => setOpen(true)}>Edit company</Button>
        <Sheet
          isOpen={open}
          onClose={() => setOpen(false)}
          title="Edit company"
          description="Update record details"
          mode="edit"
          onSave={handleSave}
          saveLoading={saving}
        >
          <EditFormFields />
        </Sheet>
      </>
    );
  },
};

/**
 * `variant="floating"` — the panel sits on the page without a backdrop,
 * rounded and elevated. Use for inline drill-in from a table row or a
 * read-only popover. Shown here in read mode; omit `mode` for a
 * footer-less info popover.
 *
 * @summary Floating variant — no backdrop, elevated
 */
export const Floating: Story = {
  render: () => {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Button onClick={() => setOpen(true)}>View company</Button>
        <Sheet
          isOpen={open}
          onClose={() => setOpen(false)}
          variant="floating"
          subtitle="Company"
          title="Brik Designs"
          description="Active · Updated 2 days ago"
          mode="read"
          onEdit={() => alert('Switch to edit mode')}
        >
          <ReadOnlyFields />
        </Sheet>
      </>
    );
  },
  // Non-modal (#3069): focus moves in on open, Tab is NOT trapped, and Escape
  // returns focus to the opener.
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(document.body);
    const trigger = canvas.getByRole('button', { name: 'View company' });

    await userEvent.click(trigger);
    const dialog = await body.findByRole('dialog');
    await expect(dialog).toHaveAccessibleName('Brik Designs');
    await waitFor(() => expect(dialog).toContainElement(document.activeElement as HTMLElement));

    let escaped = false;
    for (let i = 0; i < 10 && !escaped; i++) {
      await userEvent.tab();
      escaped = !dialog.contains(document.activeElement);
    }
    await expect(escaped).toBe(true);
    await expect(dialog).toBeInTheDocument();

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

/* `density` is a Control on Default (which threads args through its trigger
   render), so a dedicated compact story was redundant (#1489). */

/**
 * `loading` swaps the header (title / subtitle / description) and body for
 * `Skeleton` placeholders — 3 `SheetSection`-shaped blocks, each a heading
 * line + 4 field rows. The footer renders unchanged (still closable);
 * `secondaryAction` and `tabs` are suppressed while loading.
 *
 * @summary Loading state — skeleton header + body
 */
export const Loading: Story = {
  render: () => {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Button onClick={() => setOpen(true)}>View company (loading)</Button>
        <Sheet
          isOpen={open}
          onClose={() => setOpen(false)}
          subtitle="Company"
          title="Brik Designs"
          description="Active · Updated 2 days ago"
          mode="read"
          onEdit={() => alert('Switch to edit mode')}
          loading
        >
          <ReadOnlyFields />
        </Sheet>
      </>
    );
  },
  // While loading the title is a Skeleton: no aria-labelledby may point at an
  // id that isn't in the DOM (#3069).
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'View company (loading)' }));
    const dialog = await within(document.body).findByRole('dialog');
    await expect(dialog).toHaveAttribute('aria-busy', 'true');
    await expect(dialog).not.toHaveAttribute('aria-labelledby');
  },
};

/* ═══════════════════════════════════════════════════════════════
   PATTERNS — hook-driven + footer-composition canon
   ═══════════════════════════════════════════════════════════════ */

/**
 * The canonical pattern: open in `read`, click Edit to switch to `edit`,
 * Save / Cancel returns to `read`. Irreducible — the mode is a
 * hook-driven state machine args can't express.
 *
 * @summary Read ↔ edit toggle (canonical)
 */
export const ReadEditToggle: Story = {
  render: () => {
    const [open, setOpen] = useState(false);
    const [mode, setMode] = useState<'read' | 'edit'>('read');
    const [saving, setSaving] = useState(false);

    const handleOpen = () => {
      setMode('read');
      setOpen(true);
    };
    const handleSave = () => {
      setSaving(true);
      setTimeout(() => {
        setSaving(false);
        setMode('read');
      }, 700);
    };

    return (
      <>
        <Button onClick={handleOpen}>Open company</Button>
        <Sheet
          isOpen={open}
          onClose={() => setOpen(false)}
          subtitle="Company"
          title="Brik Designs"
          description={mode === 'read' ? 'Active · Updated 2 days ago' : 'Editing record'}
          mode={mode}
          onEdit={() => setMode('edit')}
          onSave={handleSave}
          onCancel={() => setMode('read')}
          saveLoading={saving}
        >
          {mode === 'read' ? <ReadOnlyFields /> : <EditFormFields />}
        </Sheet>
      </>
    );
  },
};

/**
 * Sheet+page hybrid tables (services, offerings, service_lines,
 * industry_pages) surface three actions in the read-mode footer:
 * `[Close]` (secondary) · `[View details]` (secondary, navigates to the
 * full read page) · `[Edit]` (primary, navigates to the edit page).
 *
 * `editTarget="page"` is the semantic hint that `onEdit` navigates
 * to an edit page (vs. flipping the sheet to edit mode in place).
 *
 * @summary Read footer with [View details]
 */
export const WithViewDetails: Story = {
  render: () => {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Button onClick={() => setOpen(true)}>View service</Button>
        <Sheet
          isOpen={open}
          onClose={() => setOpen(false)}
          subtitle="Service"
          title="Brand Identity Bundle"
          description="Marketing · Active · Updated 2 days ago"
          mode="read"
          editTarget="page"
          viewDetailsAction={{
            label: 'View details',
            onClick: () => alert('Navigate to /settings/services/brand-identity-bundle'),
          }}
          onEdit={() => alert('Navigate to /settings/services/brand-identity-bundle/edit')}
        >
          <ReadOnlyFields />
        </Sheet>
      </>
    );
  },
};

/**
 * For ancillary actions next to the primary Edit / Save — e.g. *Refresh*,
 * *Re-generate* — pass `secondaryAction` instead of composing a custom
 * `footer`. Renders left-aligned; mode-driven primary actions stay on the
 * right. Suppressed in edit mode.
 *
 * @summary Read footer with secondary action
 */
export const WithSecondaryAction: Story = {
  render: () => {
    const [open, setOpen] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const handleRefresh = () => {
      setRefreshing(true);
      setTimeout(() => setRefreshing(false), 900);
    };
    return (
      <>
        <Button onClick={() => setOpen(true)}>View with secondary action</Button>
        <Sheet
          isOpen={open}
          onClose={() => setOpen(false)}
          title="Strategic Brief"
          description="Last refreshed 2 days ago"
          mode="read"
          onEdit={() => alert('Switch to edit mode')}
          secondaryAction={{
            label: refreshing ? 'Refreshing…' : 'Refresh Brief',
            onClick: handleRefresh,
            loading: refreshing,
          }}
        >
          <ReadOnlyFields />
        </Sheet>
      </>
    );
  },
};

/**
 * Tabs render below the header. Each tab supplies its own body content —
 * `children` is ignored when `tabs` is supplied. Irreducible — `tabs` is
 * an array of `{ id, label, content }` objects a Control can't express.
 *
 * @summary Tabbed sheet body
 */
export const WithTabs: Story = {
  render: () => {
    const [open, setOpen] = useState(false);
    const [activeTab, setActiveTab] = useState('details');
    return (
      <>
        <Button onClick={() => setOpen(true)}>View with tabs</Button>
        <Sheet
          isOpen={open}
          onClose={() => setOpen(false)}
          title="Brand Language"
          mode="read"
          onEdit={() => alert('Switch to edit mode')}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          tabs={[
            { id: 'details', label: 'Details', content: <ReadOnlyFields /> },
            {
              id: 'sources',
              label: 'Sources',
              content: (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--bds-gap-md)' }}>
                  <p style={{ margin: 0, color: 'var(--bds-text-secondary)' }}>
                    Provenance for this record — shows which upstream topics and enrichment runs wrote to these fields.
                  </p>
                  <ul style={{ margin: 0, paddingLeft: 'var(--bds-padding-lg)' }}>
                    <li>Brand Strategy · 2 days ago</li>
                    <li>Manual Edit · 5 days ago</li>
                  </ul>
                </div>
              ),
            },
          ]}
        />
      </>
    );
  },
};

/**
 * The `footer` slot fully overrides the mode-driven auto-footer — use it
 * for bespoke action sets (e.g. a destructive `Archive` alongside
 * `Cancel` / `Save`) that the `read` / `edit` footers don't cover.
 *
 * @summary Custom footer override
 */
export const CustomFooter: Story = {
  render: () => {
    const [open, setOpen] = useState(false);
    const close = () => setOpen(false);
    return (
      <>
        <Button onClick={() => setOpen(true)}>View details</Button>
        <Sheet
          isOpen={open}
          onClose={close}
          title="Company details"
          footer={{
            destructive: <Button variant="negative" onClick={close}>Archive</Button>,
            secondary: <Button variant="secondary" onClick={close}>Cancel</Button>,
            primary: <Button variant="primary" onClick={close}>Save</Button>,
          }}
        >
          <SampleContent />
        </Sheet>
      </>
    );
  },
};
