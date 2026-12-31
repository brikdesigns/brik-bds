import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Icon } from '@iconify/react';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  TableSkeletonRow,
  TableActionsCell,
  TableAvatarCell,
  TableTextCell,
  TableIconCell,
  TableImageCell,
  TableLogoCell,
  TableServiceTagCell,
  TableSubheader,
  TableSelectHead,
  TableSelectCell,
  TableBulkBar,
} from './Table';
import { Select } from '../Select';
import { Badge } from '../Badge';
import { Tag } from '../Tag';
import { Button } from '../Button';
import { Checkbox } from '../Checkbox';
import { TextInput } from '../TextInput';
import { TextLink } from '../TextLink';
import { Tooltip } from '../Tooltip';
import { ServiceTag, type ServiceLine } from '../ServiceTag';
import { Menu, type MenuItemData } from '../Menu';
import { AppShell } from '../AppShell';
import { Page, PageContent } from '../Page';
import { PageHeader } from '../PageHeader';
import { SubNavigation } from '../SubNavigation/SubNavigation';
import { Copy, Trash, Warning } from '../../icons';

/* ─── Sample data ─────────────────────────────────────────────── */

const users = [
  { name: 'Alice Chen', email: 'alice@example.com', role: 'Admin', status: 'positive' as const },
  { name: 'Bob Smith', email: 'bob@example.com', role: 'Editor', status: 'positive' as const },
  { name: 'Carol Davis', email: 'carol@example.com', role: 'Viewer', status: 'warning' as const },
  { name: 'Dan Lee', email: 'dan@example.com', role: 'Editor', status: 'info' as const },
  { name: 'Eve Johnson', email: 'eve@example.com', role: 'Admin', status: 'negative' as const },
];

const statusLabel = (s: string) =>
  s === 'positive' ? 'Active' : s === 'warning' ? 'Pending' : s === 'negative' ? 'Suspended' : 'Inactive';

/* ─── Meta ────────────────────────────────────────────────────── */

const meta: Meta<typeof Table> = {
  title: 'Containers/table',
  component: Table,
  tags: ['surface-shared'],
  parameters: { layout: 'padded' },
  argTypes: {
    striped: { control: 'boolean', description: 'Zebra-stripe alternate body rows.' },
    density: {
      control: 'select',
      options: ['compact', 'comfortable'],
      description: 'Row density — `compact` (default) or `comfortable` (72px cell height).',
    },
    headerBorder: {
      control: 'boolean',
      description: 'Show a bottom border under the header row. Off by default.',
    },
    headerBorderWeight: {
      control: 'select',
      options: ['md', 'sm'],
      description:
        'Weight of the header bottom border when `headerBorder` is on — `md` (default) or `sm` to match the data-row divider. No effect when `headerBorder` is off.',
    },
    roundedTop: {
      control: 'boolean',
      description: 'Round the top-left / top-right outer corners (draws a subtle outer border). On by default.',
    },
    roundedBottom: {
      control: 'boolean',
      description: 'Round the bottom-left / bottom-right outer corners (draws a subtle outer border). On by default.',
    },
    scrollable: {
      control: 'boolean',
      description:
        'Wrap the table in a horizontal scroll container so a wide table scrolls sideways instead of overflowing the page. Off by default.',
    },
    headerBackground: {
      control: 'select',
      options: ['secondary', 'primary'],
      description: 'Header row background fill — `secondary` (default) or `primary` to match the body.',
    },
  },
};

export default meta;
type Story = StoryObj<typeof Table>;

/* ═══════════════════════════════════════════════════════════════
   DEFAULT — args-driven sandbox
   ═══════════════════════════════════════════════════════════════ */

/**
 * Canonical table. Toggle `striped`, `density`, `headerBorder`,
 * `headerBorderWeight`, `roundedTop`, `roundedBottom`, and `headerBackground`
 * via Controls. Cells accept any content — see the Variants stories for the
 * composition catalog.
 *
 * @summary Themed data table — striped + density are Controls
 */
