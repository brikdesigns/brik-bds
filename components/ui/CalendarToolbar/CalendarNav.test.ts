/**
 * CalendarNav — the prev / Today / next group shared by `CalendarToolbar` and
 * `PageHeader variant="calendar"`. Link mode (`*Href`) exists so a React Server
 * Component can drive it; `*Href` wins over `on*`, and a disabled control is a
 * `<button>` with no href so it cannot navigate.
 *
 * JSX is avoided (the `components` vitest project globs `*.test.ts`).
 */
import { describe, it, expect, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CalendarNav } from './CalendarNav';

vi.mock('@iconify/react', async (importActual) => ({
  ...(await importActual<typeof import('@iconify/react')>()),
  Icon: ({ icon }: { icon: string }) => createElement('i', { 'data-icon': icon }),
}));

const html = (props: Record<string, unknown> = {}) =>
  renderToStaticMarkup(createElement(CalendarNav as never, props));

describe('CalendarNav', () => {
  it('renders the nav group with the toolbar role and label', () => {
    const markup = html({ onPrev: () => {}, onToday: () => {}, onNext: () => {} });
    expect(markup).toContain('class="bds-calendar-toolbar__nav" role="group" aria-label="Navigate calendar"');
    expect(markup.match(/<button/g)).toHaveLength(3);
    expect(markup).not.toContain('<a ');
  });

  it('renders anchors when hrefs are given', () => {
    const markup = html({ prevHref: '/?period=2026-11', todayHref: '/', nextHref: '/?period=2027-01' });
    expect(markup.match(/<a /g)).toHaveLength(3);
    expect(markup).toContain('href="/?period=2026-11"');
    expect(markup).toContain('href="/?period=2027-01"');
    expect(markup).not.toContain('<button');
  });

  it('href wins over the handler when both are passed', () => {
    const markup = html({ nextHref: '/?period=2027-01', onNext: () => {}, onPrev: () => {}, onToday: () => {} });
    expect(markup.match(/<a /g)).toHaveLength(1);
    expect(markup).toContain('href="/?period=2027-01"');
    expect(markup.match(/<button/g)).toHaveLength(2);
  });

  it('a disabled control renders as a disabled button with no href', () => {
    const markup = html({ prevHref: '/?period=2026-11', prevDisabled: true, nextHref: '/n', todayHref: '/t' });
    expect(markup).not.toContain('href="/?period=2026-11"');
    expect(markup.match(/<button[^>]*disabled/g)).toHaveLength(1);
    expect(markup.match(/<a /g)).toHaveLength(2);
  });

  it('honours custom labels and size', () => {
    const markup = html({
      size: 'md',
      prevLabel: 'Earlier',
      todayLabel: 'Now',
      nextLabel: 'Later',
      onPrev: () => {},
      onToday: () => {},
      onNext: () => {},
    });
    expect(markup).toContain('aria-label="Earlier"');
    expect(markup).toContain('aria-label="Later"');
    expect(markup).toContain('Now');
    expect(markup).toContain('bds-button--size-md');
  });
});
