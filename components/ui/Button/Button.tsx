import {
  forwardRef,
  type AnchorHTMLAttributes,
  type ComponentPropsWithRef,
  type ButtonHTMLAttributes,
  type JSXElementConstructor,
  type ReactNode,
  type Ref,
} from 'react';
import { bdsClass, resolveRetiredProp, resolveRetiredValue } from '../../utils';
import { Icon } from '../Icon';
import {
  BUTTON_ICON_ONLY_PURPOSES,
  BUTTON_ICON_PURPOSES,
  warnDisallowedPurpose,
  useButtonIconPurposes,
  type ButtonIconOnlyPurpose,
  type ButtonIconPurpose,
} from './icon-purposes';
import './Button.css';

/**
 * Button style — one curated list (ADR-033 § Amendments, #3275).
 *
 * - `primary`          — Main CTA (brand fill)
 * - `secondary`        — Subtle (surface fill)
 * - `outline`          — Brand border, no fill
 * - `ghost`            — No fill, no border
 * - `inverse`          — Dark fill for dark-theme surfaces (flips with theme)
 * - `on-color`         — White fill for brand-coloured surfaces (does not flip)
 * - `negative`         — Destructive action (system red fill)
 * - `negative-outline` — Destructive action, outline style
 * - `negative-ghost`   — Destructive action, ghost style
 * - `positive`         — Confirming action (system green fill)
 *
 * A Button is a short list of designed styles, not a cross-product of axes, so
 * every style that ships is a value here and nothing else exists.
 *
 * Retired spellings (honoured at runtime for one minor, then removed; the type
 * rejects them at once): `destructive` / `danger` → `negative`;
 * `danger-outline` → `negative-outline`; `danger-ghost` → `negative-ghost`.
 *
 * `selected` is NOT a variant — it is a boolean state prop. Pass
 * `selected={true}` alongside any variant to render the selected modifier.
 */
export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'inverse'
  | 'on-color'
  | 'negative'
  | 'negative-outline'
  | 'negative-ghost'
  | 'positive';

const RETIRED_VARIANTS: Record<string, ButtonVariant> = {
  destructive: 'negative',
  danger: 'negative',
  'danger-outline': 'negative-outline',
  'danger-ghost': 'negative-ghost',
};

/** Button sizes — shared across text and icon-only modes. */
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

// ─── Shared styling props ──────────────────────────────────────────

interface StyleProps {
  /** Style of the button. Default `primary`. */
  variant?: ButtonVariant;
  /** Size of the button */
  size?: ButtonSize;
  /** Stretch to fill container width */
  fullWidth?: boolean;
  /** Loading state — spinner replaces content, click blocked, width preserved */
  loading?: boolean;
  /**
   * Selected state — modifier layered on top of `variant`. Use for active filters / segmented control.
   * When defined, a `<button>` also sets `aria-pressed` so it reads as a toggle; leave `undefined`
   * (the default) for an ordinary action button. Anchors keep the class only — `aria-pressed` is
   * not valid on a link. For a pick-one / pick-many group, use `RadioGroup` / `CheckboxGroup`.
   */
  selected?: boolean;
  className?: string;
}

// ─── Content discrimination (text vs icon-only) ────────────────────

interface TextContentProps {
  /** Button label content (required for text buttons). */
  children: ReactNode;
  /**
   * Why this button carries an icon — a fixed purpose (`edit`, `delete`, `add`,
   * `upload`, `download`, `previous`, `next`, `menu`), each tied to one glyph and
   * side. The theme decides which purposes it allows (ThemeProvider's
   * `buttonIconPurposes`; Brik allows only external link). A purpose the theme
   * does not allow renders the label only and warns in development. A link that
   * leaves the app uses `external` instead.
   */
  iconPurpose?: Exclude<ButtonIconPurpose, 'external'>;
  icon?: never;
  /** Optional accessible label. Defaults to the button's text content. */
  label?: string;
}

