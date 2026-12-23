import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { Card, CardTitle, CardDescription, CardFooter } from './Card';
import { Image } from '../Image';
import { Logo } from '../Logo';
import { Button } from '../Button';
import { TextLink } from '../TextLink';
import { Badge } from '../Badge';
import { Tag } from '../Tag';
import { Sparkline } from '../Chart';
import { DateTime } from '../DateTime';
import '../../../tokens/modes-borderradius.css';

/* Story-only 3:2 landscape thumbnail (data URI, no network) — a schematic
   photo standing in for real display-card media in the image-slot demos. */
const landscapeThumb =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 200">' +
      '<rect width="300" height="200" fill="#eef1f4"/>' +
      '<circle cx="232" cy="52" r="24" fill="#f4c542"/>' +
      '<path d="M0 200 L96 104 L156 156 L214 96 L300 200 Z" fill="#5b8266"/>' +
      '<path d="M0 200 L70 150 L138 200 Z" fill="#3f5e4b"/>' +
      '</svg>',
  );

const meta: Meta<typeof Card> = {
  title: 'Containers/card',
  component: Card,
  tags: ['surface-shared'],
  parameters: { layout: 'centered' },
  argTypes: {
    variant: {
      control: 'select',
      options: ['outlined', 'brand', 'elevated', 'raised', 'borderless', 'filled'],
      description:
        'Visual variant (Default shape only). `outlined` = secondary border; `brand` = primary-color border; `elevated` = surface fill, no border, no shadow; `raised` = surface fill, no border, `--bds-shadow-raised` drop shadow; `borderless` = transparent, no border, no shadow (for cards on a colored surface); `filled` = neutral recessed panel, surface-secondary fill + muted border.',
    },
    padding: {
      control: 'select',
      options: ['none', 'sm', 'md', 'lg'],
      description: 'Padding scale (Default shape only).',
    },
    interactive: {
      control: 'boolean',
      description:
        'Adds hover affordance — cursor + interaction styles (Default shape only).',
    },
    href: {
      control: 'text',
      description:
        'When set, renders the card as `<a>` instead of `<div>`. The whole card becomes the navigation target.',
    },
    media: {
      control: false,
      description:
        'Leading 1:1 media (Default shape only) — `{ avatar: {…} }`, `{ image: {…} }`, or `{ logo: { set, name } }`. Renders an `Avatar`, a square `Image`, or a bundled `Logo` on the left, with `children` stacked to the right. Which of the three is content, not a semantic axis — set it here rather than in a per-media story (ADR-010 Q2).',
    },
    serviceLine: {
      control: 'select',
      options: ['none', 'brand', 'marketing', 'information', 'product', 'back-office'],
      mapping: { none: undefined },
      description:
        'Service-line surface tint (Default shape, `stack`, `row`, `pricing`) — a tint wash keyed to a service line. Sets only the surface; the variant border stays. Default = no tint.',
    },
    serviceLineInverse: {
      control: 'boolean',
      description:
        'Resolve `serviceLine` to the theme-flipping `-inverse` service surface (white in light, deep hue in dark) instead of the tint `-light` wash. Needs `serviceLine`. Default = false.',
    },
  },
};

export default meta;
type Story = StoryObj<typeof Card>;

/**
 * Default Card — flexible content slot. Compose with `<CardTitle>`,
 * `<CardDescription>`, and `<CardFooter>` subcomponents. Toggle `variant`,
 * `padding`, `interactive`, and `href` via Controls to exercise the full
 * default-shape surface.
 *
 * @summary Flexible content slot — composable subcomponents
 */
export const Default: Story = {
  args: {
    variant: 'outlined',
    padding: 'md',
    interactive: false,
    children: (
      <>
        <CardTitle>Card title</CardTitle>
        <CardDescription>
          Brief description that fits within two lines and sets the type rhythm.
        </CardDescription>
        <CardFooter>
          <Button variant="primary" size="sm">
            Action
          </Button>
        </CardFooter>
      </>
    ),
  },
  decorators: [
    (Story) => (
      <div style={{ width: 320 }}>
        <Story />
      </div>
    ),
  ],
};

/**
 * Pill radius mode (`data-mode-radius="pill"`) scopes the full 999px round to
 * controls only — the Button here is a pill, the Card keeps the bounded `round`
 * ramp instead of becoming a stadium. The attribute is set on the wrapper; in a
 * product it sits on `<html>`.
 *
 * @summary data-mode-radius="pill" — round Button beside a bounded Card
 */
