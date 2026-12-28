import { type HTMLAttributes, type ReactNode } from 'react';
import { bdsClass, resolveRetiredProp, resolveRetiredValue } from '../../utils';
import { Avatar, type AvatarStatus } from '../Avatar';
import { Image } from '../Image';
import { Logo, type LogoProps } from '../Logo';
import { Stat, type StatProps } from '../Stat';
import { Dot, type DotTone } from '../Dot';
import { Button } from '../Button';
import { ButtonGroup } from '../ButtonGroup';
import { renderActionSlots, type SectionActions } from '../ButtonGroup/actionSlots';
import { DateTime } from '../DateTime';
import { Icon } from '../Icon';
import type { ServiceLine } from '../ServiceTag/service-config';
import './Card.css';

export type CardVariant = 'outlined' | 'brand' | 'elevated' | 'raised' | 'borderless' | 'filled';
/** Class for a variant: every member carries its axis prefix (ADR-033 § 4). */
function cardVariantClass(variant: CardVariant): string {
  return `bds-card--variant-${variant}`;
}
export type CardPadding = 'none' | 'sm' | 'md' | 'lg';
/**
 * Card layout arrangement (ADR-038) — the flat, anatomy-driven interface. One
 * `Card`, one slot set, five arrangements:
 *
 * - `stack` — vertical: optional top `media`, then `overline` / `title` /
 *   `children` (body) / `action`. The malleable `CardGrid` cell.
 * - `row` — horizontal: `media` on the left, the same text column on the right.
 * - `metric` — compact stat: `overline` as the label above a large `title`
 *   value, optional `media` glyph, `detail` line, `trend` delta,
 *   `supplementary` slot (e.g. a `Sparkline`), `description`, and `action`.
 * - `control` — horizontal settings/integration row: leading `media` (logo) +
 *   `title` / `description` on the left, `connectionStatus` + `action` on the
 *   right, vertically centred.
 * - `pricing` — vertical pricing tier: optional top `media`, `badge` + `title`
 *   header, a `price` / `period` block, `children` body, a divider, the
 *   `features` checklist, and a bottom `action`. `price`, `period` and
 *   `features` are the layout's own slots — the pricing anatomy is the reason
 *   it is a layout rather than a `stack` recipe (ADR-038 § Amendment 2026-09-18).
 *
 * A Card with no `layout` is the default flexible content card (compose
 * `<CardTitle>` / `<CardDescription>` / `<CardFooter>` in `children`).
 *
 * **Deprecated: `layout="metric"`** — use `<Metric>` from Charts. It stays
 * working, unchanged, until consumers migrate. (No `@deprecated` tag on this
 * type: it would strike through the four live layouts too.)
 */
export type CardLayout = 'stack' | 'row' | 'metric' | 'control' | 'pricing';
/** Heading level for a card's title — decouples document outline from the token-driven visual size. */
export type CardHeadingLevel = 'h2' | 'h3' | 'h4';
/**
 * Service-line surface tint for the default card and the `stack`/`row`/`pricing`
 * layouts. Maps to the
 * canonical `--surface-service-{line}-light` tint surface token — never an
 * invented name. Excludes the deprecated `service` alias of `ServiceLine`;
 * pass `back-office`.
 */
export type CardServiceLine = Exclude<ServiceLine, 'service'>;
export type CardControlActionAlign = 'center' | 'top';
/**
 * Connection-status state for the `control` layout integration card.
 * Maps to canonical semantic token pairs:
 * - `not-configured` → `--bds-text-muted` / `--background-status-neutral` (neutral/unconfigured)
 * - `connected`      → `--bds-text-positive` / `--bds-background-positive`
 * - `synced`         → `--bds-text-positive` / `--bds-background-positive`
 * - `failed`         → `--bds-text-negative` / `--bds-background-negative`
 * - `disabled`       → `--bds-text-muted` / neutral dot (Brik switched the source off)
 *
 * Retired spellings (`linked`, `syncing`, `negative`) are still honoured for one
 * minor via `RETIRED_CONNECTION_STATUS`.
 */
export type CardControlConnectionStatus =
  | 'not-configured'
  | 'connected'
  | 'synced'
  | 'failed'
  | 'disabled';

const RETIRED_CONNECTION_STATUS: Record<string, CardControlConnectionStatus> = {
  linked: 'connected',
  syncing: 'connected',
  negative: 'failed',
};

/** What the control-card stamp records — selects its label. */
export type CardControlStampKind = 'connected' | 'synced' | 'failed' | 'disabled';

/** `negative` was a valence word in a lifecycle union (ADR-033:131); honoured for one minor. */
const RETIRED_STAMP_KIND: Record<string, CardControlStampKind> = {
  negative: 'failed',
};