interface IconOnlyContentProps {
  /**
   * Why this icon-only button exists — a fixed purpose (`view`, `edit`,
   * `delete`, `close`, `more`, `previous`, `next`, `move-up`, …), each tied to
   * one glyph (#3623). Not gated by the theme's allow-list: the glyph is the
   * button's only visible content.
   */
  iconPurpose: ButtonIconOnlyPurpose;
  /** Required accessible label — announced by screen readers. */
  label: string;
  children?: never;
  icon?: never;
}

/**
 * Retired: `iconBefore` / `iconAfter` (#3602) and icon-only `icon` (#3623) took
 * any node. Removed from the public type so the compiler rejects them at once;
 * still honoured at runtime for one minor (a value from a CMS field or an `as`
 * cast is invisible to the compiler), with a once-only warning.
 */
interface RetiredIconProps {
  iconBefore?: ReactNode;
  iconAfter?: ReactNode;
  icon?: ReactNode;
}

type ContentProps = TextContentProps | IconOnlyContentProps;

// ─── Element discrimination (button vs anchor) ─────────────────────

type StyleAndContentKeys =
  | keyof StyleProps
  | keyof TextContentProps
  | keyof IconOnlyContentProps;

type AnchorLinkProps = ComponentPropsWithRef<'a'> & { href: string };

type AnchorElementProps = {
  href: string;
  /**
   * Render the link with a router component (e.g. `next/link`'s `Link`)
   * instead of a plain `<a>`, so navigation stays client-side. Receives the
   * same `href`, `className`, `ref`, and aria props the `<a>` would. Ignored
   * unless `href` is set.
   */
  linkComponent?: JSXElementConstructor<AnchorLinkProps>;
  /**
   * Link leaves the app. Renders `ph:arrow-up-right` after the label (text
   * buttons) when the theme allows the `external` icon purpose (Brik does), and
   * sets `target="_blank"` + `rel="noopener noreferrer"`. Same contract as
   * `TextLink`'s `external`.
   */
  external?: boolean;
} & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | StyleAndContentKeys>;

type ButtonElementProps = { href?: undefined; linkComponent?: never; external?: never } & Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  StyleAndContentKeys
>;

type ElementProps = AnchorElementProps | ButtonElementProps;

// ─── Public props type ─────────────────────────────────────────────

export type ButtonProps = StyleProps & ContentProps & ElementProps;

type ButtonRef = HTMLButtonElement | HTMLAnchorElement;

/**
 * Icon-only = no children, and either an icon-only purpose or the retired
 * `icon` node. A text purpose with children stays a text button.
 */
function isIconOnly(props: ContentProps): props is IconOnlyContentProps {
  const p = props as ContentProps & RetiredIconProps;
  if (p.icon !== undefined) return true;
  return p.children === undefined && p.iconPurpose !== undefined;
}

/** The most words a Button label holds (#3603). The verb-first half of the rule is a review check. */
const BUTTON_LABEL_MAX_WORDS = 2;
const warnedLabels = new Set<string>();

/**
 * Development-only: a string label over {@link BUTTON_LABEL_MAX_WORDS} words
 * logs one warning per distinct label. Production renders unchanged.
 */
export function warnLongLabel(label: unknown): void {
  if (process.env.NODE_ENV === 'production') return;
  if (typeof label !== 'string') return;
  const text = label.trim();
  if (text.split(/\s+/).length <= BUTTON_LABEL_MAX_WORDS || warnedLabels.has(text)) return;
  warnedLabels.add(text);
  console.warn(
    `[BDS Button] label "${text}" is over ${BUTTON_LABEL_MAX_WORDS} words. Use at most 2 words, verb first ("View", "Edit", "Add Contact").`,
  );
}

function isAnchor(props: ElementProps): props is AnchorElementProps {
  return typeof (props as AnchorElementProps).href === 'string';
}