export const PillRadiusMode: Story = {
  args: Default.args,
  decorators: [
    (Story) => (
      <div data-mode-radius="pill" style={{ width: 320 }}>
        <Story />
      </div>
    ),
  ],
};

/**
 * `layout="pricing"` — vertical pricing tier (ADR-038 § Amendment 2026-09-18;
 * supersedes the standalone `PricingCard`). Optional top `media`, a `badge` +
 * `title` header, the `price` / `period` block, a `children` body, a divider,
 * the `features` checklist, and a bottom-anchored `action`.
 *
 * The recommended tier is **not** a `highlighted` prop — it composes from the
 * shared surface set like every other layout, so set `variant="raised"` (or a
 * `serviceLine`) in Controls to mark it.
 *
 * @summary layout="pricing" — tier with price + feature list
 */
export const Pricing: Story = {
  args: {
    layout: 'pricing',
    title: 'Professional',
    price: '$49',
    period: '/month',
    badge: <Tag>Most popular</Tag>,
    children: (
      <CardDescription>For growing businesses that need more room to run.</CardDescription>
    ),
    features: ['Unlimited projects', 'Priority support', 'Custom domain'],
    action: { primary: (
      <Button variant="primary" size="sm">
        Get started
      </Button>
    ) },
  },
  argTypes: {
    padding: { table: { disable: true } },
    interactive: { table: { disable: true } },
    href: { table: { disable: true } },
    price: {
      control: 'text',
      description:
        'Price display — pre-formatted (`"$49"`, `"Free"`). The card applies no numeric formatting.',
    },
    period: {
      control: 'text',
      description: 'Billing period rendered beside the price (`"/month"`, `"one-time"`).',
    },
    features: {
      control: 'object',
      description:
        'Included-feature checklist. Each entry renders with a `ph:check` mark; omit or pass `[]` to drop the list and its divider.',
    },
    variant: {
      control: 'select',
      options: ['outlined', 'brand', 'elevated', 'raised', 'borderless'],
      description:
        'Surface treatment. `raised` marks the recommended tier — the pricing layout has no bespoke `highlighted` prop.',
    },
  },
  decorators: [
    (Story) => (
      <div style={{ width: 320 }}>
        <Story />
      </div>
    ),
  ],
};

const controlDecorator: Decorator = (Story) => (
  <div style={{ width: 560 }}>
    <Story />
  </div>
);

const controlArgTypes: Story['argTypes'] = {
  variant: { table: { disable: true } },
  padding: { table: { disable: true } },
  interactive: { table: { disable: true } },
  href: { table: { disable: true } },
};

/**
 * `layout="control"` — settings / integration-row layout (ADR-038; replaces
 * `preset="control"`). Leading `media` (logo) + `title` / `description` on the
 * left; a trailing `connectionStatus` indicator + `action` on the right.
 *
 * This story is the **Synced** row of the source-card lifecycle; the other
 * rows follow as `ControlNotConfigured`, `ControlConnected`, `ControlError`,
 * `ControlDisabled` and `ControlReadOnly` (brik-bds#3159). `connectionStatus`,
 * `stamp`, and `actionAlign` are also **Controls**.
 *
 * @summary layout="control" — settings / integration row (Synced)
 */
