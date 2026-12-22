/**
 * ADR-045 § 4 — `Button` `selected` stays a visual state, and when it is
 * defined the button also announces itself as a toggle via `aria-pressed`.
 * Left undefined, an ordinary button never reads as a toggle.
 *
 * JSX is avoided (the `components` vitest project globs `*.test.ts`).
 */
import { describe, it, expect, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Button } from './Button';
import {
  BUTTON_ICON_ONLY_PURPOSES,
  ButtonIconPurposesContext,
  type ButtonIconPurpose,
} from './icon-purposes';

vi.mock('@iconify/react', async (importActual) => ({
  ...(await importActual<typeof import('@iconify/react')>()),
  Icon: ({ icon }: { icon: string }) => createElement('i', { 'data-icon': icon }),
}));

const html = (props: Record<string, unknown>) =>
  renderToStaticMarkup(createElement(Button as never, props, 'Label'));

describe('Button selected -> aria-pressed', () => {
  it('omits aria-pressed when selected is not passed', () => {
    const markup = html({});
    expect(markup).not.toContain('aria-pressed');
    expect(markup).not.toContain('bds-button--selected');
  });

  it('sets aria-pressed="true" and the selected class when selected', () => {
    const markup = html({ selected: true });
    expect(markup).toContain('aria-pressed="true"');
    expect(markup).toContain('bds-button--selected');
  });

  it('sets aria-pressed="false" without the selected class when selected={false}', () => {
    const markup = html({ selected: false });
    expect(markup).toContain('aria-pressed="false"');
    expect(markup).not.toContain('bds-button--selected');
  });

  it('lets a consumer-supplied aria-pressed win (portal call sites add it by hand today)', () => {
    expect(html({ selected: true, 'aria-pressed': 'mixed' })).toContain('aria-pressed="mixed"');
  });

  it('does not put aria-pressed on an anchor (the attribute is not valid on role=link)', () => {
    const markup = html({ selected: true, href: '/x' });
    expect(markup).toContain('<a');
    expect(markup).toContain('bds-button--selected');
    expect(markup).not.toContain('aria-pressed');
  });
});

/**
 * #3275 — Button's style is one flat `variant` list (ADR-033 § Amendments).
 * The class is `bds-button--variant-{value}`. The retired `danger*` / `destructive`
 * values still fold in for one minor.
 */
import { beforeEach, afterEach } from 'vitest';
import { composeButtonClasses } from './Button';

describe('Button flat variant (#3275)', () => {
  let warn: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => warn.mockRestore());

  const cls = (props: Record<string, unknown>) => composeButtonClasses(props as never).split(' ');

  it.each([
    'primary', 'secondary', 'outline', 'ghost', 'inverse', 'on-color',
    'negative', 'negative-outline', 'negative-ghost', 'positive',
  ])('emits one class for variant="%s" and warns nothing', (variant) => {
    const c = cls({ variant });
    expect(c).toContain(`bds-button--variant-${variant}`);
    expect(c.filter((x) => x.startsWith('bds-button--variant-'))).toHaveLength(1);
    expect(warn).not.toHaveBeenCalled();
  });

  it('defaults to primary', () => {
    expect(cls({})).toContain('bds-button--variant-primary');
  });

  it.each([
    [{ variant: 'destructive' }, 'negative'],
    [{ variant: 'danger' }, 'negative'],
    [{ variant: 'danger-outline' }, 'negative-outline'],
    [{ variant: 'danger-ghost' }, 'negative-ghost'],
  ])('folds retired %o into variant="%s"', (props, expected) => {
    expect(cls(props)).toContain(`bds-button--variant-${expected}`);
  });

  it('renders through <Button>', () => {
    expect(html({ variant: 'negative-ghost' })).toContain('bds-button--variant-negative-ghost');
  });
});

describe('Button external (#3430)', () => {
  it('renders the arrow-up-right glyph and the security pair on an href button', () => {
    const markup = html({ href: 'https://example.com', external: true });
    expect(markup).toContain('target="_blank"');
    expect(markup).toContain('rel="noopener noreferrer"');
    expect(markup).toContain('data-icon="ph:arrow-up-right"');
  });

  it('adds nothing without external', () => {
    const markup = html({ href: '/x' });
    expect(markup).not.toContain('target=');
    expect(markup).not.toContain('arrow-up-right');
  });
});

/**
 * #3602 — icon purposes. Each warning test uses its own purpose: the warning
 * dedupes once per purpose for the life of the module.
 */
