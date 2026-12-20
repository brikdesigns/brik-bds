import React, { forwardRef, type ComponentPropsWithoutRef } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within, fn } from 'storybook/test';
import { Button } from './Button';
import { ButtonIconPurposesContext } from './icon-purposes';
import { TextInput } from '../TextInput/TextInput';
// Same helper the contrast gate uses (scripts/validate-themes.js), so a story
// assertion and the token-level gate can never disagree on the arithmetic.
import { contrastRatio } from '../../../scripts/lib/wcag.mjs';

/* ─── Meta ────────────────────────────────────────────────────── */

const meta: Meta<typeof Button> = {
  title: 'Components/button',
  component: Button,
  tags: ['surface-shared'],
  parameters: { layout: 'centered' },
  argTypes: {
    children: {
      control: 'text',
      description:
        'Button label content (text-button mode). Accepts ReactNode for inline composition. Forbidden when `icon` is set.',
    },
    variant: {
      control: 'select',
      options: [
        'primary', 'secondary', 'outline', 'ghost', 'inverse', 'on-color',
        'negative', 'negative-outline', 'negative-ghost', 'positive',
      ],
      description:
        'Style — one value from a curated list (#3275). `inverse` for inverse surfaces; ' +
        '`on-color` for brand-primary surfaces; `negative*` for destructive actions.',
    },
    size: {
      control: 'select',
      options: ['xs', 'sm', 'md', 'lg', 'xl'],
      description: 'Size token on the 4-point grid. Default `md`.',
    },
    fullWidth: {
      control: 'boolean',
      description: 'Stretch to fill the container width.',
    },
    disabled: {
      control: 'boolean',
      description:
        'Locks the button — non-interactive, muted appearance, blocks `onClick`. Button-mode only (anchors lack native disabled).',
    },
    loading: {
      control: 'boolean',
      description: 'Async-pending state — spinner replaces label, width preserved, click blocked.',
    },
    selected: {
      control: 'boolean',
      description:
        'Selected state modifier — layered on top of `variant`. Undefined by default; when defined (true or false) the button is a toggle and sets `aria-pressed`.',
    },
    iconPurpose: {
      control: 'select',
      options: [undefined, 'edit', 'delete', 'add', 'upload', 'download', 'previous', 'next', 'menu'],
      description:
        'Why the button carries an icon (text-button mode only) — a fixed purpose tied to one glyph and side. ' +
        'The theme decides which purposes it allows; Brik allows only external link, so any other purpose ' +
        'renders the label only and warns in development. A link that leaves the app uses `external`.',
    },
    icon: {
      control: false,
      description:
        'Icon-only mode marker — when set, `children` / `iconPurpose` are forbidden and `label` becomes required.',
    },
    label: {
      control: 'text',
      description:
        'Accessible label. Required when `icon` is set (icon-only mode); optional override for text buttons.',
    },
    href: {
      control: 'text',
      description: 'Render as `<a href>` for navigation. When omitted, renders as `<button>`.',
    },
    onClick: {
      action: 'clicked',
      description: 'Click handler. Not invoked when `disabled` or `loading`.',
    },
  },
};

export default meta;
type Story = StoryObj<typeof Button>;

/* ─── Inline SVG icons (story-only) ───────────────────────────── */

const Plus = () => (
  <svg width="1em" height="1em" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
    <path d="M8 2a.5.5 0 0 1 .5.5v5h5a.5.5 0 0 1 0 1h-5v5a.5.5 0 0 1-1 0v-5h-5a.5.5 0 0 1 0-1h5v-5A.5.5 0 0 1 8 2z" />
  </svg>
);

const Close = () => (
  <svg width="1em" height="1em" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
    <path d="M4.646 4.646a.5.5 0 0 1 .708 0L8 7.293l2.646-2.647a.5.5 0 0 1 .708.708L8.707 8l2.647 2.646a.5.5 0 0 1-.708.708L8 8.707l-2.646 2.647a.5.5 0 0 1-.708-.708L7.293 8 4.646 5.354a.5.5 0 0 1 0-.708z" />
  </svg>
);