export const Control: Story = {
  args: {
    layout: 'control',
    media: <Logo set="integration" name="notion" size="sm" />,
    title: 'Notion Meetings Database',
    description: 'Discovery-call meeting notes for proposal generation.',
    connectionStatus: 'synced',
    stamp: { kind: 'synced', at: '2026-11-06T20:30:00.000Z' },
    action: { primary: (
      <Button variant="outline" size="sm">
        Configure
      </Button>
    ) },
    actionAlign: 'top',
  },
  argTypes: {
    variant: { table: { disable: true } },
    padding: { table: { disable: true } },
    interactive: { table: { disable: true } },
    href: { table: { disable: true } },
    actionAlign: {
      control: 'radio',
      options: ['center', 'top'],
      description:
        'Vertical alignment of the trailing block. `top` anchors it to the upper-right corner; `center` aligns to the vertical midline.',
    },
    media: {
      control: false,
      description:
        'Leading logo slot — a `<Logo>` for an integration / third-party service, or an `<Avatar>` for an account. Renders before `badge` in the content row.',
    },
    connectionStatus: {
      control: 'select',
      options: ['not-configured', 'connected', 'synced', 'failed', 'disabled'],
      description:
        'Connection-status state. Renders a status indicator in the trailing block; `disabled` mutes the card. Retired `linked` / `syncing` / `negative` still map onto `connected` / `connected` / `failed`.',
    },
    stamp: {
      control: 'object',
      description:
        'Typed stamp `{ kind, at (ISO 8601), actor? }` below the status indicator, rendered through `DateTime`. Hidden for `not-configured`.',
    },
    readOnly: {
      control: 'boolean',
      description: 'Replaces every action with one "Manage on profile" link to `manageHref`.',
    },
    manageHref: { control: 'text', description: 'Destination of the read-only "Manage on profile" link.' },
    onSetup: { action: 'setup', description: 'Renders the "Setup" button for `not-configured`.' },
    onRetry: { action: 'retry', description: 'Renders "Retry" before `action` for `failed`.' },
    onEnable: { action: 'enable', description: 'Renders "Enable" for `disabled`.' },
  },
  decorators: [controlDecorator],
};

const controlBase = {
  layout: 'control',
  media: <Logo set="integration" name="notion" size="sm" />,
  title: 'Notion Meetings Database',
  description: 'Discovery-call meeting notes for proposal generation.',
  actionAlign: 'top',
} as const;

const configureAction = (
  <Button variant="outline" size="sm">
    Configure
  </Button>
);

/**
 * Source card, **Not configured** — one "Setup" button, no stamp.
 *
 * @summary layout="control" — Not configured
 */
export const ControlNotConfigured: Story = {
  args: { ...controlBase, connectionStatus: 'not-configured', onSetup: () => {} },
  argTypes: controlArgTypes,
  decorators: [controlDecorator],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByRole('button')).toHaveLength(1);
    await expect(canvas.getByRole('button', { name: 'Setup' })).toBeVisible();
  },
};

/**
 * Source card, **Connected** — linked, no data read yet. Stamp records who connected it.
 *
 * @summary layout="control" — Connected
 */
export const ControlConnected: Story = {
  args: {
    ...controlBase,
    connectionStatus: 'connected',
    stamp: { kind: 'connected', at: '2026-11-06T20:30:00.000Z', actor: 'Nick' },
    action: { primary: configureAction },
  },
  argTypes: controlArgTypes,
  decorators: [controlDecorator],
};

/**
 * Source card, **Error** — Retry first, then the card's own action.
 *
 * @summary layout="control" — Error
 */
export const ControlError: Story = {
  args: {
    ...controlBase,
    connectionStatus: 'failed',
    stamp: { kind: 'failed', at: '2026-11-06T20:30:00.000Z' },
    onRetry: () => {},
    action: { primary: configureAction },
  },
  argTypes: controlArgTypes,
  decorators: [controlDecorator],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const buttons = canvas.getAllByRole('button');
    await expect(buttons[0]).toHaveTextContent('Retry');
    await expect(buttons[1]).toHaveTextContent('Configure');
  },
};

/**
 * Source card, **Disabled** — Brik switched this source off. Muted, with one "Enable" action.
 *
 * @summary layout="control" — Disabled
 */
export const ControlDisabled: Story = {
  args: {
    ...controlBase,
    connectionStatus: 'disabled',
    stamp: { kind: 'disabled', at: '2026-11-06T20:30:00.000Z', actor: 'Brik' },
    onEnable: () => {},
    action: { primary: configureAction },
  },
  argTypes: controlArgTypes,
  decorators: [controlDecorator],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByRole('button')).toHaveLength(1);
    await expect(canvas.getByRole('button', { name: 'Enable' })).toBeVisible();
  },
};

/**
 * Source card, **engagement read-only** — one "Manage on profile" link, no status actions.
 *
 * @summary layout="control" — read-only
 */
export const ControlReadOnly: Story = {
  args: {
    ...controlBase,
    connectionStatus: 'synced',
    stamp: { kind: 'synced', at: '2026-11-06T20:30:00.000Z' },
    readOnly: true,
    manageHref: '/admin/companies/acme',
  },
  argTypes: controlArgTypes,
  decorators: [controlDecorator],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('link', { name: 'Manage on profile' })).toHaveAttribute(
      'href',
      '/admin/companies/acme',
    );
  },
};