/**
 * Typed "who did what, when" stamp beneath the control-card status. Replaces
 * the free-form `lastSynced` string. `at` is an ISO 8601 timestamp, rendered
 * through `DateTime` (relative, exact time on hover).
 */
export interface CardControlStamp {
  kind: CardControlStampKind;
  /** ISO 8601 timestamp. */
  at: string;
  /** Who performed it — a person or `Brik`. Omit for system events. */
  actor?: string;
}

const STAMP_LABELS: Record<CardControlStampKind, string> = {
  connected: 'Connected',
  synced:    'Last synced',
  failed:    'Failed',
  disabled:  'Disabled',
};
/**
 * Image-column width for the `row` layout. Named values resolve to fixed
 * percentages (`sm` 25%, `md` 35%, `lg` 50%); pass a CSS length /
 * percentage string to override (e.g. `"40%"`, `"320px"`).
 */
export type CardDisplayRowImageWidth = 'sm' | 'md' | 'lg' | (string & {});

/**
 * Media treatment for the `stack` layout — how the top `media` slot relates to
 * the card edge.
 *
 * - `flush` (default) — the media bleeds to the card edge and only the text
 *   body carries the `--bds-padding-lg` inset. The blog/story/product-grid look.
 * - `inset` — the media AND the text body are framed together inside a single
 *   `--bds-padding-huge` inset, with `--bds-gap-xl` separating image from text. The
 *   service-card "card-vertical" look. Replaces the site-local
 *   `.service-card--inset` override so the treatment lives on the primitive,
 *   not per-consumer CSS.
 */
export type CardMediaTreatment = 'flush' | 'inset';

/**
 * Inset padding scale for the `stack` layout when `mediaTreatment="inset"` — a
 * step of the semantic `--padding-*` scale, not a new token. Picks how thick the
 * shared media+body frame is; the matching `--gap-*` step separates image from
 * text.
 *
 * - `huge` (default) — `--bds-padding-huge` (48px) + `--bds-gap-xl`. The service-card
 *   "card-vertical" look. Unchanged from before this prop existed.
 * - `lg` — `--bds-padding-lg` (24px) + `--bds-gap-lg`. The tighter image-top card.
 *
 * Orthogonal to per-brand density: a client that wants everything tighter sets
 * the `data-mode-spacing` mode, which re-values these tokens globally — this
 * prop is a per-instance choice, not a per-brand one. Ignored for `flush`.
 */
export type CardInsetPadding = 'lg' | 'huge';

/**
 * Size for the default Card's leading `media` slot — a square on the shared
 * media scale (`sm` 32px, `md` 40px, `lg` 48px, `xl` 64px) so an avatar, a 1:1
 * image, and a bundled `Logo` all read at the same footprint. Default `md`.
 *
 * Its own union rather than `AvatarSize`: the media slot is shared with `Logo`
 * (`LogoSize`, no `xs`), and `Avatar`'s `xs` (24px) is for dense inline
 * affordances outside cards. Keeping this at `sm`–`xl` preserves the shared
 * footprint and avoids leaking `xs` into the `Logo` path.
 */
export type CardMediaSize = 'sm' | 'md' | 'lg' | 'xl';
export type CardMediaImageFit = 'contain' | 'cover';

/** Avatar shape for the default Card's leading `media` slot. Mirrors `Avatar`. */
export interface CardAvatarMedia {
  /** Avatar image URL. Falls back to initials from `name` when absent. */
  src?: string;
  /** Accessible alt text for the avatar image. */
  alt?: string;
  /** Name used for the initials fallback when no image loads. */
  name?: string;
  /** Square size on the `Avatar` scale (default `md`). */
  size?: CardMediaSize;
  /** Presence indicator on the avatar. */
  status?: AvatarStatus;
}

/** 1:1 image shape for the default Card's leading `media` slot. Mirrors `Image`. */
export interface CardImageMedia {
  /** Image URL. */
  src: string;
  /** Accessible alt text — required. */
  alt: string;
  /** Square size on the `Avatar` scale (default `md`). */
  size?: CardMediaSize;
  /** Fit inside the square — `contain` for logos (no crop), `cover` for photos. Default `contain`. */
  fit?: CardMediaImageFit;
}

/**
 * Bundled brand-logo shape for the default Card's leading `media` slot — a
 * `Logo` referenced by set + name (a credit-card / integration / client mark),
 * rendered full-color and contained in the square. Use for integration cards
 * and payment rows; for a per-tenant uploaded client logo, use `image` with a
 * `src` instead. `set` constrains the allowed `name`. Mirrors `Logo`.
 */