/* ─── Layout helpers (story-only) ─────────────────────────────── */

const Row = ({ children, gap = 'var(--bds-padding-sm)' }: { children: React.ReactNode; gap?: string }) => (
  <div style={{ display: 'flex', gap, flexWrap: 'wrap', alignItems: 'center' }}>{children}</div>
);

/* ═══════════════════════════════════════════════════════════════
   DEFAULT — single canonical story per ADR-010 Q5. Args-driven
   interactive Button, all props exposed as Controls (incl. icon /
   href to flip the discriminated-union modes from the panel).
   The play function verifies click → onClick fires.
   ═══════════════════════════════════════════════════════════════ */

/** @summary Interactive Button — text, icon, or link via Controls */
export const Default: Story = {
  args: {
    variant: 'primary',
    size: 'md',
    children: 'Button',
    onClick: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const button = canvas.getByRole('button', { name: 'Button' });

    await expect(button).toBeVisible();
    await userEvent.click(button);
    await expect(args.onClick).toHaveBeenCalledTimes(1);
  },
};

/**
 * Link form with `external` — arrow-up-right glyph after the label, new tab.
 *
 * @summary External link button — arrow-up-right glyph, new tab
 */
export const External: Story = {
  args: { variant: 'outline', size: 'md', href: 'https://example.com', external: true, children: 'Read docs' },
  play: async ({ canvasElement }) => {
    const link = within(canvasElement).getByRole('link', { name: 'Read docs' });
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  },
};

/* ═══════════════════════════════════════════════════════════════
   ICON PURPOSES — Q4 irreducible. The allow-list rides React context, so the
   two states that matter (a theme that disallows a purpose, a theme that allows
   it) can't be reached from Controls on `Default`; each needs a provider.
   ═══════════════════════════════════════════════════════════════ */

/**
 * No provider is mounted, so the Brik default applies — external link only.
 * `iconPurpose="edit"` is not allowed, so the button renders its label with no
 * icon (and warns once in the console in development).
 *
 * @summary Disallowed purpose renders text-only — the Brik default
 */
export const DisallowedPurpose: Story = {
  args: { variant: 'primary', size: 'md', iconPurpose: 'edit', children: 'Edit' },
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole('button', { name: 'Edit' });
    await expect(button.querySelector('svg')).toBeNull();
  },
};

/**
 * A second theme allows more purposes — `['external', 'edit', 'delete']` here —
 * and the same `<Button iconPurpose>` calls now show their icons. Nothing in
 * `Button` changes; the allow-list is the only input (ThemeProvider's
 * `buttonIconPurposes` sets it for a whole app).
 *
 * @summary A theme allowing edit + delete shows their icons
 */
export const SecondTheme: Story = {
  render: () => (
    <ButtonIconPurposesContext.Provider value={['external', 'edit', 'delete']}>
      <Row>
        <Button variant="primary" iconPurpose="edit">Edit</Button>
        <Button variant="negative" iconPurpose="delete">Delete</Button>
        <Button variant="secondary" iconPurpose="add">Add (not allowed)</Button>
      </Row>
    </ButtonIconPurposesContext.Provider>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Edit' }).querySelector('svg')).not.toBeNull();
    await expect(canvas.getByRole('button', { name: 'Delete' }).querySelector('svg')).not.toBeNull();
    await expect(canvas.getByRole('button', { name: 'Add (not allowed)' }).querySelector('svg')).toBeNull();
  },
};

/* ═══════════════════════════════════════════════════════════════
   ICON-ONLY — Q4 irreducible. Icon-only mode can't be reached from the
   Playground because `icon` is a ReactNode (`control: false`), so this
   dedicated story is how you exercise it. It's a single args-driven
   instance: switch variant / size / disabled / loading from Controls.
   (variant, href, disabled etc. are Controls on Default per ADR-010 —
   they don't earn their own stories.)
   ═══════════════════════════════════════════════════════════════ */

