import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { StatusList, type StatusListItem } from './StatusList';

// Icons render nothing on the server; stand in a marker carrying the name.
vi.mock('../Icon', () => ({
  Icon: ({ icon }: { icon: string }) => createElement('i', { 'data-icon': icon }),
}));

const render = (items: StatusListItem[]) =>
  renderToStaticMarkup(createElement(StatusList, { items }));

const ROW = { id: 'a', title: 'Site Structure' };

describe('StatusList', () => {
  it('renders a distinct badge label and tone per status', () => {
    const html = render([
      { ...ROW, id: '1', status: 'complete' },
      { ...ROW, id: '2', status: 'in-progress' },
      { ...ROW, id: '3', status: 'not-started' },
      { ...ROW, id: '4', status: 'blocked' },
      { ...ROW, id: '5', status: 'failed' },
      { ...ROW, id: '6', status: 'on-hold' },
    ]);
    for (const label of ['Complete', 'In Progress', 'Not Started', 'Blocked', 'Failed', 'On Hold']) {
      expect(html).toContain(`>${label}<`);
    }
    for (const tone of ['positive', 'info', 'neutral', 'warning', 'negative']) {
      expect(html).toContain(`bds-badge--tone-${tone}`);
    }
  });

  it('keeps the icon colour on the same tone as the badge', () => {
    const html = render([
      { ...ROW, id: '1', status: 'in-progress' },
      { ...ROW, id: '2', status: 'blocked' },
      { ...ROW, id: '3', status: 'on-hold' },
    ]);
    expect(html).toContain('bds-status-list__icon--status-on-hold');
    expect(html).toContain('data-icon="ph:pause-circle"');
    expect(html).toContain('bds-status-list__icon--status-in-progress');
    expect(html).toContain('bds-status-list__icon--status-blocked');
    expect(html).not.toContain('Error');
  });

  it('renders rows as non-interactive (no button, no strikethrough class)', () => {
    const html = render([{ ...ROW, status: 'complete' }]);
    expect(html).not.toContain('<button');
    expect(html).toContain('bds-interactive-list-item--readonly');
    expect(html).not.toContain('line-through');
  });

  it('announces the error message with role="alert", only on negative rows', () => {
    const negative = render([{ ...ROW, status: 'failed', message: 'Agent run failed' }]);
    expect(negative).toContain('role="alert"');
    expect(negative).toContain('Agent run failed');

    const ok = render([{ ...ROW, status: 'complete', message: 'ignored' }]);
    expect(ok).not.toContain('role="alert"');
    expect(ok).not.toContain('ignored');
  });

  it('renders no alert region for a negative row without a message', () => {
    expect(render([{ ...ROW, status: 'failed' }])).not.toContain('role="alert"');
  });

  it.each([
    ['in_progress', 'in-progress'],
    ['not_started', 'not-started'],
    ['on_hold', 'on-hold'],
    ['negative', 'failed'],
  ])('maps retired %s onto %s', (retired, current) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const html = render([{ ...ROW, status: retired as StatusListItem['status'] }]);
    expect(html).toContain(`bds-status-list__icon--status-${current}`);
    warn.mockRestore();
  });

  it('renders ReactNode descriptions', () => {
    const html = render([
      { ...ROW, status: 'not-started', description: createElement('a', { href: '/x' }, 'Open') },
    ]);
    expect(html).toContain('<a href="/x">Open</a>');
  });
});
