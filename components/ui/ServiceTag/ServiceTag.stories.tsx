import type { Meta, StoryObj } from '@storybook/react-vite';
import { ServiceTag } from './ServiceTag';
import { SERVICE_LINES, SERVICE_LINE_GLYPH_PREFIX } from './service-config';
import { SERVICE_ICON_SVGS } from './service-icons.generated';

/* ─── Meta ────────────────────────────────────────────────────── */

const meta: Meta<typeof ServiceTag> = {
  title: 'Components/service-tag',
  component: ServiceTag,
  tags: ['surface-web'],
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    category: {
      control: 'select',
      options: ['brand', 'marketing', 'information', 'product', 'back-office', 'service'],
      description:
        'Service line — determines color and default label. `service` is a @deprecated alias of `back-office`.',
    },
    variant: {
      control: 'select',
      options: ['text', 'icon-text', 'icon', 'dot'],
      description:
        'Display mode: colored pill (`text`), pill + glyph (`icon-text`), icon-only square (`icon`), or a color-dot marker + label on a neutral pill (`dot`).',
    },
    size: {
      control: 'select',
      options: ['sm', 'md', 'lg'],
    },
    icon: {
      control: false,
      description:
        'Custom glyph (e.g. `<Icon icon="ph:check" />`) that replaces the resolved service icon. Decorative, sized per `size`, inherits the service text color. Rendered by `icon` and `icon-text`; ignored by `text` and `dot`.',
    },
    trailing: {
      control: false,
      description:
        'Node rendered inside the tag after the label — e.g. `MultiSelect`’s dismiss control. Inherits the service text color. Ignored by the `icon` and `dot` variants.',
    },
  },
};

export default meta;
type Story = StoryObj<typeof ServiceTag>;

/* ═══════════════════════════════════════════════════════════════
   DEFAULT — args-driven sandbox. Controls work.
   ═══════════════════════════════════════════════════════════════ */

/** @summary Interactive playground for prop tweaking */
export const Default: Story = {
  args: {
    category: 'marketing',
    variant: 'icon-text',
    size: 'md',
    label: 'Marketing Design',
    serviceName: 'Custom Standard Web Development and Design',
  },
};

/* ═══════════════════════════════════════════════════════════════
   LINE-DEFAULT FALLBACK (Q3) — an `icon` tag with no `serviceName`
   resolves to its service line's default glyph, never an empty box.
   One story per real service line; the deprecated `service` alias
   renders as `back-office`, so it has none.
   ═══════════════════════════════════════════════════════════════ */

/** @summary Brand line default glyph — icon tag, no service name */
export const Brand: Story = {
  args: { category: 'brand', variant: 'icon', size: 'lg' },
};

/** @summary Marketing line default glyph — icon tag, no service name */
export const Marketing: Story = {
  args: { category: 'marketing', variant: 'icon', size: 'lg' },
};

/** @summary Information line default glyph — icon tag, no service name */
export const Information: Story = {
  args: { category: 'information', variant: 'icon', size: 'lg' },
};

/** @summary Product line default glyph — icon tag, no service name */
export const Product: Story = {
  args: { category: 'product', variant: 'icon', size: 'lg' },
};

/** @summary Back Office line default glyph — icon tag, no service name */
export const BackOffice: Story = {
  args: { category: 'back-office', variant: 'icon', size: 'lg' },
};

/* ═══════════════════════════════════════════════════════════════
   BUNDLED GLYPH SET (Q4) — every key in SERVICE_ICON_SVGS
   ═══════════════════════════════════════════════════════════════ */

const captionStyle = {
  fontFamily: 'var(--bds-font-family-system, monospace)',
  fontSize: '10px', // bds-lint-ignore — story-only caption size
  wordBreak: 'break-all' as const,
};

/**
 * bds-lint-ignore — Q4 catalogue, not an axis gallery: the generated glyph set
 * is a data table (one cell per `SERVICE_ICON_SVGS` key), so one story per key
 * is not an option. Each glyph is painted through `ServiceTag` itself — the
 * glyph's own `serviceName` — so a key that stops resolving shows up as a
 * line-default glyph in the visual gate, not as a silent gap (#1254).
 * @summary Every bundled service glyph, grouped by service line
 */
export const BundledGlyphs: Story = {
  parameters: { layout: 'padded' },
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--bds-gap-lg)' }}>
      {SERVICE_LINES.map((line) => {
        const prefix = `${SERVICE_LINE_GLYPH_PREFIX[line]}-`;
        const keys = Object.keys(SERVICE_ICON_SVGS).filter((key) => key.startsWith(prefix));
        return (
          <section key={line} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--bds-gap-md)' }}>
            <ServiceTag category={line} variant="text" />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 'var(--bds-gap-md)' }}>
              {keys.map((key) => (
                <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 'var(--bds-gap-sm)' }}>
                  <ServiceTag category={line} variant="icon" size="lg" serviceName={key} />
                  <span style={captionStyle}>{key}</span>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  ),
};
