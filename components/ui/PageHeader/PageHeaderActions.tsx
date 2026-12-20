import { renderActionSlots } from '../ButtonGroup/actionSlots';
import type { PageActions } from '../ButtonGroup';
import { type ButtonSize } from '../Button';
import { bdsClass } from '../../utils';
import './PageHeaderActions.css';

export interface PageHeaderActionsProps extends PageActions {
  /**
   * Shared button size applied to every slotted element that does not set
   * its own `size`. Default `md` — the canonical page-header action size
   * (see the component-build standard § Button sizing). This is what makes
   * the group size-consistent: consumers stop hand-picking mismatched sizes.
   */
  size?: ButtonSize;
  className?: string;
}

/**
 * PageHeaderActions — structured action hierarchy for the {@link PageHeader}
 * `actions` slot.
 *
 * Replaces the hand-composed `<div style={{ display: 'flex', gap }}>` that
 * every consumer improvised into `actions` — that pattern let each surface
 * pick its own ordering and mix button sizes side by side (BACKLOG-638).
 * This primitive fixes the hierarchy once:
 *
 * - **Ordering** — `destructive` (far left) · `secondary` · `primary` (far
 *   right). The primary always lands at the reading-end; the destructive is
 *   held away from it.
 * - **Spacing + alignment** — composed on {@link ButtonGroup} (`align="end"`),
 *   the canonical action-row treatment.
 * - **Size** — a single `size` (default `md`) is injected into every slotted
 *   element that does not already set one, so a group can't render a `sm`
 *   next to an `lg`.
 *
 * Slots accept rendered elements (a raw `<Button>` or a consumer wrapper like
 * `<DeleteCompanyButton>`). A thin wrapper over the shared action-slot renderer
 * at ButtonGroup level `page` (max 3, `md`). `PageHeader`'s own `actions` prop
 * now takes the same slots directly — see {@link PageActions}.
 *
 * @example
 * ```tsx
 * <PageHeaderActions
 *   destructive={<Button variant="negative">Delete</Button>}
 *   secondary={<Button variant="secondary">Edit</Button>}
 *   primary={<Button variant="primary">New Proposal</Button>}
 * />
 * ```
 *
 * @summary Structured primary / secondary / destructive action group for PageHeader
 */
export function PageHeaderActions({
  primary,
  secondary,
  destructive,
  size,
  className,
}: PageHeaderActionsProps) {
  return renderActionSlots({ primary, secondary, destructive }, 'page', {
    size,
    className: bdsClass('bds-page-header-actions', className),
  });
}

export default PageHeaderActions;
