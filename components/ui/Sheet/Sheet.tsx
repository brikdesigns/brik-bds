import { type ReactNode, type CSSProperties, useState, useEffect, useId, useRef } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Icon } from '../Icon';
import { ArrowLeftBold } from '../../icons';
import { Button, type ButtonIconPurpose } from '../Button';
import { renderActionSlots, type FooterActions } from '../ButtonGroup/actionSlots';
import { CloseButton } from '../CloseButton';
import { Skeleton } from '../Skeleton';
import { SheetSection } from '../SheetSection';
import { bdsClass } from '../../utils';
import './Sheet.css';

/** Number of `SheetSection` skeletons rendered in the loading body. */
const SHEET_LOADING_SECTION_COUNT = 3;
/** Number of field-row skeletons rendered per loading section. */
const SHEET_LOADING_FIELD_COUNT = 4;

/**
 * SheetSkeletonSection — one `SheetSection` holding a heading-line
 * skeleton plus `SHEET_LOADING_FIELD_COUNT` field-row skeletons (label +
 * value). Internal to `Sheet.loading` — not exported.
 */
function SheetSkeletonSection() {
  return (
    <SheetSection aria-hidden="true">
      <Skeleton variant="text" width="35%" height={20} />
      <div className="bds-sheet__skeleton-fields">
        {Array.from({ length: SHEET_LOADING_FIELD_COUNT }).map((_, i) => (
          <div key={i} className="bds-sheet__skeleton-field">
            <Skeleton variant="text" width="30%" height={12} />
            <Skeleton variant="text" width="75%" />
          </div>
        ))}
      </div>
    </SheetSection>
  );
}

export type SheetSide = 'right' | 'left' | 'bottom';

export interface SheetTab {
  id: string;
  label: string;
  content: ReactNode;
}

export type SheetVariant = 'default' | 'floating';
export type SheetMode = 'read' | 'edit';

/**
 * Sheet density — orthogonal to `variant`, shared axis with Tag / Badge /
 * BulletList / Table.
 * - `comfortable` (default) — current spacing.
 * - `compact` — tighter vertical padding on the body and footer (body
 *   `padding-block` xl→lg, footer lg→md) for data-dense sheets that need
 *   more content per viewport. Horizontal padding is unchanged.
 */
export type SheetDensity = 'comfortable' | 'compact';

/**
 * Where the `[Edit]` button in the read-mode footer takes the user.
 *
 * - `inline` (default) — flips this sheet to `mode='edit'`; consumer
 *   wires `onEdit` to set local state. Used by sheet-only tables
 *   (e.g. `plans`).
 * - `page` — `[Edit]` navigates to the record's edit page; consumer
 *   wires `onEdit` to perform the navigation (e.g. `router.push('/edit')`).
 *   Used by sheet+page hybrid tables (services, offerings, service_lines,
 *   industry_pages).
 *
 * Semantic-only today — `onEdit` is invoked the same way in both targets.
 * Forward-compatible: future revisions may render the button as a
 * semantic `<a>` when `editTarget='page'` and an href is available.
 */
export type SheetEditTarget = 'inline' | 'page';

/**
 * Ancillary action rendered on the left side of the auto-footer (e.g.
 * "Refresh Brief", "Run Extraction"). Suppressed when `mode === 'edit'`
 * to avoid ambiguity about what Save commits.
 *
 * Ignored when a custom `footer` is supplied — compose manually in that case.
 */
export interface SheetSecondaryAction {
  label: string;
  onClick: () => void;
  /**
   * Why the action carries an icon — a `Button` icon purpose, gated by the
   * theme's allow-list (#3602). Replaces the retired `icon` node: still honoured
   * at runtime for one minor (with a warning), rejected by the type at once.
   */
  iconPurpose?: Exclude<ButtonIconPurpose, 'external'>;
  loading?: boolean;
  disabled?: boolean;
}

/**
 * Navigation-to-read-page action rendered in the read-mode footer between
 * `[Close]` and `[Edit]`. Distinct from `secondaryAction` (which is for
 * true ancillary actions like Archive, Duplicate, Refresh).
 *
 * Provide `href` to render as a semantic link (`<a>` with button styling);
 * provide `onClick` for handler-only navigation. If both are set, `href`
 * wins (the button renders as an anchor and `onClick` fires on activation).
 * Omit when the table has no corresponding read page (e.g. `plans`).
 */
export interface SheetViewDetailsAction {
  /** Default `"View details"`. */
  label?: string;
  /** Navigation target. When set, the button renders as an `<a>`. */
  href?: string;
  /** Click handler. Required when `href` is not provided. */
  onClick?: () => void;
}