/**
 * Shared class composer for Button (text and icon-only modes).
 *
 * Text mode:  `bds-button bds-button--variant-{variant} bds-button--size-{size}` (+ modifiers)
 * Icon mode:  `bds-button bds-icon-button bds-button--variant-{variant} bds-icon-button--size-{size}` (+ modifiers)
 *
 * Exported for tests and downstream micro-components that need exact class
 * parity (e.g. theming wrappers). Most callers should render `<Button>` directly.
 */
export function composeButtonClasses({
  variant,
  size = 'md',
  fullWidth = false,
  loading = false,
  selected,
  iconOnly = false,
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  loading?: boolean;
  selected?: boolean;
  iconOnly?: boolean;
  className?: string;
}): string {
  return bdsClass(
    'bds-button',
    iconOnly && 'bds-icon-button',
    `bds-button--variant-${resolveRetiredValue('Button', 'variant', variant, RETIRED_VARIANTS) ?? 'primary'}`,
    iconOnly ? `bds-icon-button--size-${size}` : `bds-button--size-${size}`,
    fullWidth && 'bds-button--full-width',
    loading && 'bds-button--loading',
    selected && 'bds-button--selected',
    className,
  );
}

/**
 * Button — unified action component covering text, icon-only, button-native,
 * and anchor-native renderings.
 *
 * Modes (enforced at compile time via discriminated unions):
 * - **Text button**:   `<Button variant="primary">Save</Button>`
 * - **Text link**:     `<Button variant="outline" href="/docs">Read docs</Button>`
 * - **Icon-only**:     `<Button variant="secondary" iconPurpose="close" label="Close" />`
 * - **Icon link**:     `<Button variant="secondary" iconPurpose="view" label="Open" href="/x" />`
 * - **Router link**:   `<Button href="/x" linkComponent={Link}>Open</Button>` (e.g. `next/link`)
 *
 * Style: one `variant` from a curated list — e.g.
 * `<Button variant="negative-ghost">Remove</Button>`.
 *
 * State props (combine with any variant):
 * - `selected`  — active state modifier on top of variant; on a `<button>` it also sets `aria-pressed` when defined
 * - `disabled`  — non-interactive (button mode only — anchors lack native disabled)
 * - `loading`   — spinner replaces content, click blocked, width preserved
 * - `fullWidth` — stretches to container
 *
 * Icon-only mode REQUIRES `label` for screen readers — enforced by TS.
 * `iconPurpose` takes a text purpose on a text button (gated by the theme's
 * allow-list) or an icon-only purpose on an icon-only button (not gated).
 * `iconBefore` / `iconAfter` (#3602) and icon-only `icon` (#3623) are retired.
 *
 * @example
 * ```tsx
 * <Button variant="primary" size="lg">Get started</Button>
 * <Button variant="secondary" iconPurpose="close" label="Close" />
 * <Button variant="outline" href="/docs">Read docs</Button>
 * <Button variant="outline" selected>Active filter</Button>
 * ```
 *
 * @summary Unified action component (text / icon / link modes)
 */