/**
 * `layout="metric"` — compact stat card: `overline` label above a large
 * `title` value, optional `action` (ADR-038; replaces `preset="summary"`).
 * Context-neutral — finance is only one use. Pre-format the value; no numeric
 * formatting is applied by the card.
 *
 * @summary layout="metric" — compact stat card
 */
export const Metric: Story = {
  args: {
    layout: 'metric',
    overline: 'Q1 revenue',
    title: '$48,250.75',
    action: { primary: (
      <Button variant="outline" size="sm">
        Details
      </Button>
    ) },
  },
  argTypes: {
    variant: { table: { disable: true } },
    padding: { table: { disable: true } },
    interactive: { table: { disable: true } },
    href: { table: { disable: true } },
  },
  decorators: [
    (Story) => (
      <div style={{ width: 320 }}>
        <Story />
      </div>
    ),
  ],
};

/**
 * `layout="metric"` with `trend` — the delta against a prior period: an arrow
 * plus the pre-formatted change, toned by `direction` (`up` / `down` / `flat`).
 *
 * @summary layout="metric" — with a trend delta
 */
export const MetricWithTrend: Story = {
  args: {
    layout: 'metric',
    overline: 'Q1 revenue',
    title: '$48,250.75',
    trend: { direction: 'up', delta: '+12.4%' },
    description: 'Against the previous quarter.',
  },
  argTypes: Metric.argTypes,
  decorators: Metric.decorators,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('+12.4%')).toBeInTheDocument();
  },
};

/**
 * `layout="metric"` with a `Sparkline` in `supplementary` — the dashboard KPI
 * tile (value, delta, trend line). The Sparkline fills the card's width and
 * needs an accessible `label`.
 *
 * @summary layout="metric" — with a Sparkline in supplementary
 */
export const MetricWithSparkline: Story = {
  args: {
    layout: 'metric',
    overline: 'Monthly recurring revenue',
    title: '$48,250',
    trend: { direction: 'up', delta: '+12.4%' },
    supplementary: (
      <Sparkline
        label="Monthly recurring revenue, last 8 weeks"
        data={[31, 34, 33, 38, 41, 40, 45, 48]}
      />
    ),
  },
  argTypes: Metric.argTypes,
  decorators: Metric.decorators,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('img', { name: 'Monthly recurring revenue, last 8 weeks' }),
    ).toBeInTheDocument();
  },
};

/**
 * A row of `layout="metric"` cards with uneven content, stretched to equal
 * height by a grid (the dashboard KPI row). Short cards keep their label at the
 * top; the trailing `action` sizes to its content, so the label and detail do
 * not wrap against it.
 *
 * @summary layout="metric" — uneven row (stretched, top-aligned)
 */
export const MetricUnevenRow: Story = {
  render: () => (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, width: 720 }}>
      <Card
        layout="metric"
        overline="Collected this month"
        title="$12,400"
        detail="Across 14 invoices"
        action={{ primary: <TextLink href="#" size="sm">
            View billing
          </TextLink> }}
      />
      <Card layout="metric" overline="Open projects" title="3" />
      <Card layout="metric" overline="Active clients" title="27" />
    </div>
  ),
  parameters: { controls: { disable: true } },
};

/**
 * One primary, one secondary and a destructive action — the most a Card holds.
 * The destructive action sits in the "⋯" menu and does not count.
 * @summary Card with the maximum action slots
 */
export const MaxActions: Story = {
  args: {
    layout: 'stack',
    title: 'Brand refresh',
    children: <CardDescription>Logo, palette and type scale.</CardDescription>,
    action: {
      primary: <Button variant="primary">Open</Button>,
      secondary: <Button variant="secondary">Share</Button>,
      destructive: <Button variant="negative">Delete</Button>,
    },
  },
};

/**
 * `layout="stack"` — vertical content card: optional top `media`, `overline`,
 * `title`, `children` (body), bottom-anchored `action` (ADR-038; replaces
 * `preset="display"`). The malleable `CardGrid` cell — compose inside
 * `<CardGrid>`. `variant` / `serviceLine` set the surface for a cell on a colored grid;
 * `mediaTreatment="inset"` frames media + body together (the former
 * `DisplayInset` story, now a Control).
 *
 * @summary layout="stack" — vertical content card
 */