export type CardLogoMedia = Pick<LogoProps, 'set' | 'name'> & {
  /** Square size on the `Avatar` scale (default `md`). */
  size?: CardMediaSize;
  /** Accessible name override — defaults to the brand name. */
  label?: string;
  /** Render decoratively (`aria-hidden`) when adjacent text already names the brand. */
  decorative?: boolean;
};

/**
 * Leading media for the default Card — an `Avatar`, a square 1:1 `Image`, or a
 * bundled `Logo` on the left, with `children` stacked to the right. Provide
 * exactly one of `avatar` / `image` / `logo`.
 */
export type CardMedia =
  | { avatar: CardAvatarMedia; image?: never; logo?: never }
  | { image: CardImageMedia; avatar?: never; logo?: never }
  | { logo: CardLogoMedia; avatar?: never; image?: never };

interface CardBaseProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  /**
   * Optional class name applied to the root element.
   */
  className?: string;
}

interface CardDefaultProps extends CardBaseProps {
  /** Discriminant guard — the flat anatomy API uses `layout`; the default card omits it. */
  layout?: never;
  /**
   * Visual variant — outlined / brand / elevated / raised / borderless / filled
   * (default `outlined`). `filled` — neutral recessed panel: `--bds-surface-secondary`
   * fill with a `--bds-border-muted` border, for a grouping container inside a page. Use `borderless` for cards sitting on a colored
   * surface, where the border ring reads as visual noise. `raised` —
   * surface-primary fill, no border, with a `--bds-shadow-raised` drop shadow;
   * use for a focal/lone card or a grid cell that needs a lifted, contained
   * read (the shadow-casting counterpart to the now-flat `elevated`).
   */
  variant?: CardVariant;
  /** Padding scale (default `md`). */
  padding?: CardPadding;
  /** Render with hover affordance — adds cursor + interaction styles. */
  interactive?: boolean;
  /** Render as `<a>` instead of `<div>`. */
  href?: string;
  /**
   * Optional leading media — an `Avatar` or a square 1:1 `Image` on the left,
   * with `children` stacked to the right (the "media object" layout). Compose
   * `<CardTitle>` / `<CardDescription>` / `<CardFooter>` in `children` as
   * usual; they render in the content column. Omit for a plain vertical card.
   */
  media?: CardMedia;
  /** Service-line surface tint — a tint wash keyed to a service line. Sets only the surface; the `variant` border stays. */
  serviceLine?: CardServiceLine;
  /** Resolve `serviceLine` to the theme-flipping `-inverse` service surface (white in light, deep hue in dark) instead of the tint `-light` wash. Needs `serviceLine`. */
  serviceLineInverse?: boolean;
  /** Card content — composes `<CardTitle>`, `<CardDescription>`, `<CardFooter>`, etc. */
  children: ReactNode;
}

/**
 * Flat, anatomy-driven Card (ADR-038). Selected by passing `layout`; every slot
 * is optional and the same slot set serves all five arrangements. Storybook
 * infers one flat, honest prop set and an argless `<Card layout="stack" />` is a
 * valid empty card, not the empty-outlined-box the old `preset` union produced.
 */
