'use client';

import {
  Children,
  Fragment,
  cloneElement,
  isValidElement,
  useEffect,
  useState,
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
} from 'react';
import { bdsClass } from '../../utils';
import { Button, type ButtonSize } from '../Button';
import {
  BUTTON_ICON_ONLY_PURPOSES,
  BUTTON_ICON_PURPOSES,
  useButtonIconPurposes,
  type ButtonIconOnlyPurpose,
  type ButtonIconPurpose,
} from '../Button/icon-purposes';
import { Icon } from '../Icon';
import { Menu, type MenuItemData } from '../Menu';
import { BUTTON_GROUP_LEVELS, type ButtonGroupLevel } from './levels';
import './ButtonGroup.css';

export { BUTTON_GROUP_LEVELS, type ButtonGroupLevel };

/** Most buttons a horizontal group shows before the rest roll into an overflow Menu. */
export const BUTTON_GROUP_MAX_VISIBLE = 3;

interface GroupChildProps {
  size?: ButtonSize;
  variant?: string;
  icon?: ReactNode;
  iconBefore?: ReactNode;
  iconPurpose?: string;
  label?: string;
  children?: ReactNode;
  href?: string;
  disabled?: boolean;
  onClick?: () => void;
}

/** Flatten fragments one level so `<>…</>` children count as individual buttons. */
export function flattenChildren(children: ReactNode): ReactNode[] {
  return Children.toArray(children).flatMap((child) =>
    isValidElement(child) && child.type === Fragment
      ? flattenChildren((child.props as { children?: ReactNode }).children)
      : [child],
  );
}

/** Like `flattenChildren`, but also looks inside nested ButtonGroups (dev-only level checks). */
function flattenDeep(children: ReactNode): ReactNode[] {
  return flattenChildren(children).flatMap((child) =>
    isValidElement(child) && child.type === ButtonGroup
      ? flattenDeep((child.props as { children?: ReactNode }).children)
      : [child],
  );
}

/**
 * Development-only level checks: messages for a non-destructive count over the
 * level's max and for any `ghost` child. Looks through fragments and nested
 * ButtonGroups. Internal — exported for tests, not from the package index.
 */
export function levelViolations(children: ReactNode, level: ButtonGroupLevel): string[] {
  const all = flattenDeep(children);
  const count = all.filter((c) => !isDestructive(c)).length;
  const rule: { max: number; folds?: boolean } = BUTTON_GROUP_LEVELS[level];
  const max = rule.max;
  const messages: string[] = [];
  if (count > max && !rule.folds) {
    messages.push(`ButtonGroup: ${count} buttons in a "${level}" group; the max is ${max} (destructive not counted).`);
  }
  if (all.some((c) => isValidElement(c) && (c.props as GroupChildProps).variant === 'ghost')) {
    messages.push(`ButtonGroup: "${level}" group has a ghost button; ghost is not allowed in a button group — use secondary.`);
  }
  return messages;
}

export function isDestructive(child: ReactNode): boolean {
  if (!isValidElement(child)) return false;
  const variant = (child.props as GroupChildProps).variant;
  return typeof variant === 'string' && variant.startsWith('negative');
}

function textOf(node: ReactNode): string {
  return Children.toArray(node)
    .map((n) => (typeof n === 'string' || typeof n === 'number' ? String(n) : ''))
    .join('')
    .trim();
}

function isIconOnly(child: ReactNode): boolean {
  if (!isValidElement(child)) return false;
  const props = child.props as GroupChildProps;
  return (props.icon != null || props.iconPurpose != null) && props.children == null;
}

/**
 * The glyph an overflow menu item shows for a child's `iconPurpose`: an
 * icon-only purpose always (ungated), a text purpose only when the theme
 * allows it — the same rule the Button itself follows (#3623).
 */