export const Stack: Story = {
  args: {
    layout: 'stack',
    media: <Image src={landscapeThumb} alt="Marketing service" ratio="3-2" />,
    overline: <Tag>Marketing</Tag>,
    title: 'Service one',
    children: (
      <CardDescription>
        A two-line card description that sets the type rhythm without trying to tell the whole story.
      </CardDescription>
    ),
    badge: <Badge status="positive">Has Options</Badge>,
    action: { primary: (
      <Button variant="primary" size="sm">
        Learn more
      </Button>
    ) },
  },
  argTypes: {
    variant: {
      control: 'inline-radio',
      options: ['default', 'borderless', 'elevated', 'raised'],
      mapping: {
        default: undefined,
        borderless: 'borderless',
        elevated: 'elevated',
        raised: 'raised',
      },
      description:
        'Surface treatment for a cell on a colored (service-tinted) grid. `borderless` = transparent, no border/shadow; `elevated` = fill, no border; `raised` = fill, no border, `--bds-shadow-raised` shadow. Default = outlined white fill.',
    },
    serviceLine: {
      control: 'select',
      options: ['none', 'brand', 'marketing', 'information', 'product', 'back-office'],
      mapping: { none: undefined },
      description:
        'Service-line surface tint — a tint wash keyed to a service line. Sets only the surface; border/size unchanged. Default = no tint.',
    },
    serviceLineInverse: {
      control: 'boolean',
      description:
        'Resolve `serviceLine` to the theme-flipping `-inverse` service surface (white in light, deep hue in dark) instead of the tint `-light` wash. Needs `serviceLine`. Default = false.',
    },
    titleAs: {
      control: 'inline-radio',
      options: ['h2', 'h3', 'h4'],
      description:
        'Heading element for the title (default `h3`). Keeps the document outline correct; visual size is token-driven.',
    },
    mediaTreatment: {
      control: 'inline-radio',
      options: ['flush', 'inset'],
      description:
        'How the `media` slot relates to the card edge. `flush` (default) bleeds to the edge and pads only the body; `inset` frames media + body together in a `--bds-padding-huge` inset.',
    },
    insetPadding: {
      control: 'inline-radio',
      options: ['huge', 'lg'],
      description:
        'Inset padding scale when `mediaTreatment="inset"`. `huge` (default) = `--bds-padding-huge` (48px) + `--bds-gap-xl`; `lg` = `--bds-padding-lg` (24px) + `--bds-gap-lg` for the tighter image-top card. Ignored for `flush`.',
    },
    padding: { table: { disable: true } },
    interactive: { table: { disable: true } },
  },
  decorators: [
    (Story) => (
      <div style={{ width: 320, display: 'flex' }}>
        <Story />
      </div>
    ),
  ],
};

/**
 * `layout="row"` — horizontal content card: `media` left, text column right
 * (ADR-038; replaces `preset="display-row"`). For single-row sections where a
 * vertical layout wastes width. `imageWidth` sizes the media column; the body is
 * the flexible `children` slot; collapses to a stack at ≤ 640px.
 *
 * @summary layout="row" — horizontal content card
 */
export const Row: Story = {
  args: {
    layout: 'row',
    media: <Image src={landscapeThumb} alt="Web design retainer" ratio="3-2" />,
    overline: <Tag>Marketing</Tag>,
    title: 'Web Design Retainer',
    children: (
      <>
        <CardDescription>
          Ongoing design partnership for teams shipping a steady stream of marketing pages, lifecycle assets, and product UI.
        </CardDescription>
        <div>
          <p style={{ margin: 0, fontWeight: 600 }}>Great fit for:</p>
          <ul style={{ margin: 0, paddingInlineStart: '1.25rem' }}>
            <li>Marketing leads shipping multiple campaigns a month</li>
            <li>Founders who need brand + landing pages in lockstep</li>
            <li>Teams without a full-time designer</li>
          </ul>
        </div>
      </>
    ),
    action: { primary: (
      <Button variant="primary" size="sm">
        Learn more
      </Button>
    ) },
    imageWidth: 'md',
  },
  argTypes: {
    variant: { table: { disable: true } },
    padding: { table: { disable: true } },
    interactive: { table: { disable: true } },
    imageWidth: {
      control: 'select',
      options: ['sm', 'md', 'lg'],
      description:
        'Image column width. Named: `sm` 25%, `md` 35%, `lg` 50%. Pass a CSS length / percentage to override.',
    },
    serviceLine: {
      control: 'select',
      options: ['none', 'brand', 'marketing', 'information', 'product', 'back-office'],
      mapping: { none: undefined },
      description:
        'Service-line surface tint — a tint wash keyed to a service line. Sets only the surface. Default = no tint.',
    },
    serviceLineInverse: {
      control: 'boolean',
      description:
        'Resolve `serviceLine` to the theme-flipping `-inverse` service surface (white in light, deep hue in dark) instead of the tint `-light` wash. Needs `serviceLine`. Default = false.',
    },
    titleAs: {
      control: 'inline-radio',
      options: ['h2', 'h3', 'h4'],
      description:
        'Heading element for the title (default `h3`). Keeps the document outline correct; visual size is token-driven.',
    },
  },
  decorators: [
    (Story) => (
      <div style={{ width: 720, display: 'flex' }}>
        <Story />
      </div>
    ),
  ],
};