describe('Button iconPurpose (#3602)', () => {
  let warn: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => warn.mockRestore());

  const withPurposes = (purposes: readonly ButtonIconPurpose[], props: Record<string, unknown>) =>
    renderToStaticMarkup(
      createElement(
        ButtonIconPurposesContext.Provider,
        { value: purposes },
        createElement(Button as never, props, 'Label'),
      ),
    );

  it('renders text only and warns once when no provider allows the purpose', () => {
    const markup = html({ iconPurpose: 'edit' });
    expect(markup).not.toContain('<svg');
    expect(markup).not.toContain('data-icon');
    expect(markup).toContain('Label');
    html({ iconPurpose: 'edit' });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('"edit"');
  });

  it('renders the weighted glyph, on its side, with no warning when a provider allows the purpose', () => {
    const markup = withPurposes(['external', 'delete'], { iconPurpose: 'delete' });
    expect(markup).toContain('data-icon="ph:trash-bold"');
    expect(markup.indexOf('data-icon')).toBeLessThan(markup.indexOf('Label'));
    expect(warn).not.toHaveBeenCalled();
  });

  it('places an after-side purpose after the label', () => {
    const markup = withPurposes(['next'], { iconPurpose: 'next' });
    expect(markup.indexOf('data-icon="ph:caret-right-bold"')).toBeGreaterThan(markup.indexOf('Label'));
  });

  it('shows the external glyph with no provider (Brik default) and no warning', () => {
    const markup = html({ href: 'https://example.com', external: true });
    expect(markup).toContain('data-icon="ph:arrow-up-right"');
    expect(warn).not.toHaveBeenCalled();
  });

  it('drops the external glyph when a provider disallows it, keeping target and rel', () => {
    const markup = withPurposes(['edit'], { href: 'https://example.com', external: true });
    expect(markup).not.toContain('arrow-up-right');
    expect(markup).toContain('target="_blank"');
    expect(markup).toContain('rel="noopener noreferrer"');
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('still renders a retired iconBefore, with a retired-prop warning', () => {
    const markup = renderToStaticMarkup(
      // @ts-expect-error iconBefore is retired from the public type (#3602)
      createElement(Button, { iconBefore: createElement('b', { id: 'legacy' }) }, 'Label'),
    );
    expect(markup).toContain('id="legacy"');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('iconBefore');
    expect(warn.mock.calls[0][0]).toContain('iconPurpose');
  });

  it('keeps a text button when iconPurpose comes with children', () => {
    const markup = withPurposes(['add'], { iconPurpose: 'add' });
    expect(markup).toContain('Label');
    expect(markup).not.toContain('aria-label');
    expect(markup).not.toContain('bds-icon-button');
  });
});

/**
 * #3623 — icon-only Buttons take a purpose from a fixed list, ungated by the
 * theme allow-list. The retired `icon` node still renders for one minor.
 */
describe('Button icon-only iconPurpose (#3623)', () => {
  let warn: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => warn.mockRestore());

  const iconOnly = (props: Record<string, unknown>) =>
    renderToStaticMarkup(createElement(Button as never, props));

  it.each(Object.entries(BUTTON_ICON_ONLY_PURPOSES))(
    'renders the %s glyph with no provider and no warning',
    (purpose, glyph) => {
      const markup = iconOnly({ iconPurpose: purpose, label: 'Act' });
      const weighted = glyph.endsWith('-bold') ? glyph : `${glyph}-bold`;
      expect(markup).toContain(`data-icon="${weighted}"`);
      expect(markup).toContain('aria-label="Act"');
      expect(warn).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['expand', 'ph:caret-right'],
    ['collapse', 'ph:caret-down'],
    ['sidebar', 'ph:sidebar-simple'],
    ['dark-mode', 'ph:moon'],
    ['light-mode', 'ph:sun'],
    ['activity', 'ph:lightning'],
    ['operations', 'ph:gauge'],
    ['fleet', 'ph:robot'],
    ['linkedin', 'ph:linkedin-logo'],
    ['email', 'ph:envelope-simple'],
    ['website', 'ph:globe'],
  ])('has the %s toggle purpose on %s', (purpose, glyph) => {
    expect((BUTTON_ICON_ONLY_PURPOSES as Record<string, string>)[purpose]).toBe(glyph);
  });

  it('ignores the text allow-list: a provider that allows nothing still shows the glyph', () => {
    const markup = renderToStaticMarkup(
      createElement(
        ButtonIconPurposesContext.Provider,
        { value: [] },
        createElement(Button as never, { iconPurpose: 'delete', label: 'Delete' }),
      ),
    );
    expect(markup).toContain('data-icon="ph:trash-bold"');
    expect(warn).not.toHaveBeenCalled();
  });

  it('still renders a retired icon node, with a retired-prop warning', () => {
    const markup = renderToStaticMarkup(
      // @ts-expect-error icon is retired from the public type (#3623)
      createElement(Button, { icon: createElement('b', { id: 'ico' }), label: 'Close' }),
    );
    expect(markup).toContain('id="ico"');
    expect(markup).toContain('aria-label="Close"');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('icon');
    expect(warn.mock.calls[0][0]).toContain('iconPurpose');
  });
});

/**
 * #3603 — a string label over two words warns once in development; production
 * renders unchanged. Each warning test uses its own label: the warning dedupes
 * per label for the life of the module.
 */
describe('Button long label warning (#3603)', () => {
  let warn: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    warn.mockRestore();
    vi.unstubAllEnvs();
  });

  const labelled = (label: string | ReturnType<typeof createElement>, props: Record<string, unknown> = {}) =>
    renderToStaticMarkup(createElement(Button as never, props, label));

  it('warns once for a 3-word label, however often it renders', () => {
    labelled('View Custom Standard');
    labelled('View Custom Standard');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('View Custom Standard');
  });

  it('warns nothing for a 2-word verb-first label', () => {
    labelled('Add Contact');
    expect(warn).not.toHaveBeenCalled();
  });

  it('warns nothing for a 1-word label or a non-string child', () => {
    labelled('View');
    labelled(createElement('b', null, 'Too many words in a node'));
    expect(warn).not.toHaveBeenCalled();
  });

  it('warns for an anchor button too', () => {
    labelled('Read the docs', { href: '/docs' });
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('warns nothing in production and still renders the full label', () => {
    vi.stubEnv('NODE_ENV', 'production');
    const markup = labelled('Production long label here');
    expect(markup).toContain('Production long label here');
    expect(warn).not.toHaveBeenCalled();
  });
});