interface CardAnatomyProps extends CardBaseProps {
  /** Arrangement — `stack` / `row` / `metric` / `control` / `pricing`. Selects this flat API. */
  layout: CardLayout;
  /**
   * Leading media — a `<Frame>`-wrapped `<Image>`, `<Avatar>`, `<Logo>`, or any
   * ReactNode. Top of the card in `stack`, left column in `row`, a leading glyph
   * (e.g. `<ServiceTag>`) beside the stat in `metric`, the logo in `control`.
   * Omit for a text-only card.
   */
  media?: ReactNode;
  /**
   * Eyebrow above the title — a `<ServiceTag>`, `<Tag>`, category, or date pill
   * in `stack`/`row`; the stat label in `metric`. Justified flex-start.
   */
  overline?: ReactNode;
  /**
   * Title. A heading (`titleAs`, default `h3`) in `stack`/`row`; the large stat
   * value in `metric`; the control label in `control`. Any ReactNode — no
   * numeric formatting is applied, so format the value before passing it.
   */
  title?: ReactNode;
  /** Heading element for `title` in `stack`/`row` — `h2` / `h3` / `h4`. Default `h3`. Ignored by `metric`/`control`. */
  titleAs?: CardHeadingLevel;
  /** Body content under the title (`stack`/`row`). Arbitrary ReactNode; the card owns only the column rhythm. */
  children?: ReactNode;
  /**
   * Trailing actions as slots — bottom-anchored in `stack`/`row`, inline-right in
   * `metric`/`control`. Max 1 `primary` + 1 `secondary` (or two `secondary`), size
   * `sm`; `destructive` goes in the "⋯" menu and is not counted. A third action is
   * a type error. In `control`, the status-owned Retry sits before these.
   */
  action?: SectionActions;
  /**
   * Overlay badge anchored to the media corner (`stack`); the header badge in `pricing`.
   * Retired on `control` — pass `status`; a `control` `badge` is moved to the right as `status`
   * for one minor version, with a dev warning.
   */
  badge?: ReactNode;
  /**
   * Trailing indicator (`stack`/`row`/`control`) — one `Badge` / `Tag` / `Dot`. An indicator goes
   * here, never in `action`. On `control` it sits on the right, before the CTA; it is not rendered
   * when `connectionStatus` or `toggle` is set. Renders nothing when omitted.
   */
  status?: ReactNode;
  /**
   * Trailing `ToggleSwitch` (`control` only) — the Switch type of the control card. Replaces
   * `status` and `action`; a control card carries one Switch, or a Badge and/or a CTA, never both.
   */
  toggle?: ReactNode;
  /** Short fact line under the body (`stack`/`row`) — a `DateTime` or one fact. Renders nothing when omitted. */
  meta?: ReactNode;
  /** Service-line surface tint (`stack`/`row`/`pricing`) — a tint wash keyed to a service line. Border/size unchanged. */
  serviceLine?: CardServiceLine;
  /** Resolve `serviceLine` to the theme-flipping `-inverse` service surface (white in light, deep hue in dark) instead of the tint `-light` wash. Needs `serviceLine`. */
  serviceLineInverse?: boolean;
  /** Surface treatment for a cell on a colored grid — `borderless` / `elevated` / `raised` (`stack`). */
  variant?: 'borderless' | 'elevated' | 'raised';
  /** Image column width for `row` — `sm` (25%) / `md` (35%, default) / `lg` (50%) / any CSS length. */
  imageWidth?: CardDisplayRowImageWidth;
  /** Media treatment for `stack` — `flush` (default, bleeds to edge) / `inset` (framed with the body). */
  mediaTreatment?: CardMediaTreatment;
  /** Inset padding scale when `mediaTreatment="inset"` (`stack`) — `huge` (default, 48px) / `lg` (24px). Ignored for `flush`. */
  insetPadding?: CardInsetPadding;
  /** Render the whole card as an `<a>` navigation target (`stack`/`row`). */
  href?: string;
  /** Helper text under the title (`control`) — the settings-row description; context under the value (`metric`), clamped to two lines. */
  description?: ReactNode;
  /** Trailing-block vertical alignment (`control` only) — `top` (default, level with the title) / `center`. */
  actionAlign?: CardControlActionAlign;
  /** Connection-status indicator (`control` only) — `not-configured` / `connected` / `synced` / `failed` / `disabled`. `disabled` mutes the card. */
  connectionStatus?: CardControlConnectionStatus;
  /** Typed stamp (kind, ISO timestamp, optional actor) below the status indicator (`control` only). Hidden for `not-configured`. */
  stamp?: CardControlStamp;
  /** Read-only source (`control` only) — replaces every action with one "Manage on profile" link to `manageHref`. */
  readOnly?: boolean;
  /** Destination of the read-only "Manage on profile" link (`control` only). */
  manageHref?: string;
  /** Renders the "Setup" button when `connectionStatus="not-configured"` (`control` only). */
  onSetup?: () => void;
  /** Renders "Retry" before `action` when `connectionStatus="failed"` (`control` only). */
  onRetry?: () => void;
  /** Renders "Enable" when `connectionStatus="disabled"` (`control` only). */
  onEnable?: () => void;
  /**
   * Secondary detail line below the value (`metric` only) — e.g. a price • frequency, a delta, a unit.
   * @deprecated Use `<Metric>` from Charts.
   */
  detail?: ReactNode;
  /**
   * Change against a prior period (`metric` only) — `{ direction, delta }`, an arrow plus the pre-formatted delta. Stat's `trend`.
   * @deprecated Use `<Metric>` from Charts.
   */
  trend?: StatProps['trend'];
  /**
   * Slot under the figure (`metric` only) — a `Sparkline`, ProgressBar or Meter. Stat's `supplementary`.
   * @deprecated Use `<Metric>` from Charts.
   */
  supplementary?: StatProps['supplementary'];
  /** Price display (`pricing` only) — e.g. `"$49"`, `"Free"`. Pre-formatted; the card applies no numeric formatting. */
  price?: ReactNode;
  /** Billing period rendered beside the price (`pricing` only) — e.g. `"/month"`, `"one-time"`. */
  period?: ReactNode;
  /** Included-feature checklist (`pricing` only). Each entry renders with a `ph:check` mark; omit or pass `[]` to drop the list and its divider. */
  features?: string[];
}

export type CardProps = CardDefaultProps | CardAnatomyProps;