/**
 * Icon-only mode. The discriminated union enforces `label` (screen-reader
 * announcement) and forbids `children`; the icon span is `aria-hidden`. Icon
 * buttons share the same variant + size scale as text buttons — flip `variant`
 * and `size` in the Controls panel.
 *
 * @summary Icon-only Button — variant + size switchable via Controls
 */
export const IconOnly: Story = {
  args: {
    icon: <Plus />,
    label: 'Add item',
    variant: 'primary',
    size: 'md',
  },
};

/**
 * Copy casing is a content standard, not a Button concern: the label renders
 * as authored. The `--bds-text-transform-label` token is a visual transform
 * only, so sentence-case and Title Case copy both come through as written once
 * it is `none`. Form-field labels are the exception: they read
 * `--bds-text-transform-field-label` (`capitalize`), so a sentence-case
 * `label` renders Title Case beside a Button that renders as authored (#2831).
 *
 * @summary Field label capitalized, Button as authored
 */
export const CopyCasing: Story = {
  render: () => (
    <Row>
      <TextInput label="Confirm password" placeholder="Sentence-case label" />
      <Button variant="primary" size="md">Get in touch</Button>
      <Button variant="primary" size="md">Get in Touch</Button>
    </Row>
  ),
  args: {
    variant: 'primary',
    size: 'md',
  },
};

/* ═══════════════════════════════════════════════════════════════
   INTERACTION TESTS — play-only, off-sidebar + off-MCP (['!manifest']).
   AsLink and Disabled render identically to Controls-reachable states
   (anchor mode via `href`, disabled via `disabled`), so per the
   story-shape standard (Rules 3 + 5 / Q5) they aren't visual stories —
   they're assertions guarding branches a snapshot can't distinguish.
   ═══════════════════════════════════════════════════════════════ */

/**
 * Anchor branch of the discriminated union — setting `href` renders `<a href>`
 * instead of `<button>`: visually identical, semantically a link. Reachable
 * from the Playground via the `href` Control; this guards that the branch
 * actually emits an anchor with the href.
 *
 * @summary Verifies the `href` branch renders an `<a>`
 */
export const InteractionTestAsLink: Story = {
  tags: ['!manifest', 'interaction-test'],
  args: { variant: 'primary', href: '#', children: 'Get started' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const link = canvas.getByRole('link', { name: 'Get started' });

    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', '#');
    // Anchor branch renders <a>, not <button> — no Control snapshot can show this.
    await expect(link.tagName).toBe('A');
  },
};

/** Stand-in for a router link such as `next/link` — marks itself so the test can tell it rendered. */
const RouterLink = forwardRef<HTMLAnchorElement, ComponentPropsWithoutRef<'a'> & { href: string }>(
  function RouterLink(props, ref) {
    return <a ref={ref} data-router-link="" {...props} />;
  },
);

/**
 * `linkComponent` swaps the rendered anchor for a router link so consumers keep
 * client-side navigation without hand-applying `.bds-button` classes. The stub
 * stands in for `next/link`: it receives `href`, `className`, and `aria-label`,
 * and the test asserts they arrive, including the icon-only `label`.
 *
 * @summary Verifies `linkComponent` gets href, classes, name
 */
