'use client';

import {
  type HTMLAttributes,
  type TdHTMLAttributes,
  type ThHTMLAttributes,
  type ReactElement,
  type ReactNode,
  Children,
  cloneElement,
  isValidElement,
  useEffect,
  useRef,
  useState,
} from 'react';
import { bdsClass, resolveRetiredProp, resolveRetiredValue } from '../../utils';
import { Avatar, type AvatarStatus } from '../Avatar';
import { Button } from '../Button';
import { ButtonGroup, BUTTON_GROUP_LEVELS, flattenChildren, isDestructive } from '../ButtonGroup/ButtonGroup';
import { Checkbox } from '../Checkbox';
import type { ButtonSize } from '../Button';
import { Image } from '../Image';
import { Logo, type LogoProps } from '../Logo';
import { Skeleton } from '../Skeleton';
import './Table.css';

// ─── Table (wrapper) ───────────────────────────────────────────

export type TableDensity = 'comfortable' | 'compact';

/** Retired `size` spellings → `density` (ADR-033 § 2: density is spacing compression, not size). */
const RETIRED_SIZES: Record<string, TableDensity> = { default: 'compact' };
const RETIRED_REPLACEMENTS: Record<string, string> = { default: 'density="compact"' };

export type TableHeaderBackground = 'primary' | 'secondary';

export type TableHeaderBorderWeight = 'sm' | 'md';

export interface TableProps extends HTMLAttributes<HTMLTableElement> {
  /** Apply alternating row backgrounds for readability on dense tables. Default `false`. */
  striped?: boolean;
  /** Row density. `compact` (default) is the standard scale; `comfortable` adds extra cell padding. */
  density?: TableDensity;
  /**
   * @deprecated Use `density` instead (ADR-033 § 2). `default` → `compact`;
   * `comfortable` is unchanged. Honoured for one minor version; `density` wins when both are passed.
   */
  size?: TableDensity;
  /** Remove left padding on first cell, right padding on last cell */
  flush?: boolean;
  /** Show a bottom border under the header row. Default `false`. */
  headerBorder?: boolean;
  /** Weight of the header bottom border when `headerBorder` is on — `md` (default) or `sm` to match the data-row divider weight. No effect when `headerBorder` is off. */
  headerBorderWeight?: TableHeaderBorderWeight;
  /** Round the top-left / top-right outer corners (and draw a subtle outer border). Default `true`. */
  roundedTop?: boolean;
  /** Round the bottom-left / bottom-right outer corners (and draw a subtle outer border). Default `true`. */
  roundedBottom?: boolean;
  /** Header row background fill. Default `secondary`. */
  headerBackground?: TableHeaderBackground;
  /**
   * Wrap the table in a horizontal scroll container so a table wider than its
   * column scrolls sideways there, not across the page. The wrapper keeps the
   * columns at their natural width, is keyboard-focusable while the table
   * overflows, and takes the table's `aria-label` as its region name. Default `false`.
   */
  scrollable?: boolean;
  /** Table content — typically `TableHead` and `TableBody` from this same module. */
  children: ReactNode;
}

/**
 * Table — themed data table with striped and density variants.
 *
 * Layout config is propagated via `data-*` attributes on the table element
 * (`data-density`, `data-striped`, `data-flush`, `data-header-border`,
 * `data-header-border-weight`, `data-rounded-top`, `data-rounded-bottom`,
 * `data-header-bg`). CSS reads those selectors, eliminating the need for
 * React context. `scrollable` wraps the `<table>` in a `.bds-table-scroll` div.
 *
 * @summary Themed data table with striped + density variants
 */
export function Table({
  striped = false,
  density,
  size,
  flush = false,
  headerBorder = false,
  headerBorderWeight = 'md',
  roundedTop = true,
  roundedBottom = true,
  headerBackground = 'secondary',
  scrollable = false,
  children,
  className,
  style,
  ...props
}: TableProps) {
  const resolvedDensity =
    resolveRetiredValue(
      'Table',
      'size',
      resolveRetiredProp('Table', 'size', 'density', size, density),
      RETIRED_SIZES,
      RETIRED_REPLACEMENTS,
    ) ?? 'compact';
  const table = (
    <table
      className={bdsClass('bds-table', className)}
      style={style}
      data-striped={striped || undefined}
      data-density={resolvedDensity}
      data-flush={flush || undefined}
      data-header-border={headerBorder || undefined}
      data-header-border-weight={headerBorder ? headerBorderWeight : undefined}
      data-rounded-top={roundedTop || undefined}
      data-rounded-bottom={roundedBottom || undefined}
      data-header-bg={headerBackground}
      {...props}
    >
      {children}
    </table>
  );

  if (!scrollable) return table;

  return <TableScroll label={props['aria-label']}>{table}</TableScroll>;
}