/**
 * Card — flexible content container (ADR-038 flat anatomy API).
 *
 * - **Default** (no `layout`) — flexible content slot. Compose with
 *   `<CardTitle>`, `<CardDescription>`, `<CardFooter>` subcomponents.
 *   Visual variants: `outlined` (default) / `brand` / `elevated` / `raised` /
 *   `borderless` / `filled`.
 * - **`layout="stack"`** — vertical grid cell: top `media`, `overline`,
 *   `title`, body `children`, bottom-anchored `action`.
 * - **`layout="row"`** — horizontal cell: `media` left, text column right.
 * - **`layout="metric"`** — compact stat: `overline` label, large `title`
 *   value, optional `media` glyph + `detail` line + `trend` + `supplementary` +
 *   `description` + `action`.
 * - **`layout="control"`** — settings/integration row: one leading `media`
 *   mark (icon-only `Tag`, `Avatar` or `Logo`) + `title` / `description`; on the
 *   right one `toggle`, or a `status` Badge and/or an `action` CTA (badge first),
 *   or the `connectionStatus` lifecycle.
 *
 * @example Default
 * ```tsx
 * <Card variant="elevated" padding="lg">
 *   <CardTitle>Quarterly report</CardTitle>
 *   <CardDescription>Summary of Q1 performance.</CardDescription>
 *   <CardFooter><Button>View</Button></CardFooter>
 * </Card>
 * ```
 *
 * @example Default with leading media (avatar / 1:1 image on the left)
 * ```tsx
 * <Card media={{ avatar: { src: u.avatar, name: u.name, status: 'online' } }}>
 *   <CardTitle as="h4">{u.name}</CardTitle>
 *   <CardDescription>{u.email}</CardDescription>
 * </Card>
 * ```
 *
 * @example Control layout — integration card with logo + connection status
 * ```tsx
 * <Card
 *   layout="control"
 *   title="Google Analytics"
 *   description="Pull session and conversion data into your dashboard."
 *   media={<Avatar src="/logos/google-analytics.png" alt="Google Analytics" size="sm" />}
 *   connectionStatus="synced"
 *   stamp={{ kind: 'synced', at: '2026-11-06T20:30:00Z' }}
 *   action={<Button variant="outline" size="sm">Configure</Button>}
 * />
 * ```
 *
 * @example Metric layout
 * ```tsx
 * <Card layout="metric" overline="Total revenue" title="$48,250.75"
 *   action={<LinkButton href="/revenue">Details</LinkButton>} />
 * ```
 *
 * @summary Flexible content container with a layout axis
 */
export function Card(props: CardProps) {
  // ADR-038 flat anatomy API — `layout` selects an arrangement; its absence is
  // the default flexible content card.
  if (props.layout != null) {
    return renderAnatomy(props);
  }
  return renderDefault(props);
}

const NAMED_IMAGE_WIDTHS: ReadonlySet<string> = new Set(['sm', 'md', 'lg']);

/** Retired image-width spellings, honoured for one minor version (ADR-033 § 3). */
const RETIRED_IMAGE_WIDTHS: Record<string, string> = { narrow: 'sm', standard: 'md', wide: 'lg' };

/**
 * Render the default Card's leading media slot — an `Avatar` or a square 1:1
 * `Image`, keyed to the shared media-size scale. The card owns only the
 * fixed-square wrapper (for images) and shrink-to-content sizing; the visual
 * itself comes from the composed primitive.
 */
function renderCardMedia(media: CardMedia) {
  if (media.avatar) {
    const { src, alt, name, size = 'md', status } = media.avatar;
    return (
      <div className="bds-card__media">
        <Avatar src={src} alt={alt} name={name} size={size} status={status} />
      </div>
    );
  }
  if (media.logo) {
    // `media.logo` is a correlated `set`/`name` union; a spread decorrelates
    // it, so cast the whole config to LogoProps (sound — CardLogoMedia already
    // constrains the caller to valid pairs).
    const size = media.logo.size ?? 'md';
    return (
      <div className={bdsClass('bds-card__media', `bds-card__media--size-${size}`)}>
        <Logo {...(media.logo as LogoProps)} size={size} />
      </div>
    );
  }
  const { src, alt, size = 'md', fit = 'contain' } = media.image;
  return (
    <div className={bdsClass('bds-card__media', `bds-card__media--size-${size}`)}>
      <Image src={src} alt={alt} ratio="1-1" fit={fit} />
    </div>
  );
}

