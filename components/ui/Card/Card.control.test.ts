/**
 * Card `layout="control"` source-card contract (brik-bds#3159, ADR-038
 * Amendment 2026-11-14): five statuses, a Disabled state, a typed stamp, and
 * status-driven actions inside a ButtonGroup.
 *
 * JSX is avoided to keep this a `.test.ts` file (the `components` vitest
 * project's include glob is `**\/*.test.ts`).
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Card } from './Card';

const noop = () => {};
const render = (props: Record<string, unknown>) =>
  renderToStaticMarkup(
    createElement(Card as never, { layout: 'control', title: 'Notion', ...props }),
  );

const labelOf = (html: string) =>
  /bds-card__control-status-label">([^<]*)</.exec(html)?.[1];
const buttonLabels = (html: string) =>
  [...html.matchAll(/<(?:button|a)\b[^>]*>(?:<[^>]+>)*([^<]+)</g)].map((m) => m[1]);

describe('Card control statuses', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    ['not-configured', 'Not configured'],
    ['connected', 'Connected'],
    ['synced', 'Synced'],
    ['failed', 'Error'],
    ['disabled', 'Disabled'],
  ])('renders %s as "%s"', (status, label) => {
    const html = render({ connectionStatus: status });
    expect(labelOf(html)).toBe(label);
    expect(html).toContain(`bds-card__control-status--status-${status}`);
  });

  it.each([
    ['linked', 'connected'],
    ['syncing', 'connected'],
    ['negative', 'failed'],
  ])('maps retired %s onto %s', (retired, current) => {
    const html = render({ connectionStatus: retired });
    expect(html).toContain(`bds-card__control-status--status-${current}`);
    expect(html).not.toContain(`bds-card__control-status--status-${retired}`);
  });
});

describe('Card control stamp', () => {
  it('renders the timestamp through DateTime with the ISO datetime attribute', () => {
    const html = render({
      connectionStatus: 'synced',
      stamp: { kind: 'synced', at: '2026-11-06T20:30:00.000Z', actor: 'Nick' },
    });
    expect(html).toContain('<time');
    expect(html).toMatch(/dateTime="2026-11-06T20:30:00.000Z"/);
    expect(html).toContain('Last synced');
    expect(html).toContain('by Nick');
  });

  it('labels the stamp by its kind', () => {
    const html = render({
      connectionStatus: 'disabled',
      stamp: { kind: 'disabled', at: '2026-11-06T20:30:00.000Z', actor: 'Brik' },
    });
    expect(html).toMatch(/bds-card__control-status-stamp">Disabled /);
  });

  it('omits the stamp for not-configured', () => {
    const html = render({
      connectionStatus: 'not-configured',
      stamp: { kind: 'synced', at: '2026-11-06T20:30:00.000Z' },
    });
    expect(html).not.toContain('<time');
  });
});

describe('Card control actions', () => {
  it('not-configured shows exactly one Setup button inside a ButtonGroup', () => {
    const html = render({ connectionStatus: 'not-configured', onSetup: noop });
    expect(html).toContain('bds-button-group');
    expect(buttonLabels(html)).toEqual(['Setup']);
  });

  it('failed puts Retry before the supplied action', () => {
    const html = render({
      connectionStatus: 'failed',
      onRetry: noop,
      action: { primary: createElement('button', null, 'Configure') },
    });
    expect(buttonLabels(html)).toEqual(['Retry', 'Configure']);
  });

  it('disabled mutes the card and shows only Enable', () => {
    const html = render({
      connectionStatus: 'disabled',
      onEnable: noop,
      action: { primary: createElement('button', null, 'Configure') },
    });
    expect(html).toContain('bds-card--layout-control-disabled');
    expect(buttonLabels(html)).toEqual(['Enable']);
  });

  it('read-only shows one "Manage on profile" link and no status actions', () => {
    const html = render({
      readOnly: true,
      manageHref: '/admin/companies/acme',
      connectionStatus: 'failed',
      onRetry: noop,
    });
    expect(html).toContain('href="/admin/companies/acme"');
    expect(buttonLabels(html)).toEqual(['Manage on profile']);
    // A card's own action is `secondary` (Card.mdx); `ghost` is for in-row actions.
    expect(html).toMatch(/<a\b[^>]*bds-button--variant-secondary[^>]*>(?:<[^>]+>)*Manage on profile/);
    expect(html).not.toContain('bds-button--variant-ghost');
  });
});

/* The Figma control card (Brik Foundations node 26952:13992): one leading mark
   on the left; on the right a Switch, a CTA, a Badge, or Badge + CTA, badge
   first (brik-bds#3817). */
describe('Card control trailing types', () => {
  const badge = createElement('span', { className: 'test-badge' }, 'Done');
  const cta = { primary: createElement('button', null, 'Open') };
  const toggle = createElement('input', { type: 'checkbox', className: 'test-switch' });
  // Split at the trailing block: what sits before it is the left side.
  const sides = (html: string) => {
    const at = html.indexOf('bds-card__control-trailing');
    return at === -1 ? { left: html, right: '' } : { left: html.slice(0, at), right: html.slice(at) };
  };

  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders `status` on the right', () => {
    const { left, right } = sides(render({ status: badge }));
    expect(left).not.toContain('test-badge');
    expect(right).toContain('bds-card__control-indicator');
    expect(right).toContain('test-badge');
  });

  it('puts the Badge before the CTA on one row', () => {
    const { right } = sides(render({ status: badge, action: cta }));
    expect(right).toMatch(/bds-card__control-trailing-row.*test-badge.*bds-card__control-action.*Open/s);
  });

  it('renders a CTA alone with no indicator', () => {
    const html = render({ action: cta });
    expect(html).not.toContain('bds-card__control-indicator');
    expect(buttonLabels(html)).toEqual(['Open']);
  });

  it('renders `toggle` alone on the right, replacing status and action', () => {
    const { right } = sides(render({ toggle, status: badge, action: cta }));
    expect(right).toContain('bds-card__control-toggle');
    expect(right).toContain('test-switch');
    expect(right).not.toContain('test-badge');
    expect(right).not.toContain('Open');
  });

  it('moves a retired control `badge` to the right as `status`, with a warning', () => {
    const { left, right } = sides(render({ badge }));
    expect(left).not.toContain('test-badge');
    expect(right).toContain('test-badge');
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('`badge` prop is retired'));
  });

  it('shows one status: `connectionStatus` replaces `status`', () => {
    const html = render({ connectionStatus: 'synced', status: badge });
    expect(html).toContain('bds-card__control-status--status-synced');
    expect(html).not.toContain('test-badge');
  });

  it('top-aligns the right side by default', () => {
    expect(render({ action: cta })).toContain('bds-card--layout-control-action-top');
  });
});
