/**
 * PageHeader `variant="calendar"` — compact shape plus a period row
 * (`[‹] [Today] [›]  label`) under the title row. `period` is serializable
 * (hrefs) so a React Server Component can pass it.
 *
 * JSX is avoided (the `components` vitest project globs `*.test.ts`).
 */
import { describe, it, expect, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PageHeader } from './PageHeader';

vi.mock('@iconify/react', async (importActual) => ({
  ...(await importActual<typeof import('@iconify/react')>()),
  Icon: ({ icon }: { icon: string }) => createElement('i', { 'data-icon': icon }),
}));

const period = {
  label: 'December 2026',
  prevHref: '/?period=2026-11',
  todayHref: '/',
  nextHref: '/?period=2027-01',
};

const html = (props: Record<string, unknown> = {}) =>
  renderToStaticMarkup(createElement(PageHeader as never, { title: 'Finance', variant: 'calendar', period, ...props }));

describe('PageHeader variant="calendar"', () => {
  it('renders nav before the period label, under the title row', () => {
    const markup = html();
    const title = markup.indexOf('bds-page-header__title-row');
    const nav = markup.indexOf('bds-calendar-toolbar__nav');
    const label = markup.indexOf('bds-page-header__period-label');
    expect(title).toBeGreaterThan(-1);
    expect(nav).toBeGreaterThan(title);
    expect(label).toBeGreaterThan(nav);
    expect(markup).toContain('<h1 class="bds-page-header__title">Finance</h1>');
  });

  it('announces the label politely and does not make it a heading', () => {
    const markup = html();
    expect(markup).toMatch(/<p class="bds-page-header__period-label" aria-live="polite">December 2026<\/p>/);
    expect(markup.match(/<h[1-6]/g)).toHaveLength(1);
  });

  it('extends full: subtitle, breadcrumbs and metadata render, subtitle below the period row', () => {
    const markup = html({ subtitle: 'sub', breadcrumbs: 'crumbs', metadata: [{ label: 'a', value: 'b' }] });
    expect(markup).toContain('bds-page-header__metadata');
    expect(markup).toContain('crumbs');
    expect(markup.indexOf('bds-page-header__subtitle')).toBeGreaterThan(markup.indexOf('bds-page-header__period-label'));
  });

  it('honours size like full', () => {
    expect(html({ size: 'md' })).toContain('bds-page-header--size-md');
  });

  it('keeps tabs below and renders link-mode controls as anchors', () => {
    const markup = html({ tabs: 'TABS' });
    expect(markup.match(/<a [^>]*href="\/\?period=2026-11"/g)).toHaveLength(1);
    expect(markup.indexOf('TABS')).toBeGreaterThan(markup.indexOf('bds-page-header__period-label'));
  });

  it('keeps the period row when condensed-capable (it is a control)', () => {
    const markup = html({ sticky: true, condenseOnScroll: true });
    expect(markup).toContain('bds-page-header__period');
    expect(markup).toContain('data-condensed="false"');
  });

  it('other variants render no period row even if period is passed', () => {
    const markup = html({ variant: 'compact' });
    expect(markup).not.toContain('bds-page-header__period');
  });

  it('without period the calendar variant behaves as full', () => {
    const markup = html({ period: undefined });
    expect(markup).not.toContain('bds-page-header__period');
  });
});