function purposeIcon(props: GroupChildProps, allowed: readonly ButtonIconPurpose[]): ReactNode {
  const purpose = props.iconPurpose;
  if (purpose == null) return undefined;
  if (props.children == null) {
    const glyph = BUTTON_ICON_ONLY_PURPOSES[purpose as ButtonIconOnlyPurpose];
    return glyph ? <Icon icon={glyph} /> : undefined;
  }
  const entry = BUTTON_ICON_PURPOSES[purpose as ButtonIconPurpose];
  return entry && allowed.includes(purpose as ButtonIconPurpose) ? <Icon icon={entry.icon} /> : undefined;
}

/** One overflowed child as a Menu item. Internal — exported for tests, not from the package index. */
export function toMenuItem(
  child: ReactNode,
  index: number,
  allowed: readonly ButtonIconPurpose[],
): MenuItemData | null {
  if (!isValidElement(child)) return null;
  const props = child.props as GroupChildProps;
  const label = props.label ?? textOf(props.children);
  if (!label) return null;
  const { href, onClick } = props;
  return {
    id: `overflow-${index}`,
    label,
    icon: purposeIcon(props, allowed) ?? props.icon ?? props.iconBefore,
    disabled: props.disabled,
    onClick: href && !onClick ? () => window.location.assign(href) : onClick,
  };
}

export type ButtonGroupOrientation = 'horizontal' | 'vertical';
export type ButtonGroupAlign = 'start' | 'center' | 'end' | 'between';

export interface ButtonGroupProps extends HTMLAttributes<HTMLDivElement> {
  /** `Button` (or `IconButton`) elements to group. */
  children: ReactNode;
  /** Stack direction. Default `horizontal`. */
  orientation?: ButtonGroupOrientation;
  /**
   * Horizontal alignment of the group's children when not `fullWidth`.
   * Replaces the prior manual `justify-content` patterns for action rows.
   * In normal flow the group spans its container (block-level flex), so
   * alignment is visible; as a flex item (e.g. a PageHeader actions slot)
   * it shrink-wraps and the parent controls placement.
   * - `start` (default) — left-aligned
   * - `center` — centered
   * - `end` — right-aligned (canonical for modal / sheet action rows: primary far right, secondary to its left)
   * - `between` — first child left, last child right (`justify-content: space-between`; always full-row)
   */
  align?: ButtonGroupAlign;
  /** When true, buttons stretch to fill the container equally */
  fullWidth?: boolean;
  /**
   * Size applied to every child that does not set its own `size` (an explicit
   * child `size` wins), so text and icon buttons in one group share one height.
   */
  size?: ButtonSize;
  /**
   * Container level this group sits in (`page`, `section`, `card`, `prompt`, `footer`, `toolbar`) — see
   * {@link BUTTON_GROUP_LEVELS}. Sets the default `size` (an explicit `size`
   * still wins). In development, logs a `console.error` when the non-destructive
   * button count exceeds the level's max or any child is `variant="ghost"`.
   * Nested ButtonGroups are counted.
   */
  level?: ButtonGroupLevel;
  /**
   * Most buttons a horizontal group shows before the rest roll into an
   * overflow Menu. Default 3 (the primary included). Not applied to vertical
   * groups. Pass `Infinity` to disable.
   */
  maxVisible?: number;
}

/**
 * ButtonGroup — groups related Button (or IconButton) components into
 * a single visual unit with consistent spacing and alignment.
 *
 * `align` replaces the prior manual `justify-content` flex patterns
 * for action rows. For mutually-exclusive option toolbars (Day / Week
 * / Month) use [`SegmentedControl`](../SegmentedControl) instead — its
 * shared-border treatment is the canonical home for that pattern.
 *
 * @example
 * ```tsx
 * // Default form-footer action set (1 primary + 2 secondary)
 * <ButtonGroup>
 *   <Button variant="primary">Save</Button>
 *   <Button variant="outline">Preview</Button>
 *   <Button variant="secondary">Cancel</Button>
 * </ButtonGroup>
 *
 * // Modal / sheet action row — primary far right, secondary to its left
 * <ButtonGroup align="end">
 *   <Button variant="secondary">Cancel</Button>
 *   <Button variant="primary">Save</Button>
 * </ButtonGroup>
 *
 * // Icon toolbar — a 4th and later button rolls into a [⋯] Menu
 * <ButtonGroup size="sm">
 *   <Button iconPurpose="edit" label="Edit" variant="secondary" />
 *   <Button iconPurpose="copy" label="Copy" variant="secondary" />
 *   <Button iconPurpose="view" label="View" variant="secondary" />
 *   <Button iconPurpose="delete" label="Delete" variant="negative" />
 * </ButtonGroup>
 * ```
 *
 * @summary Group related Buttons (orientation + align + fullWidth)
 */
