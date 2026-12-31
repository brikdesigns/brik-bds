/**
 * TableActionsCell folds into the "⋯" Menu only when a row has MORE than 3
 * actions in total — destructive included. Two or three actions, destructive
 * or not, all stay inline. Tested through static markup (the overflow Menu
 * renders only when open, so a folded action is simply absent from the HTML).
 */
import { describe, it, expect } from 'vitest';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Button } from '../Button';
import { TableActionsCell } from './Table';

const btn = (label: string, props: Record<string, unknown> = {}) =>
  h(Button, { key: label, ...props } as never, label);

const cell = (...children: unknown[]) =>
  renderToStaticMarkup(h('table', null, h('tbody', null, h('tr', null, h(TableActionsCell, null, ...(children as never[]))))));

const hasOverflow = (out: string) => out.includes('aria-label="More actions"');

describe('TableActionsCell overflow threshold', () => {
  it('keeps [View][Delete] inline — 2 actions, no "⋯"', () => {
    const out = cell(btn('View'), btn('Delete', { variant: 'negative' }));
    expect(hasOverflow(out)).toBe(false);
    expect(out).toContain('>View<');
    expect(out).toContain('>Delete<');
  });

  it('keeps [Edit][Remove] inline when Remove is negative-ghost', () => {
    const out = cell(btn('Edit'), btn('Remove', { variant: 'negative-ghost' }));
    expect(hasOverflow(out)).toBe(false);
    expect(out).toContain('>Remove<');
  });

  it('keeps [View][Edit][Delete] inline — 3 actions, no "⋯"', () => {
    const out = cell(btn('View'), btn('Edit'), btn('Delete', { variant: 'negative' }));
    expect(hasOverflow(out)).toBe(false);
    expect(out).toContain('>Delete<');
  });

  it('keeps 3 non-destructive actions inline', () => {
    expect(hasOverflow(cell(btn('View'), btn('Edit'), btn('Copy')))).toBe(false);
  });

  it('folds at a 4th action: 3 stay inline, Delete rolls into the "⋯" Menu', () => {
    const out = cell(btn('View'), btn('Edit'), btn('Copy'), btn('Delete', { variant: 'negative' }));
    expect(hasOverflow(out)).toBe(true);
    expect(out).toContain('>View<');
    expect(out).toContain('>Edit<');
    expect(out).toContain('>Copy<');
    expect(out).not.toContain('>Delete<');
  });

  it('puts destructive last in the Menu when it folds, even if listed first', () => {
    const out = cell(btn('Delete', { variant: 'negative' }), btn('View'), btn('Edit'), btn('Copy'), btn('Archive'));
    expect(hasOverflow(out)).toBe(true);
    expect(out).not.toContain('>Delete<');
    expect(out).not.toContain('>Archive<');
  });
});