export const Default: Story = {
  args: {
    striped: false,
    density: 'compact',
    headerBorder: false,
    headerBorderWeight: 'md',
    roundedTop: true,
    roundedBottom: true,
    headerBackground: 'secondary',
  },
  render: (args) => (
    <Table {...args}>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Email</TableHead>
          <TableHead>Role</TableHead>
          <TableHead>Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {users.map((user) => (
          <TableRow key={user.email}>
            <TableCell>{user.name}</TableCell>
            <TableCell>{user.email}</TableCell>
            <TableCell>{user.role}</TableCell>
            <TableCell>
              <Badge tone={user.status} size="sm">{statusLabel(user.status)}</Badge>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  ),
};

/* ═══════════════════════════════════════════════════════════════
   VARIANTS — irreducible compositions (sub-component props)
   ═══════════════════════════════════════════════════════════════ */

/**
 * Sortable headers (`sortable` + `sortDirection` on `<TableHead>`) plus
 * checkbox row selection (`selected` on `<TableRow>` + a `<Checkbox>` cell).
 * Irreducible — the interactivity lives on the sub-components, not on
 * `Table` args, so Controls can't express it.
 *
 * @summary Sortable headers + checkbox row selection
 */
export const SortableWithSelection: Story = {
  render: () => (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead style={{ width: 40 }}><Checkbox name="select-all" label="" value="all" /></TableHead>
          <TableHead sortable sortDirection="asc">Name</TableHead>
          <TableHead sortable sortDirection="none">Email</TableHead>
          <TableHead>Role</TableHead>
          <TableHead>Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {users.map((u, i) => (
          <TableRow key={u.email} selected={i === 0}>
            <TableCell><Checkbox name="select" label="" value={u.email} defaultChecked={i === 0} /></TableCell>
            <TableCell>{u.name}</TableCell>
            <TableCell>{u.email}</TableCell>
            <TableCell>{u.role}</TableCell>
            <TableCell><Badge tone={u.status} size="sm">{statusLabel(u.status)}</Badge></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  ),
};

const backlog = [
  { id: 'BUG-101', title: 'Save button stays disabled', kind: 'bug' },
  { id: 'BUG-102', title: 'Dates render in UTC', kind: 'bug' },
  { id: 'UI-210', title: 'Align card gutters', kind: 'UI' },
  { id: 'SUG-301', title: 'Add keyboard shortcuts', kind: 'suggestion' },
];

function SelectableBacklog() {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const allSelected = selected.size === backlog.length;
  const toggle = (id: string, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  const countOf = (kind: string) => backlog.filter((r) => selected.has(r.id) && r.kind === kind).length;

  return (
    <>
      <TableBulkBar
        count={selected.size}
        counts={[
          { label: 'bugs', count: countOf('bug') },
          { label: 'UI', count: countOf('UI') },
          { label: 'suggestions', count: countOf('suggestion') },
        ]}
        onClear={() => setSelected(new Set())}
      >
        <span>Add {selected.size} selected to</span>
        <Select
          aria-label="Release"
          size="sm"
          fullWidth={false}
          options={[{ label: 'Release 1.4', value: '1.4' }, { label: 'Release 1.5', value: '1.5' }]}
        />
        <Button size="sm">Add</Button>
      </TableBulkBar>
      <Table aria-label="Backlog items">
        <TableHeader>
          <TableRow>
            <TableSelectHead
              checked={allSelected}
              indeterminate={selected.size > 0 && !allSelected}
              onCheckedChange={(on) => setSelected(on ? new Set(backlog.map((r) => r.id)) : new Set())}
            />
            <TableHead>Item</TableHead>
            <TableHead>Type</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {backlog.map((r) => (
            <TableRow key={r.id} selected={selected.has(r.id)}>
              <TableSelectCell
                label={`Select ${r.id} ${r.title}`}
                checked={selected.has(r.id)}
                onCheckedChange={(on) => toggle(r.id, on)}
              />
              <TableCell>{r.id} {r.title}</TableCell>
              <TableCell>{r.kind}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </>
  );
}

/**
 * Controlled row selection. The consumer owns the selected set and passes it
 * in: `TableSelectHead` carries the select-all / clear / mixed state,
 * `TableSelectCell` names its row, `TableRow selected` sets `aria-selected`, and
 * `TableBulkBar` appears while anything is selected with the count, the
 * consumer's action, optional per-kind counts and Clear. Irreducible — the
 * behaviour lives on sub-components, not `Table` args.
 *
 * @summary Row selection with a header checkbox and a bulk action bar
 */
export const RowSelectionBulkBar: Story = {
  render: () => <SelectableBacklog />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const rows = canvas.getAllByRole('row').slice(1);
    const header = canvas.getByRole('checkbox', { name: 'Select all rows' });

    // Selection on, nothing picked: rows say so, no bar.
    for (const row of rows) await expect(row).toHaveAttribute('aria-selected', 'false');
    await expect(canvas.queryByRole('region', { name: 'Bulk actions' })).toBeNull();

    // Space toggles a focused row checkbox; focus stays when the bar appears.
    const first = canvas.getByRole('checkbox', { name: 'Select BUG-101 Save button stays disabled' });
    first.focus();
    await userEvent.keyboard(' ');
    await expect(first).toBeChecked();
    await expect(first).toHaveFocus();
    await expect(rows[0]).toHaveAttribute('aria-selected', 'true');
    const bar = canvas.getByRole('region', { name: 'Bulk actions' });
    await expect(bar).toHaveTextContent('1 selected');
    await expect(header).toHaveProperty('indeterminate', true);

    // Header selects every row, then clears them all.
    await userEvent.click(header);
    for (const row of rows) await expect(row).toHaveAttribute('aria-selected', 'true');
    await expect(bar).toHaveTextContent('4 selected');
    await expect(bar).toHaveTextContent('2 bugs');
    await expect(bar).toHaveTextContent('1 UI');
    await expect(bar).toHaveTextContent('1 suggestions');
    await expect(header).toBeChecked();
    await userEvent.click(header);
    await expect(canvas.queryByRole('region', { name: 'Bulk actions' })).toBeNull();

    // Clear empties the selection.
    await userEvent.click(first);
    await userEvent.click(within(canvas.getByRole('region', { name: 'Bulk actions' })).getByRole('button', { name: 'Clear' }));
    await expect(first).not.toBeChecked();
    await expect(canvas.queryByRole('region', { name: 'Bulk actions' })).toBeNull();
  },
};

/**
 * A `<TableCell>` accepts any content. This realistic table exercises the
 * cell-composition catalog in one place: `<TableIconCell>` for the icon-left
 * name, `<TableTextCell>` for the two-line owner, then a `<Tag>`, a status
 * `<Badge>`, an inline `<TextInput>`, a `<Tooltip>` header indicator, and a
 * `<TextLink>` inside plain cells. Irreducible because the cell variety is
 * composition, not a prop.
 *
 * @summary Cell-content catalog — icons, tags, badges, inputs, links
 */
export const CellTypes: Story = {
  render: () => {
    const rows = [
      { service: 'Brand Identity', icon: 'ph:palette', owner: 'Alice Chen', email: 'alice@example.com', category: 'Design', status: 'positive' as const },
      { service: 'API Migration', icon: 'ph:code', owner: 'Bob Smith', email: 'bob@example.com', category: 'Development', status: 'positive' as const },
      { service: 'Q1 Campaign', icon: 'ph:megaphone', owner: 'Carol Davis', email: 'carol@example.com', category: 'Marketing', status: 'warning' as const },
    ];
    return (
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Service</TableHead>
            <TableHead>Owner</TableHead>
            <TableHead>Category</TableHead>
            <TableHead>
              <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--bds-gap-xs)' }}>
                Status
                <Tooltip content="Lifecycle state — synced nightly" placement="top">
                  <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 20, height: 20, fontSize: 'var(--bds-label-md)', color: 'var(--bds-text-muted)', cursor: 'help' }}>
                    <Icon icon="ph:info" />
                  </span>
                </Tooltip>
              </span>
            </TableHead>
            <TableHead>Rename</TableHead>
            <TableHead>Link</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.service}>
              <TableIconCell icon={<Icon icon={row.icon} />}>{row.service}</TableIconCell>
              <TableTextCell primary={row.owner} secondary={row.email} />
              <TableCell><Tag size="sm">{row.category}</Tag></TableCell>
              <TableCell><Badge tone={row.status} size="sm">{statusLabel(row.status)}</Badge></TableCell>
              <TableCell><TextInput size="sm" aria-label={`${row.service} note`} placeholder={row.service} /></TableCell>
              <TableCell>
                <TextLink href="#" size="sm" iconAfter={<Icon icon="ph:arrow-square-out" />}>Open</TextLink>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    );
  },
};

/**
 * `<TableSkeletonRow>` fills a loading `<TableBody>` — pass `columns` to
 * match the header, and `cellWidths` to hint per-cell placeholder width
 * (cycles if shorter than `columns`). Composes `TableRow` + `TableCell`,
 * so it automatically inherits the parent `Table`'s `size` row height.
 * Irreducible — the value is the exported subcomponent itself, not a
 * `Table` arg.
 *
 * @summary Skeleton rows filling a loading Table body
 */
export const Loading: Story = {
  render: () => (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Email</TableHead>
          <TableHead>Role</TableHead>
          <TableHead>Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {Array.from({ length: 5 }).map((_, i) => (
          <TableSkeletonRow
            key={i}
            columns={4}
            cellWidths={['lg', 'md', 'sm', 'sm']}
          />
        ))}
      </TableBody>
    </Table>
  ),
};

/* ═══════════════════════════════════════════════════════════════
   PATTERNS — actions cell + cell-level interactivity canon
   ═══════════════════════════════════════════════════════════════ */

// Tertiary row actions surfaced behind the `[⋯]` overflow trigger — kept
// out of the primary `[View][Edit]` cluster per the actions-cell canon.
const overflowActions = (closeMenu: () => void): MenuItemData[] => [
  { id: 'duplicate', label: 'Duplicate', icon: <Icon icon={Copy} />, onClick: closeMenu },
  { id: 'deactivate', label: 'Deactivate', icon: <Icon icon={Warning} />, onClick: closeMenu },
  { id: 'delete', label: 'Delete', icon: <Icon icon={Trash} />, onClick: closeMenu },
];

/**
 * Right-aligned `[View][Edit][⋯]` cluster using `<TableActionsCell>`.
 * Owns alignment, shrink-to-content width, and the `--bds-gap-sm` rhythm —
 * consumers stop hand-rolling `style={{ textAlign: 'right' }}` on
 * `<TableCell>`. The `[⋯]` is a `Button` (`ph:dots-three`, `variant="secondary"`)
 * opening a `Menu` of tertiary actions — not its own cell, per
 * [ADR-027](https://github.com/brikdesigns/brik-bds/blob/main/docs/adrs/ADR-027-table-cell-layer-ownership.md),
 * so each row owns its own open state (`openRow`) with one `Menu` instance
 * per row. Irreducible — the trigger/panel wiring only shows against a real
 * `Menu`.
 *
 * @summary With actions cell
 */
export const WithActionsCell: Story = {
  render: () => {
    function ActionsCellDemo() {
      const [openRow, setOpenRow] = useState<string | null>(null);

      return (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Status</TableHead>
              <TableHead style={{ textAlign: 'right' }}>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((user) => (
              <TableRow key={user.email}>
                <TableCell>{user.name}</TableCell>
                <TableCell>{user.email}</TableCell>
                <TableCell><Badge tone={user.status} size="sm">{statusLabel(user.status)}</Badge></TableCell>
                <TableActionsCell>
                  <Button variant="secondary" size="md" iconPurpose="view" label="View" />
                  <Button variant="secondary" size="md" iconPurpose="edit" label="Edit" />
                  <div style={{ position: 'relative', display: 'inline-block' }}>
                    <Button
                      variant="secondary"
                      size="md"
                      iconPurpose="more"
                      label="More actions"
                      aria-haspopup="menu"
                      aria-expanded={openRow === user.email}
                      onClick={() => setOpenRow(openRow === user.email ? null : user.email)}
                    />
                    <Menu
                      isOpen={openRow === user.email}
                      onClose={() => setOpenRow(null)}
                      items={overflowActions(() => setOpenRow(null))}
                      style={{ top: '100%', right: 0, marginTop: 'var(--bds-gap-md)', minWidth: 160 }}
                    />
                  </div>
                </TableActionsCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      );
    }
    return <ActionsCellDemo />;
  },
};

/**
 * When a row's actions fold into `[⋯]`. Up to 3 actions show inline,
 * **destructive included** — `[View][Delete]` and `[View][Edit][Delete]` have
 * no `[⋯]`. Only a 4th action folds, with the destructive action last in the
 * Menu. The cluster is one row at every count; it never stacks. Icon buttons
 * (`iconPurpose` + `label`) are the default for view / edit / delete; use a
 * text button only for an action with no icon purpose.
 *
 * @summary Actions cell overflow threshold
 */
export const ActionsCellOverflowThreshold: Story = {
  render: () => (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Case</TableHead>
          <TableHead style={{ textAlign: 'right' }}>Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow data-testid="row-two">
          <TableCell>View + Delete (2)</TableCell>
          <TableActionsCell>
            <Button variant="secondary" iconPurpose="view" label="View" />
            <Button variant="negative" iconPurpose="delete" label="Delete" />
          </TableActionsCell>
        </TableRow>
        <TableRow data-testid="row-three">
          <TableCell>View + Edit + Delete (3)</TableCell>
          <TableActionsCell>
            <Button variant="secondary" iconPurpose="view" label="View" />
            <Button variant="secondary" iconPurpose="edit" label="Edit" />
            <Button variant="negative" iconPurpose="delete" label="Delete" />
          </TableActionsCell>
        </TableRow>
        <TableRow data-testid="row-four">
          <TableCell>View + Edit + Sync + Delete (4)</TableCell>
          <TableActionsCell>
            <Button variant="secondary" iconPurpose="view" label="View" />
            <Button variant="secondary" iconPurpose="edit" label="Edit" />
            <Button variant="secondary" iconPurpose="sync" label="Sync" />
            <Button variant="negative" iconPurpose="delete" label="Delete" />
          </TableActionsCell>
        </TableRow>
      </TableBody>
    </Table>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const row = (id: string) => within(canvas.getByTestId(id));
    // 2 and 3 actions: all inline, no "⋯".
    await expect(row('row-two').queryByRole('button', { name: 'More actions' })).toBeNull();
    await expect(row('row-two').getByRole('button', { name: 'Delete' })).toBeVisible();
    await expect(row('row-three').queryByRole('button', { name: 'More actions' })).toBeNull();
    await expect(row('row-three').getByRole('button', { name: 'Delete' })).toBeVisible();
    // 4 actions: three inline plus "⋯", Delete folded into the Menu.
    await expect(row('row-four').getByRole('button', { name: 'More actions' })).toBeVisible();
    await expect(row('row-four').queryByRole('button', { name: 'Delete' })).toBeNull();
    // One row, never stacked: the cluster is a single line high.
    const group = canvas.getByTestId('row-four').querySelector('.bds-table-actions-cell__group') as HTMLElement;
    const buttons = Array.from(group.querySelectorAll('button')) as HTMLElement[];
    await expect(new Set(buttons.map((b) => Math.round(b.getBoundingClientRect().top))).size).toBe(1);
  },
};

/**
 * The canonical read/edit canon table layout. **No row-level click.**
 * Three cell classes carry interactivity:
 * - **Name cell** — `<TextLink>` opening the read sheet for that row.
 * - **Foreign-key cell** — `<TextLink>` opening the read sheet of the
 *   referenced entity (Service Line, Company, etc.).
 * - **Actions cell** — `<TableActionsCell>` hosting `[View][Edit]` icon
 *   buttons (optional `[⋯]` overflow for tertiary actions).
 *
 * Read-only display cells (Status / Public / Featured) stay plain
 * `<Badge>` or text — not interactive.
 *
 * @summary Cell-level interactivity
 */
export const CellLevelInteractivity: Story = {
  render: () => {
    const services = [
      { name: 'Brand Identity Bundle', serviceLine: 'Brand', category: 'Brand', status: 'positive' as const },
      { name: 'Website Design', serviceLine: 'Marketing', category: 'Marketing', status: 'positive' as const },
      { name: 'SEO Audit', serviceLine: 'Marketing', category: 'Marketing', status: 'warning' as const },
    ];
    return (
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Service line</TableHead>
            <TableHead>Status</TableHead>
            <TableHead style={{ textAlign: 'right' }}>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {services.map((service) => (
            <TableRow key={service.name}>
              <TableCell>
                <TextLink href="#" size="sm" onClick={(e) => e.preventDefault()}>
                  {service.name}
                </TextLink>
              </TableCell>
              <TableCell>
                <TextLink href="#" size="sm" onClick={(e) => e.preventDefault()}>
                  {service.serviceLine}
                </TextLink>
              </TableCell>
              <TableCell><Badge tone={service.status} size="sm">{statusLabel(service.status)}</Badge></TableCell>
              <TableActionsCell>
                <Button variant="primary" size="sm" iconPurpose="view" label="View" />
                <Button variant="primary" size="sm" iconPurpose="edit" label="Edit" />
              </TableActionsCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    );
  },
};

/**
 * `<TableSubheader>` is a thin full-width section-divider row for grouping
 * body rows by phase or category. Drop it inside `<TableBody>` between row
 * groups; `colSpan` defaults to 100 so it spans any table. Irreducible —
 * the value is the exported subcomponent, not a `Table` arg.
 *
 * @summary Section-divider rows grouping the body
 */
export const WithSubheaders: Story = {
  render: () => (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Email</TableHead>
          <TableHead>Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableSubheader label="Admins" />
        {users
          .filter((u) => u.role === 'Admin')
          .map((user) => (
            <TableRow key={user.email}>
              <TableCell>{user.name}</TableCell>
              <TableCell>{user.email}</TableCell>
              <TableCell><Badge tone={user.status} size="sm">{statusLabel(user.status)}</Badge></TableCell>
            </TableRow>
          ))}
        <TableSubheader label="Editors & viewers" />
        {users
          .filter((u) => u.role !== 'Admin')
          .map((user) => (
            <TableRow key={user.email}>
              <TableCell>{user.name}</TableCell>
              <TableCell>{user.email}</TableCell>
              <TableCell><Badge tone={user.status} size="sm">{statusLabel(user.status)}</Badge></TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  ),
};

/* ═══════════════════════════════════════════════════════════════
   MEDIA CELLS — avatar / image / logo / service-tag typed cells (#1096)
   ═══════════════════════════════════════════════════════════════ */

/** Map a Badge tone onto an Avatar presence dot (story-only). */
const presence = (s: string): 'online' | 'away' | 'busy' | 'offline' =>
  s === 'positive' ? 'online' : s === 'warning' ? 'away' : s === 'negative' ? 'busy' : 'offline';

/**
 * `<TableAvatarCell>` pairs an `Avatar` with a name and an optional secondary
 * line (email / role). Initials render when no `src` is set; pass `primary` as
 * a `<TextLink>` when the name should navigate. Irreducible — the cell is
 * composition, not a `Table` arg.
 *
 * @summary Avatar identity cells (name + email)
 */
export const WithAvatarCell: Story = {
  render: () => (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>User</TableHead>
          <TableHead>Role</TableHead>
          <TableHead>Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {users.map((u, i) => (
          <TableRow key={u.email}>
            <TableAvatarCell
              name={u.name}
              secondary={u.email}
              status={presence(u.status)}
              primary={
                i === 0 ? (
                  <TextLink href="#" size="sm" onClick={(e) => e.preventDefault()}>
                    {u.name}
                  </TextLink>
                ) : undefined
              }
            />
            <TableCell>{u.role}</TableCell>
            <TableCell>
              <Badge tone={u.status} size="sm">{statusLabel(u.status)}</Badge>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  ),
};

/**
 * `<TableImageCell>` renders a fixed square (1:1) thumbnail for a logo or
 * product image, shrink-to-content width. `fit="contain"` keeps a logo
 * uncropped; `fit="cover"` fills the square for product photos. Upload / edit
 * wiring is consumer-side.
 *
 * @summary Square logo / product thumbnail cells
 */
export const WithImageCell: Story = {
  render: () => {
    const orgs = [
      { name: 'Brik Designs', plan: 'Enterprise', status: 'positive' as const },
      { name: 'Vantage Partners', plan: 'Growth', status: 'positive' as const },
      { name: 'Renew PMS', plan: 'Starter', status: 'warning' as const },
    ];
    return (
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Logo</TableHead>
            <TableHead>Organization</TableHead>
            <TableHead>Plan</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {orgs.map((o) => (
            <TableRow key={o.name}>
              <TableImageCell src="/brik-logo.svg" alt={`${o.name} logo`} fit="contain" />
              <TableCell>{o.name}</TableCell>
              <TableCell>{o.plan}</TableCell>
              <TableCell>
                <Badge tone={o.status} size="sm">{statusLabel(o.status)}</Badge>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    );
  },
};

/**
 * `<TableLogoCell>` is the name-referenced counterpart to `<TableImageCell>` —
 * it renders a bundled brand `Logo` (referenced by `set` + `name`) in the same
 * square 1:1 footprint. Use it for payment methods, integrations, or client
 * marks bundled into BDS; use `<TableImageCell src>` for per-tenant uploaded
 * logos. Irreducible composition.
 *
 * @summary Bundled brand-logo cells (payment methods)
 */
export const WithLogoCell: Story = {
  render: () => {
    const methods = [
      { logo: { set: 'credit-card', name: 'visa' } as const, label: 'Visa ending 4242', status: 'positive' as const },
      { logo: { set: 'credit-card', name: 'mastercard' } as const, label: 'Mastercard ending 5555', status: 'positive' as const },
      { logo: { set: 'credit-card', name: 'amex' } as const, label: 'Amex ending 0005', status: 'warning' as const },
    ];
    return (
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Card</TableHead>
            <TableHead>Account</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {methods.map((m) => (
            <TableRow key={m.label}>
              <TableLogoCell logo={m.logo} decorative />
              <TableCell>{m.label}</TableCell>
              <TableCell>
                <Badge tone={m.status} size="sm">{statusLabel(m.status)}</Badge>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    );
  },
};

/**
 * `<TableServiceTagCell>` hosts one or more `ServiceTag`s on a row, wrapping
 * with a consistent gap. Supply `variant="icon"` for icon-only classification
 * or `variant="icon-text"` for a labeled tag. Irreducible composition.
 *
 * @summary Service-tag cells (icon-only + labeled)
 */
export const WithServiceTagCell: Story = {
  render: () => {
    // serviceNames proven against ServiceTag's own stories so glyphs resolve.
    const labeled: Record<ServiceLine, string> = {
      brand: 'Brand Identity Bundle',
      marketing: 'Custom Standard Web Development and Design',
      information: 'Information Design',
      product: 'Product Design Systems',
      'back-office': 'Digital File Organization',
      service: 'Digital File Organization',
    };
    const rows: { name: string; lines: ServiceLine[] }[] = [
      { name: 'Brand Identity Bundle', lines: ['brand', 'marketing'] },
      { name: 'Website Design', lines: ['marketing'] },
      { name: 'Ops Automation', lines: ['back-office', 'product', 'information'] },
    ];
    return (
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Service</TableHead>
            <TableHead>Lines (icon-only)</TableHead>
            <TableHead>Primary line (labeled)</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.name}>
              <TableCell>{row.name}</TableCell>
              <TableServiceTagCell>
                {row.lines.map((line) => (
                  <ServiceTag key={line} category={line} variant="icon" />
                ))}
              </TableServiceTagCell>
              <TableServiceTagCell>
                <ServiceTag
                  category={row.lines[0]}
                  variant="icon-text"
                  serviceName={labeled[row.lines[0]]}
                />
              </TableServiceTagCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    );
  },
};

/* ═══════════════════════════════════════════════════════════════
   SCROLLABLE — a wide table scrolls inside its own wrapper, not the page
   ═══════════════════════════════════════════════════════════════ */

const wideColumns = [
  'Client name',
  'Primary contact',
  'Engagement lead',
  'Quarterly revenue forecast',
  'Contract renewal date',
  'Billing frequency',
  'Service line',
  'Onboarding status',
  'Last activity',
  'Region',
];

const WideTable = ({ rows }: { rows: number }) => (
  <Table scrollable aria-label="Clients">
    <TableHeader>
      <TableRow>
        {wideColumns.map((column) => (
          <TableHead key={column}>{column}</TableHead>
        ))}
      </TableRow>
    </TableHeader>
    <TableBody>
      {Array.from({ length: rows }, (_, row) => (
        <TableRow key={row}>
          {wideColumns.map((column) => (
            <TableCell key={column}>{`${column} ${row + 1}`}</TableCell>
          ))}
        </TableRow>
      ))}
    </TableBody>
  </Table>
);

/**
 * `scrollable` wraps the table in its own horizontal scroll container, so a table
 * wider than its column scrolls sideways there instead of stretching the page.
 * While it overflows, the wrapper is keyboard-focusable so the scroll is
 * reachable without a mouse; the table's `aria-label` names the wrapper region.
 *
 * @summary Wide table scrolls sideways inside its own wrapper
 */
export const Scrollable: Story = {
  render: () => (
    <div style={{ maxWidth: 'var(--bds-content-width-text-xs)' }}>
      <WideTable rows={4} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const wrapper = canvasElement.querySelector('.bds-table-scroll') as HTMLElement;
    await expect(getComputedStyle(wrapper).overflowX).toBe('auto');
    await expect(wrapper.scrollWidth).toBeGreaterThan(wrapper.clientWidth);
    await waitFor(() => expect(wrapper).toHaveAttribute('tabindex', '0'));
    // The label names the region once, not the region and the table both.
    await expect(wrapper).toHaveAttribute('role', 'region');
    await expect(wrapper).toHaveAttribute('aria-label', 'Clients');
    await expect(wrapper.querySelector('table')).not.toHaveAttribute('aria-label');
    wrapper.scrollLeft = wrapper.scrollWidth;
    await expect(wrapper.scrollLeft).toBeGreaterThan(0);
    // The overflow stays in the wrapper: the page itself does not scroll sideways.
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth);
  },
};

/**
 * `stickyStart` on the header and each cell of the first column pins it to the
 * wrapper's start edge while the other columns scroll under it — the mirror of
 * `stickyEnd`. The divider appears once the table has scrolled off its start,
 * and the pinned fill follows the row state (`striped` here). Needs `scrollable`.
 *
 * @summary Pinned start column stays visible during sideways scroll
 */
export const StickyStartColumn: Story = {
  render: () => (
    <div style={{ maxWidth: 'var(--bds-content-width-text-xs)' }}>
      <Table scrollable striped aria-label="Clients">
        <TableHeader>
          <TableRow>
            {wideColumns.map((column, index) => (
              <TableHead key={column} stickyStart={index === 0}>{column}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {Array.from({ length: 4 }, (_, row) => (
            <TableRow key={row}>
              {wideColumns.map((column, index) => (
                <TableCell key={column} stickyStart={index === 0}>{`${column} ${row + 1}`}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const wrapper = canvasElement.querySelector('.bds-table-scroll') as HTMLElement;
    const cell = canvasElement.querySelector('.bds-table-cell[data-sticky="start"]') as HTMLElement;
    await expect(getComputedStyle(cell).position).toBe('sticky');
    await expect(wrapper.scrollWidth).toBeGreaterThan(wrapper.clientWidth);
    // Unscrolled: pinned cell sits on the wrapper's start edge, no divider yet.
    const start = wrapper.getBoundingClientRect().left;
    await expect(wrapper).not.toHaveAttribute('data-start-clipped');
    // Scrolled far off the start: a sibling cell has left the wrapper, the
    // pinned one has not moved. This is the measurement that proves the pin
    // resolves against the scroll wrapper (#2276), not just that CSS applies.
    const sibling = canvasElement.querySelector('.bds-table-cell:not([data-sticky="start"])') as HTMLElement;
    const siblingBefore = sibling.getBoundingClientRect().left;
    wrapper.scrollLeft = 200;
    await waitFor(() => expect(wrapper).toHaveAttribute('data-start-clipped', 'true'));
    await expect(Math.round(cell.getBoundingClientRect().left)).toBe(Math.round(start));
    await expect(sibling.getBoundingClientRect().left).toBeLessThan(siblingBefore - 100);
    // Striped even row: the pinned cell paints the row fill, not the canvas.
    const evenCell = canvasElement.querySelectorAll('.bds-table-body .bds-table-row')[1].querySelector('.bds-table-cell[data-sticky="start"]') as HTMLElement;
    const secondary = document.createElement('div');
    secondary.style.backgroundColor = 'var(--bds-background-secondary)';
    canvasElement.appendChild(secondary);
    await expect(getComputedStyle(evenCell).backgroundColor).toBe(getComputedStyle(secondary).backgroundColor);
    secondary.remove();
    wrapper.scrollLeft = 0;
    await waitFor(() => expect(wrapper).not.toHaveAttribute('data-start-clipped'));
  },
};

/**
 * `stickyEnd` on the header and each cell of the last column pins it to the
 * wrapper's end edge while the other columns scroll under it. The divider
 * appears only while columns remain to scroll, and the pinned fill follows the
 * row state (`striped` here). Needs `scrollable`.
 *
 * @summary Pinned end column stays visible during sideways scroll
 */
export const StickyEndColumn: Story = {
  render: () => (
    <div style={{ maxWidth: 'var(--bds-content-width-text-xs)' }}>
      <Table scrollable striped aria-label="Clients">
        <TableHeader>
          <TableRow>
            {wideColumns.map((column) => (
              <TableHead key={column}>{column}</TableHead>
            ))}
            <TableHead stickyEnd>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {Array.from({ length: 4 }, (_, row) => (
            <TableRow key={row}>
              {wideColumns.map((column) => (
                <TableCell key={column}>{`${column} ${row + 1}`}</TableCell>
              ))}
              <TableActionsCell stickyEnd>
                <Button variant="secondary" iconPurpose="view" label="View" />
              </TableActionsCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const wrapper = canvasElement.querySelector('.bds-table-scroll') as HTMLElement;
    const cell = canvasElement.querySelector('.bds-table-actions-cell--sticky') as HTMLElement;
    await waitFor(() => expect(wrapper.scrollWidth).toBeGreaterThan(wrapper.clientWidth));
    await expect(getComputedStyle(cell).position).toBe('sticky');
    // An unstriped row is transparent over the page canvas, so its pinned cell
    // must paint the canvas colour in every theme (dark splits it from
    // `--bds-background-primary`).
    const canvas = document.createElement('div');
    canvas.style.backgroundColor = 'var(--bds-page-primary)';
    canvasElement.appendChild(canvas);
    await expect(getComputedStyle(cell).backgroundColor).toBe(getComputedStyle(canvas).backgroundColor);
    canvas.remove();
    // Scrolled to the start, the pinned cell sits inside the wrapper's end edge
    // and the divider shows; fully scrolled, the divider goes.
    await waitFor(() => expect(wrapper).toHaveAttribute('data-end-clipped', 'true'));
    const wrapperRight = wrapper.getBoundingClientRect().right;
    await expect(Math.round(cell.getBoundingClientRect().right)).toBeLessThanOrEqual(Math.round(wrapperRight));
    wrapper.scrollLeft = wrapper.scrollWidth;
    await waitFor(() => expect(wrapper).not.toHaveAttribute('data-end-clipped'));
  },
};

/**
 * A scrollable table inside the app shell: scrolling the table sideways and the
 * window downwards leaves the sticky `PageHeader` and `SubNavigation` — both
 * OUTSIDE the table — pinned.
 *
 * @summary Page sticky elements stay pinned beside a scrolling table
 */
export const InteractionTestScrollableKeepsPageSticky: Story = {
  tags: ['!manifest', 'interaction-test'],
  render: () => (
    <AppShell
      rail={
        <SubNavigation
          items={[
            { label: 'Clients', href: '#clients', active: true },
            { label: 'People', href: '#people' },
          ]}
        />
      }
      main={
        <Page>
          <PageHeader title="Clients" sticky />
          <PageContent>
            <WideTable rows={40} />
          </PageContent>
        </Page>
      }
    />
  ),
  play: async ({ canvasElement }) => {
    const wrapper = canvasElement.querySelector('.bds-table-scroll') as HTMLElement;
    const header = canvasElement.querySelector('.bds-page-header') as HTMLElement;
    const subnav = canvasElement.querySelector('.bds-subnav') as HTMLElement;
    const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

    // The table scrolls sideways inside its wrapper...
    await expect(wrapper.scrollWidth).toBeGreaterThan(wrapper.clientWidth);
    wrapper.scrollLeft = wrapper.scrollWidth;
    await expect(wrapper.scrollLeft).toBeGreaterThan(0);

    // ...and the window scrolls down past the header's natural position.
    window.scrollTo(0, 600);
    await frame();
    await expect(window.scrollY).toBeGreaterThan(0);
    await expect(header.getBoundingClientRect().top).toBe(0);
    await expect(subnav.getBoundingClientRect().top).toBe(0);
    window.scrollTo(0, 0);
  },
};

/**
 * Five actions in one row: the first 3 stay inline and the rest, plus the
 * destructive Delete, fold into the trailing "⋯" Menu
 * (`BUTTON_GROUP_LEVELS['table-row']`). The row never shows a 4th inline button.
 *
 * @summary Row actions fold into ⋯ at 5 actions
 */
export const ActionsOverflow: Story = {
  render: () => (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead style={{ textAlign: 'right' }}>Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          <TableCell>{users[0].name}</TableCell>
          <TableActionsCell>
            <Button variant="secondary" iconPurpose="view" label="View" />
            <Button variant="secondary" iconPurpose="edit" label="Edit" />
            <Button variant="secondary" iconPurpose="copy" label="Duplicate" />
            <Button variant="secondary" iconPurpose="download" label="Export" />
            <Button variant="negative" iconPurpose="delete" label="Delete" />
          </TableActionsCell>
        </TableRow>
      </TableBody>
    </Table>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'View' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Duplicate' })).toBeVisible();
    await expect(canvas.queryByRole('button', { name: 'Export' })).not.toBeInTheDocument();
    await expect(canvas.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole('button', { name: 'More actions' }));
    const menu = within(await within(canvasElement.ownerDocument.body).findByRole('menu'));
    // Presence, not visibility: the visual gate pauses the menu's enter animation at opacity 0.
    await expect(menu.getByRole('menuitem', { name: 'Export' })).toBeInTheDocument();
    await expect(menu.getByRole('menuitem', { name: 'Delete' })).toBeInTheDocument();
  },
};
