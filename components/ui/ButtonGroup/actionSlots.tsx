import { Children, cloneElement, isValidElement, type ReactElement } from 'react';
import { ButtonGroup } from './ButtonGroup';
import { BUTTON_GROUP_LEVELS, type ButtonGroupLevel } from './levels';
import type { ButtonSize } from '../Button';

type ActionElement = ReactElement;
type ActionPair = ActionElement | [ActionElement] | [ActionElement, ActionElement];

/**
 * Page-level action slots. Max 3 non-destructive: 1 `primary` + up to 2
 * `secondary`. `destructive` sits far left and is not counted.
 */
export type PageActions = {
  /** Max 1 — the single highest-emphasis action. */
  primary?: ActionElement;
  /** Max 2 — one element or a tuple of two. */
  secondary?: ActionPair;
  /** Max 1 — rendered far left; not counted toward the max of 3. */
  destructive?: ActionElement;
};

/**
 * Section-level action slots (DataSection, SectionHeader, ContentBlock
 * headers). Max 2 non-destructive: two `secondary`, or one `primary` + one
 * `secondary`. `destructive` goes into the "⋯" overflow Menu and is not
 * counted.
 */
export type SectionActions =
  | {
      primary?: never;
      /** Max 2 — one element or a tuple of two (no primary). */
      secondary?: ActionPair;
      /** Max 1 — rendered in the "⋯" overflow Menu; not counted toward the max of 2. */
      destructive?: ActionElement;
    }
  | {
      /** Max 1 — with a primary, `secondary` is limited to 1. */
      primary: ActionElement;
      /** Max 1 when a `primary` is present. */
      secondary?: ActionElement;
      /** Max 1 — rendered in the "⋯" overflow Menu; not counted toward the max of 2. */
      destructive?: ActionElement;
    };

/**
 * Banner and EmptyState action slots. Max 2: one `primary` + one `secondary`,
 * size `sm`. No destructive slot — a prompt never carries a destructive action.
 */
export type PromptActions = {
  /** Max 1 — the single highest-emphasis action. */
  primary?: ActionElement;
  /** Max 1. */
  secondary?: ActionElement;
};

/**
 * Sheet and Modal footer action slots. Max 2 non-destructive: one `secondary`
 * (Cancel) + one `primary`, size `md`. `destructive` sits far left and is not
 * counted.
 */
export type FooterActions = {
  /** Max 1 — the single highest-emphasis action. */
  primary?: ActionElement;
  /** Max 1 — typically Cancel. */
  secondary?: ActionElement;
  /** Max 1 — rendered far left; not counted toward the max of 2. */
  destructive?: ActionElement;
};

/**
 * FilterBar and CalendarToolbar `actions` slot. Max 2, `secondary` only — the
 * page header owns the page's one primary — size from the bar's `size`. No
 * destructive slot: a toolbar never carries a destructive action.
 */
export type ToolbarActions = {
  /** Max 2 — one element or a tuple of two. */
  secondary?: ActionPair;
};

interface Slots {
  primary?: ActionElement;
  secondary?: ActionPair;
  destructive?: ActionElement;
}

interface RenderOptions {
  /** Override the level's default size. */
  size?: ButtonSize;
  className?: string;
}

function withSize(node: ActionElement, size: ButtonSize): ActionElement {
  if (!isValidElement(node)) return node;
  if ((node.props as { size?: ButtonSize }).size !== undefined) return node;
  return cloneElement(node, { size } as Partial<{ size: ButtonSize }>);
}

/**
 * Internal shared renderer behind every container's action slots. Orders
 * destructive · secondary · primary, injects the level size into elements
 * without their own `size`, and — for levels whose destructive action lives in
 * the "⋯" overflow — appends it after the visible buttons so ButtonGroup rolls
 * it into the Menu. Returns `null` when no slot is filled.
 */
export function renderActionSlots(
  slots: Slots | undefined,
  level: ButtonGroupLevel,
  { size, className }: RenderOptions = {},
): ReactElement | null {
  if (!slots) return null;
  const rule = BUTTON_GROUP_LEVELS[level];
  const resolvedSize = size ?? rule.size;
  const sized = (node: ReactElement | undefined) => (node ? withSize(node, resolvedSize) : null);

  const secondary = slots.secondary == null ? [] : Children.toArray(slots.secondary as ReactElement | ReactElement[]);
  const secondaryEls = secondary.map((el) => (isValidElement(el) ? withSize(el, resolvedSize) : el));
  const primary = sized(slots.primary);
  const destructive = sized(slots.destructive);

  const visibleCount = secondaryEls.length + (primary ? 1 : 0);
  if (visibleCount === 0 && !destructive) return null;

  if (rule.destructive === 'overflow') {
    return (
      <ButtonGroup level={level} align="end" size={size} maxVisible={visibleCount} className={className}>
        {secondaryEls}
        {primary}
        {destructive}
      </ButtonGroup>
    );
  }

  return (
    <ButtonGroup level={level} align="end" size={size} maxVisible={Infinity} className={className}>
      {destructive}
      {secondaryEls}
      {primary}
    </ButtonGroup>
  );
}