export interface SheetProps {
  /** Whether the sheet is rendered. Returns `null` when false (no animation; pair with `closeOnBackdrop` / `closeOnEscape` for dismissal UX). */
  isOpen: boolean;
  /** Called when the sheet should close — fired by backdrop click, Escape key, the close button, and the auto-footer Cancel/Close actions. */
  onClose: () => void;
  /** Body content rendered in the sheet. Ignored when `tabs` is provided (tabs render their own content). */
  children?: ReactNode;
  /** Edge the sheet anchors to. Default `right`. `bottom` becomes a full-width drawer. */
  side?: SheetSide;
  /** Heading rendered as `<h2>` in the sheet header. */
  title?: ReactNode;
  /**
   * Eyebrow label rendered above the title in `text-muted`. Use for short
   * categorical context like entity type or parent record (e.g. "Company",
   * "Strategic Brief").
   */
  subtitle?: ReactNode;
  /**
   * Long-form secondary text rendered under the title. Use for record state,
   * timestamps, or descriptive context (e.g. "Active · Updated 2 days ago").
   */
  description?: ReactNode;
  /** Width for left/right sheets (default: 400px) */
  width?: string;
  /**
   * Visual variant:
   * - `default` — full-height overlay with backdrop (forms, edit workflows)
   * - `floating` — rounded floating panel with elevation, no backdrop (read-only detail views)
   */
  variant?: SheetVariant;
  /** Density — `compact` tightens body + footer vertical padding for data-dense sheets. Default `comfortable`. */
  density?: SheetDensity;
  /** Close when the backdrop is clicked. Default `true`. Has no effect when `variant="floating"` (no backdrop). */
  closeOnBackdrop?: boolean;
  /** Close on `Escape` keypress. Default `true`. */
  closeOnEscape?: boolean;
  /** Render the X close button in the header. Default `true`. Disable when the sheet has its own dismissal UX. */
  showCloseButton?: boolean;
  /**
   * When set, renders a back button in the header for nested sheet navigation.
   */
  onBack?: () => void;
  /**
   * Sheet mode. When set, the footer auto-renders mode-appropriate actions
   * unless a custom `footer` is provided.
   * - `read` with `onEdit` → renders `[Close] [View details] [Edit]`
   *   (View details slot is conditional on `viewDetailsAction`)
   * - `edit` → renders `[Cancel] [Save]` (primary Save)
   */
  mode?: SheetMode;
  /** Triggered from the primary action in read mode (switch to edit) */
  onEdit?: () => void;
  /**
   * Where `[Edit]` takes the user. Default `'inline'` (flip the sheet to
   * edit mode). Use `'page'` when consumer routes to a separate edit page.
   * See {@link SheetEditTarget}.
   */
  editTarget?: SheetEditTarget;
  /**
   * Navigation-to-read-page action surfaced in the read-mode footer between
   * `[Close]` and `[Edit]`. Omit when the table has no corresponding read
   * page (e.g. `plans`). See {@link SheetViewDetailsAction}.
   */
  viewDetailsAction?: SheetViewDetailsAction;
  /** Triggered from the primary action in edit mode (commit changes) */
  onSave?: () => void;
  /** Triggered from the secondary action in edit mode. Falls back to `onClose`. */
  onCancel?: () => void;
  /** Label for the auto-rendered Edit button when `mode="read"`. Default `"Edit"`. */
  editLabel?: string;
  /** Label for the auto-rendered Save button when `mode="edit"`. Default `"Save"`. */
  saveLabel?: string;
  /** Label for the auto-rendered Cancel button when `mode="edit"`. Default `"Cancel"`. */
  cancelLabel?: string;
  /** Label for the auto-rendered Close button when `mode="read"` (no `onEdit`) or as the dismissal verb in the auto-footer. Default `"Close"`. */
  closeLabel?: string;
  /** Disable the save button (e.g. while form is invalid) */
  saveDisabled?: boolean;
  /** Show loading state on the save button */
  saveLoading?: boolean;
  /**
   * Custom footer. When provided, overrides mode-driven auto-footer.
   * Use this for non-standard action sets.
   */
  footer?: FooterActions;
  /**
   * Optional left-aligned ancillary action rendered in the auto-footer
   * alongside the mode-driven primary actions. Suppressed in edit mode.
   * Ignored when a custom `footer` is supplied.
   */
  secondaryAction?: SheetSecondaryAction;
  /** Optional tabs rendered below the header. When provided, children is ignored. */
  tabs?: SheetTab[];
  /** Controlled active tab id (defaults to first tab) */
  activeTab?: string;
  /** Called when a tab is selected */
  onTabChange?: (tabId: string) => void;
  /**
   * When `true`, renders the header (title / subtitle / description) and
   * body as `Skeleton` placeholders instead of the real content. The
   * footer renders unchanged (the sheet stays closable) — `secondaryAction`
   * and `tabs` are suppressed. Default `false`.
   */
  loading?: boolean;
  /**
   * Accessible name for a titleless sheet. Ignored when `title` is set and
   * the sheet is not `loading` (the title names the dialog then).
   */
  'aria-label'?: string;
}