export const Button = forwardRef<ButtonRef, ButtonProps>(function Button(props, ref) {
  const {
    variant,
    size = 'md',
    fullWidth = false,
    loading = false,
    selected,
    className,
    ...rest
  } = props;

  const allowedPurposes = useButtonIconPurposes();
  const iconOnly = isIconOnly(rest as ContentProps);
  if (!iconOnly) warnLongLabel((rest as TextContentProps).children);
  const classes = composeButtonClasses({
    variant,
    size,
    fullWidth,
    loading,
    selected,
    iconOnly,
    className,
  });

  // The purpose glyph, on its side — or nothing, with a dev warning, when the
  // theme does not allow it. `external` is the anchor prop, not `iconPurpose`.
  const purposes: ButtonIconPurpose[] = [];
  if (!iconOnly) {
    const { iconPurpose } = rest as TextContentProps;
    if (iconPurpose) purposes.push(iconPurpose);
    if ((rest as AnchorElementProps).external) purposes.push('external');
  }
  const purposeNodes = { before: [] as ReactNode[], after: [] as ReactNode[] };
  for (const purpose of purposes) {
    if (!allowedPurposes.includes(purpose)) {
      warnDisallowedPurpose(purpose);
      continue;
    }
    const { icon, side } = BUTTON_ICON_PURPOSES[purpose];
    purposeNodes[side].push(
      <Icon
        key={purpose}
        icon={icon}
        // `external` keeps the unweighted glyph it has always rendered (TextLink's
        // external is the same), so allowing it is not a visible change.
        weight={purpose === 'external' ? 'outline' : undefined}
        aria-hidden="true"
      />,
    );
  }
  const purposeBefore = purposeNodes.before;
  const purposeAfter = purposeNodes.after;

  // Icon-only: the purpose glyph, ungated. A retired `icon` node still renders
  // for one minor, with a warning; a purpose wins when both are set.
  const iconOnlyPurpose = iconOnly ? (rest as IconOnlyContentProps).iconPurpose : undefined;
  const contentNode = iconOnly ? (
    <span
      className={bdsClass('bds-icon-button__icon', loading && 'bds-button__content--hidden')}
      aria-hidden="true"
    >
      {resolveRetiredProp<ReactNode>(
        'Button',
        'icon',
        'iconPurpose',
        (rest as RetiredIconProps).icon,
        iconOnlyPurpose ? <Icon icon={BUTTON_ICON_ONLY_PURPOSES[iconOnlyPurpose]} /> : undefined,
      )}
    </span>
  ) : (
    <span className={bdsClass('bds-button__content', loading && 'bds-button__content--hidden')}>
      {resolveRetiredProp<ReactNode>(
        'Button',
        'iconBefore',
        'iconPurpose',
        (rest as RetiredIconProps).iconBefore,
        undefined,
      )}
      {purposeBefore}
      {(rest as TextContentProps).children}
      {purposeAfter}
      {resolveRetiredProp<ReactNode>(
        'Button',
        'iconAfter',
        'iconPurpose',
        (rest as RetiredIconProps).iconAfter,
        undefined,
      )}
    </span>
  );

  const spinner = loading ? (
    <span className="bds-button__spinner" role="status" aria-label="Loading">
      <span className="bds-button__spinner-icon" />
    </span>
  ) : null;

  if (isAnchor(rest as ElementProps)) {
    const {
      href,
      label,
      linkComponent: LinkComponent = 'a',
      external,
      iconBefore: _ib,
      iconAfter: _ia,
      iconPurpose: _ip,
      icon: _ic,
      children: _ch,
      ...anchorProps
    } = rest as AnchorElementProps & TextContentProps & IconOnlyContentProps & RetiredIconProps;
    return (
      <LinkComponent
        ref={ref as Ref<HTMLAnchorElement>}
        href={href}
        className={classes}
        aria-label={iconOnly ? label : label || undefined}
        aria-busy={loading || undefined}
        {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
        {...anchorProps}
      >
        {contentNode}
        {spinner}
      </LinkComponent>
    );
  }

  const {
    label,
    disabled,
    iconBefore: _ib,
    iconAfter: _ia,
    iconPurpose: _ip,
    icon: _ic,
    children: _ch,
    ...buttonProps
  } = rest as ButtonElementProps & TextContentProps & IconOnlyContentProps & RetiredIconProps;
  const isDisabled = disabled || loading;
  return (
    <button
      ref={ref as Ref<HTMLButtonElement>}
      className={classes}
      disabled={isDisabled}
      aria-label={iconOnly ? label : label || undefined}
      aria-busy={loading || undefined}
      aria-pressed={selected}
      {...buttonProps}
    >
      {contentNode}
      {spinner}
    </button>
  );
});

Button.displayName = 'Button';

export default Button;