function renderDefault({
  variant = 'outlined',
  children,
  media,
  interactive = false,
  href,
  padding = 'md',
  serviceLine,
  serviceLineInverse,
  className,
  style,
  ...rest
}: CardDefaultProps) {
  const classes = bdsClass(
    'bds-card',
    cardVariantClass(variant),
    `bds-card--padding-${padding}`,
    serviceLine && `bds-card--service-line-${serviceLine}`,
    serviceLine && serviceLineInverse && 'bds-card--emphasis-inverse',
    media && 'bds-card--has-media',
    interactive && 'bds-card--interactive',
    href && 'bds-card--link',
    className,
  );

  // With media, split into a leading media wrapper + a content column so
  // children keep their vertical rhythm beside the avatar / image. Without
  // media, render children directly — unchanged from the original layout.
  const content = media ? (
    <>
      {renderCardMedia(media)}
      <div className="bds-card__content">{children}</div>
    </>
  ) : (
    children
  );

  if (href) {
    return (
      <a href={href} className={classes} style={style} {...(rest as React.AnchorHTMLAttributes<HTMLAnchorElement>)}>
        {content}
      </a>
    );
  }

  return (
    <div className={classes} style={style} {...rest}>
      {content}
    </div>
  );
}

const CONNECTION_STATUS_LABELS: Record<CardControlConnectionStatus, string> = {
  'not-configured': 'Not configured',
  connected:        'Connected',
  synced:           'Synced',
  failed:           'Error',
  disabled:         'Disabled',
};

/**
 * Connection-status → `Dot` status. Composes the shared `<Dot>` primitive
 * (which owns the dot's size + semantic-token color per status) instead of a
 * bespoke dot — `not-configured` maps to Dot's `neutral`, which `Badge` lacks.
 */
const CONNECTION_STATUS_DOT: Record<CardControlConnectionStatus, DotTone> = {
  'not-configured': 'neutral',
  connected:        'positive',
  synced:           'positive',
  failed:           'negative',
  disabled:         'neutral',
};

/**
 * The control card's action row, owned by its status: not-configured → Setup,
 * failed → Retry then `action`, disabled → Enable, otherwise `action`. A
 * read-only card shows one "Manage on profile" link and nothing else.
 */
function controlActions(
  status: CardControlConnectionStatus | undefined,
  { action, readOnly, manageHref, onSetup, onRetry, onEnable }: Pick<
    CardAnatomyProps,
    'readOnly' | 'manageHref' | 'onSetup' | 'onRetry' | 'onEnable'
  > & { action?: ReactNode },
): ReactNode {
  if (readOnly) {
    return (
      <Button variant="secondary" size="sm" href={manageHref ?? '#'}>
        Manage on profile
      </Button>
    );
  }
  if (status === 'not-configured') {
    return onSetup ? (
      <Button variant="primary" size="sm" onClick={onSetup}>
        Setup
      </Button>
    ) : null;
  }
  if (status === 'disabled') {
    return onEnable ? (
      <Button variant="outline" size="sm" onClick={onEnable}>
        Enable
      </Button>
    ) : null;
  }
  const retry =
    status === 'failed' && onRetry ? (
      <Button variant="primary" size="sm" onClick={onRetry}>
        Retry
      </Button>
    ) : null;
  return retry || action ? (
    <>
      {retry}
      {action}
    </>
  ) : null;
}

/**
 * Render the flat anatomy Card (ADR-038). Each `layout` owns a dedicated BEM
 * block (`bds-card--{stack,row,metric,control,pricing}`); the slots are the
 * same set across all five, plus the per-layout extras each arrangement needs.
 */