type DismissProps = Pick<
  React.ComponentPropsWithoutRef<typeof Dialog.Content>,
  'onEscapeKeyDown' | 'onPointerDownOutside' | 'onInteractOutside' | 'onCloseAutoFocus'
>;

/**
 * Sheet — sliding panel overlay for contextual content.
 *
 * Read / edit mode: pass `mode="read"` with `onEdit` for a view-only sheet that
 * exposes a primary Edit action in the footer. Pass `mode="edit"` with `onSave`
 * to switch into form state with Cancel / Save actions. Custom `footer` always
 * wins when supplied.
 *
 * @summary Sliding panel overlay for contextual content
 */
export function Sheet({
  isOpen,
  onClose,
  children,
  side = 'right',
  title,
  subtitle,
  description,
  width = '400px',
  variant = 'default',
  density = 'comfortable',
  closeOnBackdrop = true,
  closeOnEscape = true,
  showCloseButton = true,
  onBack,
  mode,
  onEdit,
  editTarget = 'inline',
  viewDetailsAction,
  onSave,
  onCancel,
  editLabel = 'Edit',
  saveLabel = 'Save',
  cancelLabel = 'Cancel',
  closeLabel = 'Close',
  saveDisabled,
  saveLoading,
  footer,
  secondaryAction,
  tabs,
  activeTab: controlledTab,
  onTabChange,
  loading = false,
  'aria-label': ariaLabel,
}: SheetProps) {
  const isFloating = variant === 'floating';
  const [internalTab, setInternalTab] = useState(tabs?.[0]?.id ?? '');

  const activeTab = controlledTab ?? internalTab;

  useEffect(() => {
    if (tabs && !controlledTab) {
      setInternalTab(tabs[0]?.id ?? '');
    }
  }, [tabs, controlledTab]);

  const titleId = useId();

  // Radix returns focus to a <Dialog.Trigger>; Sheet is controlled by `isOpen`
  // and has none, so remember the opener ourselves. This effect runs before the
  // portalled content mounts and moves focus inside (same shape as Modal).
  const openerRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (isOpen) openerRef.current = document.activeElement as HTMLElement | null;
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && !isFloating) {
      document.body.style.overflow = 'hidden';
      return () => { document.body.style.overflow = ''; };
    }
  }, [isOpen, isFloating]);

  // Radix Dialog owns focus-in on open, focus return on close, Escape, and (for
  // the modal variant) the focus trap and backdrop dismissal. The floating
  // variant is non-modal: it never closes on outside interaction or focus-out,
  // so the page behind it stays usable.
  const dismissProps: DismissProps = {
    onEscapeKeyDown: (event) => { if (!closeOnEscape) event.preventDefault(); },
    onPointerDownOutside: (event) => { if (isFloating || !closeOnBackdrop) event.preventDefault(); },
    onInteractOutside: (event) => { if (isFloating || !closeOnBackdrop) event.preventDefault(); },
    onCloseAutoFocus: (event) => {
      event.preventDefault();
      openerRef.current?.focus();
    },
  };

  // A title names the dialog; while `loading` the title is a Skeleton with no
  // id to point at, so fall back to `aria-label`.
  const hasTitleName = !loading && Boolean(title);

  const handleTabClick = (tabId: string) => {
    if (onTabChange) {
      onTabChange(tabId);
    } else {
      setInternalTab(tabId);
    }
  };

  const widthStyle: CSSProperties | undefined =
    side !== 'bottom' ? { width } : undefined;

  const activeTabContent = tabs?.find((t) => t.id === activeTab)?.content;

  // Secondary action renders on the left side of the footer in read mode only.
  // Hidden during edit (Save's commit surface) and while loading.
  const secondaryActionNode = !loading && secondaryAction && mode !== 'edit' ? (
    <Button
      variant="secondary"
      onClick={secondaryAction.onClick}
      disabled={secondaryAction.disabled}
      loading={secondaryAction.loading}
      iconPurpose={secondaryAction.iconPurpose}
      {...(secondaryAction as { icon?: ReactNode }).icon !== undefined
        ? { iconBefore: (secondaryAction as { icon?: ReactNode }).icon }
        : {}}
    >
      {secondaryAction.label}
    </Button>
  ) : null;

  // `[View details]` slots between `[Close]` and `[Edit]` in the read-mode
  // primary group. Renders as `<a>` when `href` is provided (Button's native
  // anchor mode), otherwise as a button bound to `onClick`. Suppressed in
  // edit mode and when no viewDetailsAction is supplied.
  const viewDetailsNode = mode === 'read' && viewDetailsAction ? (
    viewDetailsAction.href ? (
      <Button
        variant="secondary"
        href={viewDetailsAction.href}
        onClick={viewDetailsAction.onClick}
      >
        {viewDetailsAction.label ?? 'View details'}
      </Button>
    ) : (
      <Button variant="secondary" onClick={viewDetailsAction.onClick}>
        {viewDetailsAction.label ?? 'View details'}
      </Button>
    )
  ) : null;

  const primaryActionsNode = (() => {
    if (mode === 'edit' && onSave) {
      return (
        <>
          <Button variant="secondary" onClick={onCancel ?? onClose}>
            {cancelLabel}
          </Button>
          <Button
            variant="primary"
            onClick={onSave}
            disabled={saveDisabled}
            loading={saveLoading}
          >
            {saveLabel}
          </Button>
        </>
      );
    }
    if (mode === 'read' && (onEdit || viewDetailsNode)) {
      return (
        <>
          <Button variant="secondary" onClick={onClose}>
            {closeLabel}
          </Button>
          {viewDetailsNode}
          {onEdit && (
            <Button variant="primary" onClick={onEdit} iconPurpose="edit">
              {editLabel}
            </Button>
          )}
        </>
      );
    }
    return null;
  })();

  const resolvedFooter = (() => {
    if (footer !== undefined) return renderActionSlots(footer, 'footer');
    if (!secondaryActionNode && !primaryActionsNode) return null;
    return (
      <>
        <div className="bds-sheet__footer-secondary">{secondaryActionNode}</div>
        <div className="bds-sheet__footer-primary">{primaryActionsNode}</div>
      </>
    );
  })();

  const hasHeaderContent = loading || title || subtitle || description || onBack || showCloseButton;
  // Tabs are suppressed while loading — the body renders section skeletons
  // instead of any tab's content.
  const showTabs = !loading && tabs;

  return (
    <Dialog.Root
      open={isOpen}
      modal={!isFloating}
      onOpenChange={(open) => { if (!open) onClose(); }}
    >
      <Dialog.Portal>
      {!isFloating && <Dialog.Overlay className="bds-sheet-backdrop" />}
      <Dialog.Content
        {...dismissProps}
        // Radix's FocusScope sets `loop` even on a non-modal Dialog, so Tab would
        // wrap inside the floating sheet. Stopping Tab before it reaches that
        // handler lets the browser move focus on, out of the sheet.
        onKeyDownCapture={isFloating ? (e) => { if (e.key === 'Tab') e.stopPropagation(); } : undefined}
        className={bdsClass('bds-sheet', `bds-sheet--side-${side}`, isFloating ? 'bds-sheet--variant-floating' : '', density === 'compact' ? 'bds-sheet--density-compact' : '')}
        role="dialog"
        aria-modal={!isFloating}
        aria-labelledby={hasTitleName ? titleId : undefined}
        aria-label={hasTitleName ? undefined : ariaLabel}
        aria-describedby={undefined}
        aria-busy={loading || undefined}
        style={widthStyle}
        data-mode={mode}
        data-edit-target={mode === 'read' ? editTarget : undefined}
      >
        {hasHeaderContent && (
          <div className={bdsClass('bds-sheet__header', showTabs ? 'bds-sheet__header--has-tabs' : '')}>
            <div className="bds-sheet__header-top">
              <div className="bds-sheet__header-lead">
                {onBack && (
                  <button
                    type="button"
                    onClick={onBack}
                    className="bds-sheet__back-btn"
                    aria-label="Back"
                  >
                    <Icon icon={ArrowLeftBold} />
                  </button>
                )}
                <div className="bds-sheet__titles">
                  {loading ? (
                    <>
                      <Skeleton variant="text" width="30%" height={14} />
                      <Skeleton variant="text" width="55%" height={24} />
                    </>
                  ) : (
                    <>
                      {subtitle && <span className="bds-sheet__subtitle">{subtitle}</span>}
                      {title && <h2 id={titleId} className="bds-sheet__title">{title}</h2>}
                      {description && <p className="bds-sheet__description">{description}</p>}
                    </>
                  )}
                </div>
              </div>
              {showCloseButton && (
                <CloseButton className="bds-sheet__close" onClick={onClose} />
              )}
            </div>
            {showTabs && (
              <div className="bds-sheet__tabs" role="tablist">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab.id}
                    className={bdsClass(
                      'bds-sheet__tab',
                      activeTab === tab.id ? 'bds-sheet__tab--selected' : ''
                    )}
                    onClick={() => handleTabClick(tab.id)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        <div className="bds-sheet__body">
          {loading
            ? Array.from({ length: SHEET_LOADING_SECTION_COUNT }).map((_, i) => (
                <SheetSkeletonSection key={i} />
              ))
            : tabs
              ? activeTabContent
              : children}
        </div>
        {resolvedFooter && <div className="bds-sheet__footer">{resolvedFooter}</div>}
      </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export default Sheet;