/**
 * The `scrollable` wrapper. It joins the tab order only while the table overflows
 * — a scroll container must be keyboard-reachable, but a tab stop that scrolls
 * nothing is noise. It is a named region only when the table carries a label,
 * and then the label lives here alone so it is not announced twice.
 */
function TableScroll({ label, children }: { label?: string; children: ReactElement }) {
  const ref = useRef<HTMLDivElement>(null);
  const [overflowing, setOverflowing] = useState(false);
  // True while content still sits past the end edge — a pinned end column
  // only needs its elevation then, not once the table is scrolled fully across.
  const [endClipped, setEndClipped] = useState(false);
  // True once scrolled off the start edge — the pinned start column's divider.
  const [startClipped, setStartClipped] = useState(false);

  useEffect(() => {
    const wrapper = ref.current;
    if (!wrapper || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      setOverflowing(wrapper.scrollWidth > wrapper.clientWidth);
      setStartClipped(wrapper.scrollLeft > 0);
      setEndClipped(Math.ceil(wrapper.scrollLeft + wrapper.clientWidth) < wrapper.scrollWidth);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(wrapper);
    if (wrapper.firstElementChild) observer.observe(wrapper.firstElementChild);
    wrapper.addEventListener('scroll', measure, { passive: true });
    measure();
    return () => {
      observer.disconnect();
      wrapper.removeEventListener('scroll', measure);
    };
  }, []);

  return (
    <div
      ref={ref}
      className="bds-table-scroll"
      data-end-clipped={endClipped || undefined}
      data-start-clipped={startClipped || undefined}
      tabIndex={overflowing ? 0 : undefined}
      role={label ? 'region' : undefined}
      aria-label={label}
    >
      {label ? cloneElement(children, { 'aria-label': undefined }) : children}
    </div>
  );
}

// ─── TableHeader (<thead>) ─────────────────────────────────────

export interface TableHeaderProps extends HTMLAttributes<HTMLTableSectionElement> {
  children: ReactNode;
}

export function TableHeader({
  children,
  className,
  style,
  ...props
}: TableHeaderProps) {
  return (
    <thead className={bdsClass('bds-table-header', className)} style={style} {...props}>
      {children}
    </thead>
  );
}

// ─── TableBody (<tbody>) ───────────────────────────────────────

export interface TableBodyProps extends HTMLAttributes<HTMLTableSectionElement> {
  children: ReactNode;
}

export function TableBody({
  children,
  className,
  style,
  ...props
}: TableBodyProps) {
  return (
    <tbody className={bdsClass('bds-table-body', className)} style={style} {...props}>
      {children}
    </tbody>
  );
}

// ─── TableRow (<tr>) ───────────────────────────────────────────

export interface TableRowProps extends HTMLAttributes<HTMLTableRowElement> {
  /**
   * Selected state. Pass it on every row of a selectable table: it sets
   * `aria-selected="true"` / `"false"` and the selected fill. Leave it unset on
   * a table without selection and the row carries no `aria-selected`.
   */
  selected?: boolean;
  children: ReactNode;
}

export function TableRow({
  selected,
  children,
  className,
  style,
  ...props
}: TableRowProps) {
  return (
    <tr
      className={bdsClass('bds-table-row', selected && 'bds-table-row--selected', className)}
      style={style}
      aria-selected={selected === undefined ? undefined : selected}
      {...props}
    >
      {children}
    </tr>
  );
}

// ─── TableHead (<th>) ──────────────────────────────────────────

export type SortDirection = 'asc' | 'desc' | 'none';

export interface TableHeadProps extends ThHTMLAttributes<HTMLTableCellElement> {
  sortable?: boolean;
  sortDirection?: SortDirection;
  onSort?: () => void;
  /**
   * Pin this column to the end edge while the table scrolls sideways. Set it on
   * the header and every body cell of the column. Needs `scrollable` on the
   * `Table` — the pin sticks to that wrapper.
   */
  stickyEnd?: boolean;
  /**
   * Pin this column to the start edge while the table scrolls sideways — the
   * mirror of `stickyEnd`, for a first column that identifies the row. Set it on
   * the header and every body cell of the column. Needs `scrollable` on the
   * `Table` — the pin sticks to that wrapper.
   */
  stickyStart?: boolean;
  children: ReactNode;
}

const sortArrows: Record<SortDirection, string> = {
  asc: ' ↑',
  desc: ' ↓',
  none: ' ↕',
};

export function TableHead({
  sortable = false,
  sortDirection = 'none',
  onSort,
  stickyEnd = false,
  stickyStart = false,
  children,
  className,
  style,
  ...props
}: TableHeadProps) {
  return (
    <th
      className={bdsClass(
        'bds-table-head',
        sortable && 'bds-table-head--sortable',
        stickyEnd && 'bds-table-head--sticky',
        className,
      )}
      style={style}
      data-sticky={stickyStart ? 'start' : undefined}
      onClick={sortable ? onSort : undefined}
      aria-sort={
        sortable
          ? sortDirection === 'asc'
            ? 'ascending'
            : sortDirection === 'desc'
              ? 'descending'
              : 'none'
          : undefined
      }
      {...props}
    >
      {children}
      {sortable && <span aria-hidden="true">{sortArrows[sortDirection]}</span>}
    </th>
  );
}

// ─── TableSubheader (<tr> section divider) ────────────────────

export interface TableSubheaderProps extends HTMLAttributes<HTMLTableRowElement> {
  /** Section label — rendered all-caps in subtitle-sm font */
  label: string;
  /** Spans this many columns. Default: 100 (spans full width of any table) */
  colSpan?: number;
}

/**
 * TableSubheader — thin section-divider row for grouping table rows by phase or category.
 *
 * Renders a full-width `<tr>` with a surface-secondary background and an
 * all-caps subtitle label. Use it inside `<TableBody>` between row groups.
 *
 * @example
 * ```tsx
 * <TableBody>
 *   <TableSubheader label="Phase 1 — Discovery" />
 *   <TableRow>...</TableRow>
 *   <TableSubheader label="Phase 2 — Design" />
 *   <TableRow>...</TableRow>
 * </TableBody>
 * ```
 */
export function TableSubheader({
  label,
  colSpan = 100,
  className,
  style,
  ...props
}: TableSubheaderProps) {
  return (
    <tr className={bdsClass('bds-table-subheader-row', className)} style={style} {...props}>
      <td className="bds-table-subheader" colSpan={colSpan}>
        {label}
      </td>
    </tr>
  );
}

// ─── TableCell (<td>) ──────────────────────────────────────────

export interface TableCellProps extends TdHTMLAttributes<HTMLTableCellElement> {
  /**
   * Pin this column to the end edge while the table scrolls sideways. Set it on
   * the header and every body cell of the column. Needs `scrollable` on the
   * `Table` — the pin sticks to that wrapper.
   */
  stickyEnd?: boolean;
  /**
   * Pin this column to the start edge while the table scrolls sideways — the
   * mirror of `stickyEnd`, for a first column that identifies the row. Set it on
   * the header and every body cell of the column. Needs `scrollable` on the
   * `Table` — the pin sticks to that wrapper.
   */
  stickyStart?: boolean;
  children?: ReactNode;
}

export function TableCell({
  stickyEnd = false,
  stickyStart = false,
  children,
  className,
  style,
  ...props
}: TableCellProps) {
  return (
    <td
      className={bdsClass('bds-table-cell', stickyEnd && 'bds-table-cell--sticky', className)}
      style={style}
      data-sticky={stickyStart ? 'start' : undefined}
      {...props}
    >
      {children}
    </td>
  );
}

// ─── TableSkeletonRow (<tr> of Skeleton-filled TableCells) ─────

export type TableSkeletonCellWidth = 'sm' | 'md' | 'lg';

/** Retired width spellings, honoured for one minor version (ADR-033 § 3). */
const RETIRED_CELL_WIDTHS: Record<string, TableSkeletonCellWidth> = { short: 'sm', medium: 'md', long: 'lg' };

const tableSkeletonCellWidth: Record<TableSkeletonCellWidth, string> = {
  sm: '40%',
  md: '65%',
  lg: '90%',
};

export interface TableSkeletonRowProps extends HTMLAttributes<HTMLTableRowElement> {
  /** Count of `<TableCell>` placeholders to render. */
  columns: number;
  /** Per-cell width hint — cycles if shorter than `columns`. Default `['md']`. */
  cellWidths?: TableSkeletonCellWidth[];
}

/**
 * TableSkeletonRow — a `<TableRow>` of `<TableCell>`s, each holding a
 * `<Skeleton variant="text">` placeholder, for a loading `<TableBody>`.
 *
 * Composes `TableRow` + `TableCell` so it automatically inherits the
 * parent `Table`'s `density` (compact vs comfortable) row height and
 * striping — no separate sizing logic of its own.
 *
 * @example
 * ```tsx
 * <TableBody>
 *   {loading
 *     ? Array.from({ length: 10 }).map((_, i) => (
 *         <TableSkeletonRow key={i} columns={5} cellWidths={['lg', 'md', 'sm']} />
 *       ))
 *     : rows.map(...)}
 * </TableBody>
 * ```
 *
 * @summary Skeleton-filled row for a loading Table body
 */
export function TableSkeletonRow({
  columns,
  cellWidths = ['md'],
  className,
  ...props
}: TableSkeletonRowProps) {
  return (
    <TableRow className={className} aria-hidden="true" {...props}>
      {Array.from({ length: columns }).map((_, i) => (
        <TableCell key={i}>
          <Skeleton
            variant="text"
            width={tableSkeletonCellWidth[resolveRetiredValue('TableSkeletonRow', 'cellWidths', cellWidths[i % cellWidths.length], RETIRED_CELL_WIDTHS)!]}
          />
        </TableCell>
      ))}
    </TableRow>
  );
}

// ─── TableActionsCell (<td> for [View][Edit][⋯] action clusters) ──

export type TableActionsCellAlign = 'right' | 'center';

export interface TableActionsCellProps extends TdHTMLAttributes<HTMLTableCellElement> {
  /**
   * Action buttons — icon-only `Button iconPurpose="…"` with `variant="secondary"` (sized by the cell's `size`, default `sm`) (`IconButton` is `@deprecated`).
   * Up to 3 actions show inline, destructive (`negative*`) included. A 4th or later folds into a "⋯" Menu at the end, destructive last.
   */
  children: ReactNode;
  /**
   * Horizontal alignment of the action cluster. Default `right` (canonical
   * trailing-actions column). Use `center` for symmetric-action tables.
   */
  align?: TableActionsCellAlign;
  /**
   * Size applied to every child button that does not set its own `size`.
   * Default `sm`, so text and icon buttons in an action cell share one height.
   */
  size?: ButtonSize;
  /**
   * Pin this column to the end edge while the table scrolls sideways. Set it on
   * the header and every body cell of the column. Needs `scrollable` on the
   * `Table` — the pin sticks to that wrapper.
   */
  stickyEnd?: boolean;
}

/**
 * TableActionsCell — right-aligned `<td>` hosting the `[View][Edit][⋯]`
 * action cluster on a table row.
 *
 * Owns three things only — and nothing else:
 * 1. Horizontal alignment (canonical `right`, or `center` for symmetric
 *    tables) — applied via class, never inline style.
 * 2. Width that shrinks to its content (`width: 1%`) so content columns
 *    keep their natural sizing.
 * 3. Consistent `--bds-gap-sm` between buttons via an inner flex row that
 *    never wraps.
 *
 * Overflow: up to 3 actions show inline, **destructive included** — `[View][Delete]`
 * and `[View][Edit][Delete]` have no "⋯". Only a 4th+ action rolls into the
 * "⋯" `Menu`; a destructive action then goes last inside it. Icon buttons are
 * the default for view / edit / delete; use a text button only for an action
 * with no icon purpose.
 *
 * Carries `aria-label="Actions"` for screen-reader context. Pair with
 * an `<TableHead>` carrying the same `align` so column headers line up
 * with the cluster.
 *
 * **Don't bind click to `<TableRow>`** — see the no-row-click rule in
 * the [Read and edit conventions](https://github.com/brikdesigns/brik-client-portal/blob/staging/.claude/references/settings-ia.md#read-and-edit-conventions)
 * locked in portal#837. Cell-level affordances (`TextLink` for Name and
 * FK cells, `TableActionsCell` for the right-aligned cluster) are the
 * canonical click targets.
 *
 * @example
 * ```tsx
 * <TableRow>
 *   <TableCell><TextLink size="sm" onClick={openSheet}>{service.name}</TextLink></TableCell>
 *   <TableCell><TextLink size="sm" onClick={openFkSheet}>{service.serviceLine}</TextLink></TableCell>
 *   <TableCell><Badge status="positive" size="sm">Active</Badge></TableCell>
 *   <TableActionsCell>
 *     <Button variant="secondary" iconPurpose="view" label="View" onClick={openSheet} />
 *     <Button variant="secondary" iconPurpose="edit" label="Edit" onClick={navigateEdit} />
 *   </TableActionsCell>
 * </TableRow>
 * ```
 *
 * @summary Right-aligned actions column hosting `[View][Edit][⋯]`
 */
export function TableActionsCell({
  children,
  align = 'right',
  size = 'sm',
  stickyEnd = false,
  className,
  style,
  'aria-label': ariaLabel,
  ...props
}: TableActionsCellProps) {
  // Every action stays inline up to the row's max (3), destructive included.
  // Only a 4th+ action folds the extras into a "⋯" Menu
  // (BUTTON_GROUP_LEVELS['table-row']), and a destructive action then goes
  // inside it, after the overflowing buttons.
  const all = flattenChildren(children);
  const destructive = all.filter(isDestructive);
  const plain = all.filter((child) => !isDestructive(child));
  const folds = all.length > BUTTON_GROUP_LEVELS['table-row'].max;
  const sized = folds ? (
    <ButtonGroup
      level="table-row"
      align={align === 'center' ? 'center' : 'end'}
      size={size}
      maxVisible={Math.min(plain.length, BUTTON_GROUP_LEVELS['table-row'].max)}
    >
      {plain}
      {destructive}
    </ButtonGroup>
  ) : (
    Children.map(children, (child) => {
      if (!isValidElement(child)) return child;
      const childProps = child.props as { size?: ButtonSize };
      if (childProps.size !== undefined) return child;
      return cloneElement(child, { size } as Partial<typeof childProps>);
    })
  );
  return (
    <td
      className={bdsClass(
        'bds-table-actions-cell',
        `bds-table-actions-cell--align-${align}`,
        stickyEnd && 'bds-table-actions-cell--sticky',
        className,
      )}
      style={style}
      aria-label={ariaLabel ?? 'Actions'}
      {...props}
    >
      <div className="bds-table-actions-cell__group">{sized}</div>
    </td>
  );
}

// ─── Shared media-cell size (avatar + image thumbnails) ────────

export type TableMediaCellSize = 'sm' | 'md';

// ─── TableAvatarCell (<td> for avatar + identity) ──────────────

export interface TableAvatarCellProps extends TdHTMLAttributes<HTMLTableCellElement> {
  /** Avatar image URL. Falls back to initials from `name` when absent. */
  src?: string;
  /** Accessible alt text for the avatar image. */
  alt?: string;
  /** Name used for the initials fallback and, unless `primary` is set, the primary line. */
  name?: string;
  /** Avatar size within the row — `sm` (32px) for dense tables, `md` (40px) for standard. Default `sm`. */
  size?: TableMediaCellSize;
  /** Presence indicator on the avatar. */
  status?: AvatarStatus;
  /** Primary line — usually the name (may be a `TextLink`). Defaults to `name`. */
  primary?: ReactNode;
  /** Secondary line — email, role, or other metadata. */
  secondary?: ReactNode;
}

/**
 * TableAvatarCell — identity cell pairing an `Avatar` with a name and an
 * optional secondary line (email / role), vertically centered.
 *
 * Composes the `Avatar` primitive; owns only the media-left / text-stack
 * layout and its gap. Pass `primary` as a `TextLink` when the name should
 * navigate (per the table name-column convention).
 *
 * @example
 * ```tsx
 * <TableAvatarCell src={u.avatar} name={u.name} secondary={u.email} />
 * ```
 *
 * @summary Avatar + identity (name / email) table cell
 */
export function TableAvatarCell({
  src,
  alt,
  name,
  size = 'sm',
  status,
  primary,
  secondary,
  className,
  style,
  ...props
}: TableAvatarCellProps) {
  return (
    <td className={bdsClass('bds-table-avatar-cell', className)} style={style} {...props}>
      <div className="bds-table-avatar-cell__group">
        <Avatar src={src} alt={alt} name={name} size={size} status={status} />
        <div className="bds-table-avatar-cell__content">
          <span className="bds-table-avatar-cell__name">{primary ?? name}</span>
          {secondary != null && (
            <span className="bds-table-avatar-cell__subtitle">{secondary}</span>
          )}
        </div>
      </div>
    </td>
  );
}

// ─── TableTextCell (<td> for a two-line primary / secondary stack) ──

export interface TableTextCellProps extends TdHTMLAttributes<HTMLTableCellElement> {
  /** Primary line — the row's identifying text (may be a `TextLink`). */
  primary: ReactNode;
  /** Secondary line — email, role, or other supporting metadata. */
  secondary?: ReactNode;
}

/**
 * TableTextCell — two-line identity cell stacking a primary line over an
 * optional secondary line. The avatar-less counterpart to `TableAvatarCell`.
 *
 * Owns only the text stack and its truncation behavior, and shares
 * `TableAvatarCell`'s type ramp so the two read identically side by side in
 * one table. Pass `primary` as a `TextLink` when the name should navigate
 * (per the table name-column convention).
 *
 * @example
 * ```tsx
 * <TableTextCell primary={u.name} secondary={u.email} />
 * ```
 *
 * @summary Two-line primary / secondary text table cell
 */
export function TableTextCell({
  primary,
  secondary,
  className,
  style,
  ...props
}: TableTextCellProps) {
  return (
    <td className={bdsClass('bds-table-text-cell', className)} style={style} {...props}>
      <div className="bds-table-text-cell__stack">
        <span className="bds-table-text-cell__primary">{primary}</span>
        {secondary != null && (
          <span className="bds-table-text-cell__secondary">{secondary}</span>
        )}
      </div>
    </td>
  );
}

// ─── TableIconCell (<td> for an icon-left label) ────────────────

export interface TableIconCellProps extends TdHTMLAttributes<HTMLTableCellElement> {
  /**
   * Leading icon element — a bundled BDS icon (`<Eye />`) or `<Icon icon="ph:…" />`.
   * Rendered decoratively; `children` carries the accessible text.
   */
  icon: ReactNode;
  /** Cell label, sitting to the right of the icon. */
  children: ReactNode;
}

/**
 * TableIconCell — label preceded by a fixed-box leading icon, vertically
 * centered. The icon box is a constant footprint so labels align down the
 * column even when glyph widths differ.
 *
 * Owns only the icon box, the gap, and its own row-density padding. The icon
 * is `aria-hidden` — it repeats the label, so announcing it would duplicate.
 *
 * @example
 * ```tsx
 * <TableIconCell icon={<Icon icon="ph:palette" />}>Brand Identity</TableIconCell>
 * ```
 *
 * @summary Icon-left label table cell
 */
export function TableIconCell({
  icon,
  children,
  className,
  style,
  ...props
}: TableIconCellProps) {
  return (
    <td className={bdsClass('bds-table-icon-cell', className)} style={style} {...props}>
      <span className="bds-table-icon-cell__group">
        <span className="bds-table-icon-cell__icon" aria-hidden="true">
          {icon}
        </span>
        {children}
      </span>
    </td>
  );
}

// ─── TableImageCell (<td> for a square 1:1 logo / product image) ──

export type TableImageFit = 'contain' | 'cover';

export interface TableImageCellProps extends TdHTMLAttributes<HTMLTableCellElement> {
  /** Image URL. */
  src: string;
  /** Accessible alt text — required. */
  alt: string;
  /** Thumbnail size — `sm` (32px) or `md` (40px) square. Default `sm`. */
  size?: TableMediaCellSize;
  /** Fit inside the square — `contain` for logos (no crop), `cover` for product photos. Default `contain`. */
  fit?: TableImageFit;
}

/**
 * TableImageCell — fixed square (1:1) thumbnail for a logo or product image,
 * shrink-to-content width so it never competes with content columns.
 *
 * Composes the `Image` primitive at `ratio="1-1"`. Use `fit="contain"` for
 * logos (no crop) and `fit="cover"` for product photos. Upload / edit wiring
 * is consumer-side — this cell renders only.
 *
 * @example
 * ```tsx
 * <TableImageCell src={org.logo} alt={`${org.name} logo`} fit="contain" />
 * ```
 *
 * @summary Square 1:1 logo / product thumbnail table cell
 */
export function TableImageCell({
  src,
  alt,
  size = 'sm',
  fit = 'contain',
  className,
  style,
  ...props
}: TableImageCellProps) {
  return (
    <td
      className={bdsClass('bds-table-image-cell', `bds-table-image-cell--size-${size}`, className)}
      style={style}
      {...props}
    >
      <div className="bds-table-image-cell__media">
        <Image src={src} alt={alt} ratio="1-1" fit={fit} />
      </div>
    </td>
  );
}

// ─── TableLogoCell (<td> for a bundled brand logo) ─────────────

export interface TableLogoCellProps extends TdHTMLAttributes<HTMLTableCellElement> {
  /**
   * Bundled brand mark to render — referenced by set + name (a credit-card /
   * integration / client logo). `set` constrains the allowed `name`. For a
   * per-tenant uploaded client logo, use `TableImageCell` with a `src` instead.
   */
  logo: Pick<LogoProps, 'set' | 'name'>;
  /** Thumbnail size — `sm` (32px) or `md` (40px) square. Default `sm`. */
  size?: TableMediaCellSize;
  /** Accessible name override — defaults to the brand name. */
  label?: string;
  /** Render decoratively (`aria-hidden`) when an adjacent cell already names the brand. */
  decorative?: boolean;
}

/**
 * TableLogoCell — fixed square (1:1) cell for a bundled brand `Logo`, the
 * name-referenced counterpart to `TableImageCell` (which takes a `src` URL).
 *
 * Composes the `Logo` primitive and reuses the square-media-cell chrome
 * (`bds-table-image-cell` — padding, flush, rounded-corner handling) since a
 * logo occupies the same 1:1 thumbnail footprint. Full-color, never recolored.
 *
 * @example
 * ```tsx
 * <TableLogoCell logo={{ set: 'integration', name: 'notion' }} />
 * <TableLogoCell logo={{ set: 'credit-card', name: 'visa' }} size="md" />
 * ```
 *
 * @summary Square 1:1 brand-logo table cell (bundled registry)
 */
export function TableLogoCell({
  logo,
  size = 'sm',
  label,
  decorative,
  className,
  style,
  ...props
}: TableLogoCellProps) {
  return (
    <td
      className={bdsClass('bds-table-image-cell', `bds-table-image-cell--size-${size}`, className)}
      style={style}
      {...props}
    >
      <div className="bds-table-image-cell__media">
        {/* Cast the correlated `set`/`name` union to LogoProps — a spread
            decorrelates it. Sound: the `logo` prop constrains valid pairs. */}
        <Logo {...(logo as LogoProps)} size={size} label={label} decorative={decorative} />
      </div>
    </td>
  );
}

// ─── TableServiceTagCell (<td> for one or more ServiceTags) ────

export interface TableServiceTagCellProps extends TdHTMLAttributes<HTMLTableCellElement> {
  /** One or more `ServiceTag` elements — any variant (`icon`, `icon-text`, `text`). */
  children: ReactNode;
}

/**
 * TableServiceTagCell — hosts one or more `ServiceTag`s on a row, wrapping
 * with a consistent gap and vertical centering.
 *
 * Composes `ServiceTag` (supply `variant="icon"` for icon-only or
 * `variant="icon-text"` for labeled). Owns only alignment / wrap / gap.
 *
 * @example
 * ```tsx
 * <TableServiceTagCell>
 *   <ServiceTag category="brand" variant="icon" serviceName="brand-strategy" />
 *   <ServiceTag category="marketing" variant="icon-text" serviceName="seo" />
 * </TableServiceTagCell>
 * ```
 *
 * @summary Table cell hosting one or more ServiceTags
 */
export function TableServiceTagCell({
  children,
  className,
  style,
  ...props
}: TableServiceTagCellProps) {
  return (
    <td className={bdsClass('bds-table-service-tag-cell', className)} style={style} {...props}>
      <div className="bds-table-service-tag-cell__group">{children}</div>
    </td>
  );
}

export default Table;

// ─── Row selection: TableSelectHead / TableSelectCell / TableBulkBar ──

export interface TableSelectHeadProps extends Omit<ThHTMLAttributes<HTMLTableCellElement>, 'onChange'> {
  /** True when every row on the page is selected. */
  checked: boolean;
  /** True when some, not all, rows are selected — shows the mixed state. */
  indeterminate?: boolean;
  /** Called with the new state: `true` selects every row, `false` clears them all. */
  onCheckedChange: (checked: boolean) => void;
  /** Accessible name of the header checkbox. Default `Select all rows`. */
  label?: string;
}

/**
 * TableSelectHead — the leading `<th>` of a selectable table, holding the
 * select-all checkbox. Controlled: the consumer derives `checked` and
 * `indeterminate` from its selected set and answers `onCheckedChange`.
 *
 * @summary Header cell with the select-all checkbox
 */
export function TableSelectHead({
  checked,
  indeterminate = false,
  onCheckedChange,
  label = 'Select all rows',
  className,
  ...props
}: TableSelectHeadProps) {
  return (
    <TableHead className={bdsClass('bds-table-select-cell', className)} {...props}>
      <Checkbox
        label=""
        aria-label={label}
        checked={checked}
        indeterminate={indeterminate}
        onChange={(event) => onCheckedChange(event.target.checked)}
      />
    </TableHead>
  );
}

export interface TableSelectCellProps extends Omit<TdHTMLAttributes<HTMLTableCellElement>, 'onChange'> {
  /** Whether this row is selected. */
  checked: boolean;
  /** Called with the new state when the checkbox is toggled. */
  onCheckedChange: (checked: boolean) => void;
  /** Accessible name of the row checkbox — name the row, e.g. `Select BUG-101 Save button`. */
  label: string;
}

/**
 * TableSelectCell — the leading `<td>` of a selectable row, holding its
 * checkbox. Shrinks to the checkbox and carries the row's accessible name.
 * Pair it with `TableRow selected` so the row reports `aria-selected`.
 *
 * @summary Row cell with a named selection checkbox
 */
export function TableSelectCell({
  checked,
  onCheckedChange,
  label,
  className,
  ...props
}: TableSelectCellProps) {
  return (
    <TableCell className={bdsClass('bds-table-select-cell', className)} {...props}>
      <Checkbox
        label=""
        aria-label={label}
        checked={checked}
        onChange={(event) => onCheckedChange(event.target.checked)}
      />
    </TableCell>
  );
}

export interface TableBulkBarCount {
  /** Noun shown after the number, e.g. `bugs`. */
  label: string;
  count: number;
}

export interface TableBulkBarProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Number of selected rows. The bar renders nothing while this is 0. */
  count: number;
  /** Consumer counts shown beside the total, e.g. `[{ label: 'bugs', count: 9 }]`. */
  counts?: TableBulkBarCount[];
  /** Empties the selection. */
  onClear: () => void;
  /** The consumer's bulk action — a button, or a select and a button. */
  children?: ReactNode;
}

/**
 * TableBulkBar — the bar that appears above a table while rows are selected.
 * States the count, shows optional consumer counts, holds the consumer's
 * action and offers Clear. It never takes focus, so a keyboard user stays on
 * the checkbox they just toggled; the count is announced politely.
 *
 * @summary Bulk action bar for selected table rows
 */
export function TableBulkBar({
  count,
  counts,
  onClear,
  children,
  className,
  ...props
}: TableBulkBarProps) {
  if (count < 1) return null;
  return (
    <div
      role="region"
      aria-label="Bulk actions"
      className={bdsClass('bds-table-bulk-bar', className)}
      {...props}
    >
      <span className="bds-table-bulk-bar__count" role="status">
        {count} selected
      </span>
      {counts && counts.length > 0 && (
        <span className="bds-table-bulk-bar__counts">
          {counts.map((c) => (
            <span key={c.label}>
              {c.count} {c.label}
            </span>
          ))}
        </span>
      )}
      {children && <span className="bds-table-bulk-bar__action">{children}</span>}
      <Button variant="ghost" size="sm" onClick={onClear}>
        Clear
      </Button>
    </div>
  );
}