export function ButtonGroup({
  children,
  orientation = 'horizontal',
  align = 'start',
  fullWidth = false,
  size: sizeProp,
  level,
  maxVisible = BUTTON_GROUP_MAX_VISIBLE,
  className,
  ...props
}: ButtonGroupProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const allowedPurposes = useButtonIconPurposes();
  const size = sizeProp ?? (level ? BUTTON_GROUP_LEVELS[level].size : undefined);
  const all = flattenChildren(children);
  const canOverflow = orientation === 'horizontal' && all.length > maxVisible;
  const visible = canOverflow ? all.slice(0, maxVisible) : all;
  const overflowing = canOverflow ? all.slice(maxVisible) : [];

  const primaryCount = visible.filter(
    (c) => isValidElement(c) && (c.props as GroupChildProps).variant === 'primary',
  ).length;
  useEffect(() => {
    if (primaryCount > 1 && process.env.NODE_ENV !== 'production') {
      console.warn(`ButtonGroup: ${primaryCount} primary buttons in one group; use one primary per group.`);
    }
  }, [primaryCount]);

  const violations = level && process.env.NODE_ENV !== 'production' ? levelViolations(children, level) : [];
  const violationKey = violations.join('\n');
  useEffect(() => {
    if (violationKey) violationKey.split('\n').forEach((m) => console.error(m));
  }, [violationKey]);

  const withSize = (node: ReactNode): ReactNode => {
    if (size === undefined || !isValidElement(node)) return node;
    if ((node.props as GroupChildProps).size !== undefined) return node;
    return cloneElement(node as ReactElement<GroupChildProps>, { size });
  };

  const items = overflowing
    .map((c, i) => toMenuItem(c, i, allowedPurposes))
    .filter((item): item is MenuItemData => item !== null)
    .map((item) => ({
      ...item,
      onClick: () => {
        setMenuOpen(false);
        item.onClick?.();
      },
    }));
  const iconGroup =
    (level !== undefined && BUTTON_GROUP_LEVELS[level].destructive === 'overflow') ||
    (visible.length > 0 && visible.every(isIconOnly));
  const triggerSize =
    size ??
    ((visible.find((c) => isValidElement(c) && (c.props as GroupChildProps).size) as ReactElement<GroupChildProps> | undefined)
      ?.props.size) ??
    'md';

  const classes = bdsClass(
    'bds-button-group',
    orientation === 'vertical' && 'bds-button-group--orientation-vertical',
    `bds-button-group--align-${align}`,
    fullWidth && 'bds-button-group--full-width',
    className
  );

  return (
    <div className={classes} role="group" {...props}>
      {visible.map(withSize)}
      {items.length > 0 && (
        <div className="bds-button-group__overflow">
          {iconGroup ? (
            <Button
              variant="secondary"
              size={triggerSize}
              iconPurpose="more"
              label="More actions"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((o) => !o)}
            />
          ) : (
            <Button
              variant="secondary"
              size={triggerSize}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((o) => !o)}
            >
              View More
            </Button>
          )}
          <Menu
            className="bds-button-group__menu"
            isOpen={menuOpen}
            onClose={() => setMenuOpen(false)}
            items={items}
          />
        </div>
      )}
    </div>
  );
}

export default ButtonGroup;