/**
 * `layout="row"` with the trailing `status` indicator and the `meta` fact line.
 * An indicator (Badge / Tag / Dot) goes in `status`, never in `action`; a date
 * goes in `meta` through `DateTime`.
 *
 * @summary layout="row" — status Badge and DateTime meta
 */
export const RowStatusMeta: Story = {
  args: {
    layout: 'row',
    overline: <Tag>Marketing</Tag>,
    title: 'Web Design Retainer',
    children: <CardDescription>Ongoing design partnership for marketing pages.</CardDescription>,
    status: <Badge status="positive">Active</Badge>,
    meta: <DateTime mode="relative" value="2026-11-01T12:00:00Z" />,
    action: { primary: (
      <Button variant="secondary" size="sm">
        View
      </Button>
    ) },
  },
  decorators: [
    (Story) => (
      <div style={{ width: 720, display: 'flex' }}>
        <Story />
      </div>
    ),
  ],
};

/**
 * `layout="stack"` with the `status` indicator and the `meta` fact line;
 * `badge` remains the media-corner overlay.
 *
 * @summary layout="stack" — status Badge and DateTime meta
 */
export const StackStatusMeta: Story = {
  args: {
    layout: 'stack',
    overline: <Tag>Marketing</Tag>,
    title: 'Web Design Retainer',
    children: <CardDescription>Ongoing design partnership for marketing pages.</CardDescription>,
    status: <Badge status="positive">Active</Badge>,
    meta: <DateTime mode="relative" value="2026-11-01T12:00:00Z" />,
    action: { primary: (
      <Button variant="secondary" size="sm">
        View
      </Button>
    ) },
  },
  decorators: [
    (Story) => (
      <div style={{ width: 320, display: 'flex' }}>
        <Story />
      </div>
    ),
  ],
};

const TINT_LINES = ['brand', 'marketing', 'information', 'product', 'back-office'] as const;
/* Explicit token names so canonical-check can resolve each one. */
const TINT_SURFACES = {
  'brand': {
    light: 'var(--bds-surface-service-brand-light)',
    inverse: 'var(--bds-surface-service-brand-inverse)',
  },
  'marketing': {
    light: 'var(--bds-surface-service-marketing-light)',
    inverse: 'var(--bds-surface-service-marketing-inverse)',
  },
  'information': {
    light: 'var(--bds-surface-service-information-light)',
    inverse: 'var(--bds-surface-service-information-inverse)',
  },
  'product': {
    light: 'var(--bds-surface-service-product-light)',
    inverse: 'var(--bds-surface-service-product-inverse)',
  },
  'back-office': {
    light: 'var(--bds-surface-service-back-office-light)',
    inverse: 'var(--bds-surface-service-back-office-inverse)',
  },
} as const;

/**
 * Both `serviceLineInverse` values for every service line. Switch the toolbar theme to
 * dark to see `inverse` flip from white to the deep hue while `light` stays a
 * tint wash.
 *
 * @summary serviceLineInverse — light wash vs theme-flipping inverse
 */
export const TintTones: Story = {
  parameters: { layout: 'padded' },
  render: () => (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 240px)', gap: 16 }}>
      {TINT_LINES.flatMap((line) =>
        (['light', 'inverse'] as const).map((tone) => (
          <Card key={`${line}-${tone}`} layout="stack" serviceLine={line} serviceLineInverse={tone === 'inverse'} title={`${line} · ${tone}`} />
        )),
      )}
    </div>
  ),
};