function renderAnatomy({
  layout,
  media,
  overline,
  title,
  titleAs: Heading = 'h3',
  children,
  action: actionSlots,
  badge,
  status,
  meta,
  serviceLine,
  serviceLineInverse,
  variant,
  imageWidth: imageWidthProp = 'md',
  mediaTreatment = 'flush',
  insetPadding = 'huge',
  href,
  description,
  actionAlign = 'top',
  toggle,
  connectionStatus,
  stamp,
  readOnly,
  manageHref,
  onSetup,
  onRetry,
  onEnable,
  detail,
  trend,
  supplementary,
  price,
  period,
  features,
  className,
  style,
  ...rest
}: CardAnatomyProps) {
  const action = renderActionSlots(actionSlots, 'card');
  if (layout === 'control') {
    const resolvedConnectionStatus = resolveRetiredValue(
      'Card',
      'connectionStatus',
      connectionStatus,
      RETIRED_CONNECTION_STATUS,
    );
    // A control card's status sits on the right, never beside the logo: a
    // `badge` passed here is the retired spelling of `status` (brik-bds#3817).
    const indicator = resolveRetiredProp('Card layout="control"', 'badge', 'status', badge, status);
    // One trailing type: a Switch, or the connection lifecycle, or a Badge
    // and/or a CTA. A Switch replaces the rest; the lifecycle replaces `status`.
    const actions = toggle
      ? null
      : controlActions(resolvedConnectionStatus, {
          action,
          readOnly,
          manageHref,
          onSetup,
          onRetry,
          onEnable,
        });
    const shownIndicator = toggle || resolvedConnectionStatus ? null : indicator;
    const hasTrailing = toggle || actions || resolvedConnectionStatus || shownIndicator;
    return (
      <div
        className={bdsClass(
          'bds-card',
          'bds-card--layout-control',
          `bds-card--layout-control-action-${actionAlign}`,
          resolvedConnectionStatus === 'disabled' && 'bds-card--layout-control-disabled',
          className,
        )}
        style={style}
        {...rest}
      >
        <div className="bds-card__control-content">
          {media && <div className="bds-card__control-logo">{media}</div>}
          <div className="bds-card__control-text">
            <p className="bds-card__control-title">{title}</p>
            {description && <p className="bds-card__control-description">{description}</p>}
          </div>
        </div>
        {hasTrailing && (
          <div className="bds-card__control-trailing">
            {resolvedConnectionStatus && (
              <div
                className={bdsClass(
                  'bds-card__control-status',
                  `bds-card__control-status--status-${resolvedConnectionStatus}`,
                  `bds-card__control-status--tone-${CONNECTION_STATUS_DOT[resolvedConnectionStatus]}`,
                )}
                role="status"
                aria-label={`Connection status: ${CONNECTION_STATUS_LABELS[resolvedConnectionStatus]}`}
              >
                {/* Decorative — the wrapper's role="status" + aria-label is the
                    single announcement; Dot is the visual mark only. */}
                <Dot tone={CONNECTION_STATUS_DOT[resolvedConnectionStatus]} aria-hidden />
                <span className="bds-card__control-status-label">
                  {CONNECTION_STATUS_LABELS[resolvedConnectionStatus]}
                </span>
                {stamp && resolvedConnectionStatus !== 'not-configured' && (
                  <span className="bds-card__control-status-stamp">
                    {STAMP_LABELS[resolveRetiredValue('Card', 'stamp.kind', stamp.kind, RETIRED_STAMP_KIND) ?? stamp.kind]} <DateTime value={stamp.at} mode="relative" />
                    {stamp.actor && ` by ${stamp.actor}`}
                  </span>
                )}
              </div>
            )}
            {(shownIndicator || actions) && (
              <div className="bds-card__control-trailing-row">
                {shownIndicator && <div className="bds-card__control-indicator">{shownIndicator}</div>}
                {actions && (
                  <div className="bds-card__control-action">
                    <ButtonGroup align="end">{actions}</ButtonGroup>
                  </div>
                )}
              </div>
            )}
            {toggle && <div className="bds-card__control-toggle">{toggle}</div>}
          </div>
        )}
      </div>
    );
  }

  if (layout === 'metric') {
    return (
      <div className={bdsClass('bds-card', 'bds-card--layout-metric', className)} style={style} {...rest}>
        <div className="bds-card__metric-inner">
          {media && <div className="bds-card__metric-media">{media}</div>}
          <Stat
            className="bds-card__metric-content"
            order="label-first"
            label={overline}
            value={title}
            detail={detail}
            trend={trend}
            supplementary={supplementary}
            description={description}
          />
          {action && <div className="bds-card__metric-action">{action}</div>}
        </div>
      </div>
    );
  }

  if (layout === 'pricing') {
    // `highlighted` is not a prop: the recommended tier is a surface choice, so
    // it composes from the shared surface set (`variant="raised"` / `serviceLine`)
    // exactly as every other layout does. That is the one behaviour that did
    // NOT carry over from `PricingCard`, which owned a bespoke
    // `--highlighted` modifier.
    const hasFeatures = Array.isArray(features) && features.length > 0;
    return (
      <div
        className={bdsClass(
          'bds-card',
          cardVariantClass(variant ?? 'outlined'),
          'bds-card--layout-pricing',
          serviceLine && `bds-card--service-line-${serviceLine}`,
          serviceLine && serviceLineInverse && 'bds-card--emphasis-inverse',
          className,
        )}
        style={style}
        {...rest}
      >
        {media && <div className="bds-card__pricing-media">{media}</div>}
        <div className="bds-card__pricing-header">
          {badge && <div className="bds-card__pricing-badge">{badge}</div>}
          {title != null && <Heading className="bds-card__pricing-title">{title}</Heading>}
        </div>
        {price != null && (
          <div className="bds-card__pricing-price-block">
            <span className="bds-card__pricing-price">{price}</span>
            {period != null && <span className="bds-card__pricing-period">{period}</span>}
          </div>
        )}
        {children}
        {hasFeatures && <hr className="bds-card__pricing-divider" />}
        {hasFeatures && (
          <ul className="bds-card__pricing-features">
            {features.map((feature) => (
              <li key={feature} className="bds-card__pricing-feature">
                <Icon icon="ph:check" className="bds-card__pricing-check" aria-hidden="true" />
                {feature}
              </li>
            ))}
          </ul>
        )}
        {action && <div className="bds-card__pricing-action">{action}</div>}
      </div>
    );
  }

  if (layout === 'row') {
    const imageWidth = resolveRetiredValue('Card', 'imageWidth', imageWidthProp, RETIRED_IMAGE_WIDTHS) ?? 'md';
    const isNamed = NAMED_IMAGE_WIDTHS.has(imageWidth);
    const classes = bdsClass(
      'bds-card',
      'bds-card--layout-row',
      isNamed && `bds-card--layout-row-${imageWidth}`,
      status != null && 'bds-card--layout-row-has-status',
      serviceLine && `bds-card--service-line-${serviceLine}`,
      serviceLine && serviceLineInverse && 'bds-card--emphasis-inverse',
      href && 'bds-card--link',
      className,
    );
    const inlineStyle = isNamed
      ? style
      : { ...(style ?? {}), ['--bds-card-image-width' as string]: imageWidth };
    const body = (
      <>
        {media && <div className="bds-card__row-media">{media}</div>}
        <div className="bds-card__row-body">
          {overline != null && <span className="bds-card__row-overline">{overline}</span>}
          {title != null && <Heading className="bds-card__row-title">{title}</Heading>}
          {children}
          {meta != null && <div className="bds-card__row-meta">{meta}</div>}
          {action && <div className="bds-card__row-action">{action}</div>}
        </div>
        {status != null && <div className="bds-card__row-status">{status}</div>}
      </>
    );
    if (href) {
      return (
        <a href={href} className={classes} style={inlineStyle as React.CSSProperties} {...(rest as React.AnchorHTMLAttributes<HTMLAnchorElement>)}>
          {body}
        </a>
      );
    }
    return (
      <div className={classes} style={inlineStyle as React.CSSProperties} {...rest}>
        {body}
      </div>
    );
  }

  // layout === 'stack'
  const classes = bdsClass(
    'bds-card',
    // Default surface is `outlined` (fill + border); the `-stack` block owns
    // only the structural bits, so borderless/elevated/raised compose without
    // the specificity overrides the old preset needed (ADR-038).
    cardVariantClass(variant ?? 'outlined'),
    'bds-card--layout-stack',
    mediaTreatment === 'inset' && 'bds-card--layout-stack-inset',
    mediaTreatment === 'inset' &&
      insetPadding === 'lg' &&
      'bds-card--layout-stack-inset-lg',
    serviceLine && `bds-card--service-line-${serviceLine}`,
    serviceLine && serviceLineInverse && 'bds-card--emphasis-inverse',
    href && 'bds-card--link',
    className,
  );
  const body = (
    <>
      {media && (
        <div className="bds-card__stack-media">
          {media}
          {badge && <span className="bds-card__stack-badge">{badge}</span>}
        </div>
      )}
      <div className="bds-card__stack-body">
        {overline != null && <span className="bds-card__stack-overline">{overline}</span>}
        {title != null && <Heading className="bds-card__stack-title">{title}</Heading>}
        {children}
        {meta != null && <div className="bds-card__stack-meta">{meta}</div>}
        {status != null && <div className="bds-card__stack-status">{status}</div>}
        {action && <div className="bds-card__stack-action">{action}</div>}
      </div>
    </>
  );
  if (href) {
    return (
      <a href={href} className={classes} style={style} {...(rest as React.AnchorHTMLAttributes<HTMLAnchorElement>)}>
        {body}
      </a>
    );
  }
  return (
    <div className={classes} style={style} {...rest}>
      {body}
    </div>
  );
}

/* ─── Subcomponents (default Card composition) ────────────────── */

export interface CardTitleProps extends HTMLAttributes<HTMLHeadingElement> {
  children: ReactNode;
  as?: CardHeadingLevel;
}

export function CardTitle({ children, as: Tag = 'h3', className, style, ...props }: CardTitleProps) {
  return (
    <Tag className={bdsClass('bds-card-title', className)} style={style} {...props}>
      {children}
    </Tag>
  );
}

export interface CardDescriptionProps extends HTMLAttributes<HTMLParagraphElement> {
  children: ReactNode;
}

export function CardDescription({ children, className, style, ...props }: CardDescriptionProps) {
  return (
    <p className={bdsClass('bds-card-description', className)} style={style} {...props}>
      {children}
    </p>
  );
}

export interface CardFooterProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

export function CardFooter({ children, className, style, ...props }: CardFooterProps) {
  return (
    <div className={bdsClass('bds-card-footer', className)} style={style} {...props}>
      {children}
    </div>
  );
}

export default Card;
