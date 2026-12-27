/**
 * CalendarToolbar's nav group is rendered through the shared `CalendarNav`
 * (also used by `PageHeader variant="calendar"`). Pins the toolbar's nav DOM so
 * the extraction cannot move a class, role, label or button.
 *
 * JSX is avoided (the `components` vitest project globs `*.test.ts`).
 */
import { describe, it, expect, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CalendarToolbar } from './CalendarToolbar';

vi.mock('@iconify/react', async (importActual) => ({
  ...(await importActual<typeof import('@iconify/react')>()),
  Icon: ({ icon }: { icon: string }) => createElement('i', { 'data-icon': icon }),
}));

describe('CalendarToolbar nav DOM', () => {
  it('renders the nav group exactly as before the CalendarNav extraction', () => {
    const markup = renderToStaticMarkup(
      createElement(CalendarToolbar, {
        title: 'December 2026',
        onPrev: () => {},
        onToday: () => {},
        onNext: () => {},
      }),
    );
    const nav = markup.match(/<div class="bds-calendar-toolbar__nav".*?<\/div>/s)?.[0];
    expect(nav).toBe(
      '<div class="bds-calendar-toolbar__nav" role="group" aria-label="Navigate calendar"><button class="bds-button bds-icon-button bds-button--variant-secondary bds-icon-button--size-sm" aria-label="Previous"><span class="bds-icon-button__icon" aria-hidden="true"><i data-icon="ph:caret-left-bold"></i></span></button><button class="bds-button bds-button--variant-secondary bds-button--size-sm"><span class="bds-button__content">Today</span></button><button class="bds-button bds-icon-button bds-button--variant-secondary bds-icon-button--size-sm" aria-label="Next"><span class="bds-icon-button__icon" aria-hidden="true"><i data-icon="ph:caret-right-bold"></i></span></button></div>',
    );
  });
});