/**
 * Asserts each card's fill resolves to `--bds-surface-service-{line}-{tone}`
 * in light and dark — the table in #2294, read back from the rendered DOM.
 *
 * @summary Verifies light/inverse tone resolves in both themes
 */
export const InteractionTestTintTones: Story = {
  tags: ['!manifest', 'interaction-test'],
  render: TintTones.render,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const root = document.documentElement;
    const previous = root.getAttribute('data-theme');
    const fill = (line: (typeof TINT_LINES)[number], tone: 'light' | 'inverse') => {
      const probe = document.createElement('div');
      probe.style.backgroundColor = TINT_SURFACES[line][tone];
      canvasElement.appendChild(probe);
      const value = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return value;
    };
    try {
      for (const theme of ['light', 'dark']) {
        root.setAttribute('data-theme', theme);
        for (const line of TINT_LINES) {
          for (const tone of ['light', 'inverse'] as const) {
            const card = canvas.getByText(`${line} · ${tone}`).closest('.bds-card') as HTMLElement;
            await expect(getComputedStyle(card).backgroundColor).toBe(fill(line, tone));
          }
        }
      }
      // `row` composes the same surface as `stack`.
      const row = document.createElement('div');
      canvasElement.appendChild(row);
      const rowCard = document.createElement('div');
      rowCard.className = 'bds-card bds-card--layout-row bds-card--service-line-marketing bds-card--emphasis-inverse';
      row.appendChild(rowCard);
      await expect(getComputedStyle(rowCard).backgroundColor).toBe(fill('marketing', 'inverse'));
      row.remove();
      // The two tones must actually differ in dark, or the prop is a no-op.
      const light = canvas.getByText('marketing · light').closest('.bds-card') as HTMLElement;
      const inverse = canvas.getByText('marketing · inverse').closest('.bds-card') as HTMLElement;
      await expect(getComputedStyle(inverse).backgroundColor).not.toBe(getComputedStyle(light).backgroundColor);
    } finally {
      if (previous === null) root.removeAttribute('data-theme');
      else root.setAttribute('data-theme', previous);
    }
  },
};

/**
 * Asserts the default (no `layout`) card and `layout="pricing"` resolve `serviceLine`
 * and `serviceLineInverse` to the same surface as `stack` in light and dark, and keep
 * the variant border (#2294).
 *
 * @summary Verifies tint on default + pricing cards, both themes
 */
export const InteractionTestTintAcrossShapes: Story = {
  tags: ['!manifest', 'interaction-test'],
  parameters: { layout: 'padded' },
  render: () => (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 240px)', gap: 16 }}>
      {(['light', 'inverse'] as const).map((tone) => (
        <Card key={`default-${tone}`} serviceLine="marketing" serviceLineInverse={tone === 'inverse'}>
          <CardTitle>{`default · ${tone}`}</CardTitle>
        </Card>
      ))}
      {(['light', 'inverse'] as const).map((tone) => (
        <Card
          key={`pricing-${tone}`}
          layout="pricing"
          serviceLine="marketing"
          serviceLineInverse={tone === 'inverse'}
          title={`pricing · ${tone}`}
          price="$49"
        />
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const root = document.documentElement;
    const previous = root.getAttribute('data-theme');
    const fill = (tone: 'light' | 'inverse') => {
      const probe = document.createElement('div');
      probe.style.backgroundColor = TINT_SURFACES.marketing[tone];
      canvasElement.appendChild(probe);
      const value = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return value;
    };
    try {
      for (const theme of ['light', 'dark']) {
        root.setAttribute('data-theme', theme);
        for (const shape of ['default', 'pricing']) {
          for (const tone of ['light', 'inverse'] as const) {
            const card = canvas.getByText(`${shape} · ${tone}`).closest('.bds-card') as HTMLElement;
            await expect(getComputedStyle(card).backgroundColor).toBe(fill(tone));
            // `serviceLine` sets only the surface — the outlined border survives.
            await expect(getComputedStyle(card).borderTopStyle).toBe('solid');
          }
        }
      }
    } finally {
      if (previous === null) root.removeAttribute('data-theme');
      else root.setAttribute('data-theme', previous);
    }
  },
};