export const InteractionTestRouterLink: Story = {
  tags: ['!manifest', 'interaction-test'],
  render: () => {
    return (
      <Row>
        <Button href="/docs" linkComponent={RouterLink}>
          Read docs
        </Button>
        <Button variant="ghost" icon={<Close />} label="Open docs" href="/docs" linkComponent={RouterLink} />
      </Row>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const text = canvas.getByRole('link', { name: 'Read docs' });
    const icon = canvas.getByRole('link', { name: 'Open docs' });

    for (const link of [text, icon]) {
      await expect(link).toHaveAttribute('data-router-link');
      await expect(link).toHaveAttribute('href', '/docs');
      await expect(link).toHaveClass('bds-button');
    }
  },
};

/**
 * Disabled regression guards. `disabled` is a boolean Control on every variant,
 * so this exists for the assertions, not as a gallery: (1) a disabled ghost
 * icon-button stays transparent — a disabled fill would render a solid gray
 * block (#1579); (2) a filled disabled button keeps its label legible against
 * the disabled fill (≥3:1 — #1571).
 *
 * @summary Guards disabled ghost transparency + fill legibility
 */
export const InteractionTestDisabled: Story = {
  tags: ['!manifest', 'interaction-test'],
  render: () => (
    <Row>
      <Button variant="primary" disabled>
        Primary
      </Button>
      <Button variant="ghost" icon={<Close />} label="Close" disabled />
    </Row>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const ghostIcon = canvas.getByRole('button', { name: 'Close' });

    await expect(ghostIcon).toBeDisabled();
    // Disabled ghost must not paint a solid fill — background stays transparent.
    const bg = getComputedStyle(ghostIcon).backgroundColor;
    await expect(['rgba(0, 0, 0, 0)', 'transparent']).toContain(bg);

    // A filled disabled Button must not paint its label in its own background
    // colour. The Figma source shipped --bds-text-disabled and --bds-background-disabled
    // as the same grayscale step, so this rendered at 1.00:1 — a grey blob with
    // no visible text (#1571). Threshold is 2.5:1, not 4.5: WCAG 1.4.3 exempts
    // inactive components, so the bar is legibility, not conformance. It was
    // 3:1 until light --bds-text-disabled moved to grayscale-500 (2.91:1 light /
    // 3.29:1 dark; operator chose the weaker pair, #3338).
    // Source of truth for the pairing is tokens/contrast-pairings.json; this is
    // the rendered smoke guard.
    const filled = canvas.getByRole('button', { name: 'Primary' });
    const filledStyle = getComputedStyle(filled);
    await expect(
      contrastRatio(filledStyle.color, filledStyle.backgroundColor),
    ).toBeGreaterThanOrEqual(2.5);
  },
};

/**
 * Tier-4 override hooks (ADR-014, #2181): a service-themed section sets
 * `--bds-button-primary-background` / `-color` on an ancestor and every primary
 * Button inside re-paints without a consumer rule. Guards the mechanism — the
 * ancestor's value must reach the rendered fill — and that an unset Button keeps
 * the brand default.
 *
 * @summary Verifies an ancestor can re-skin the primary fill
 */
export const InteractionTestServiceHook: Story = {
  tags: ['!manifest', 'interaction-test'],
  render: () => (
    <Row>
      <Button variant="primary">Brand default</Button>
      <div
        style={
          {
            '--bds-button-primary-background': 'var(--bds-background-info)',
          } as React.CSSProperties
        }
      >
        <Button variant="primary">Service themed</Button>
      </div>
    </Row>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const brand = getComputedStyle(canvas.getByRole('button', { name: 'Brand default' }));
    const themed = getComputedStyle(canvas.getByRole('button', { name: 'Service themed' }));

    await expect(themed.backgroundColor).not.toBe(brand.backgroundColor);
    // The label is not overridden, so it must stay legible (3:1) on the new fill.
    await expect(contrastRatio(themed.color, themed.backgroundColor)).toBeGreaterThanOrEqual(3);
  },
};

/**
 * Tier-4 radius hook (ADR-014): an ancestor sets `--bds-button-radius` to the
 * pill radius and every Button inside rounds without a consumer rule. An unset
 * Button keeps the `md` radius.
 *
 * @summary Verifies an ancestor can set a pill button radius
 */
export const InteractionTestPillRadius: Story = {
  tags: ['!manifest', 'interaction-test'],
  render: () => (
    <Row>
      <Button variant="primary">Default radius</Button>
      <div
        style={
          {
            '--bds-button-radius': 'var(--bds-border-radius-pill)',
          } as React.CSSProperties
        }
      >
        <Button variant="primary">Pill radius</Button>
      </div>
    </Row>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const base = getComputedStyle(canvas.getByRole('button', { name: 'Default radius' }));
    const pill = getComputedStyle(canvas.getByRole('button', { name: 'Pill radius' }));

    await expect(pill.borderTopLeftRadius).not.toBe(base.borderTopLeftRadius);
  },
};
