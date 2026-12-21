/**
 * #3623 — a ButtonGroup overflow Menu item shows the glyph of an `iconPurpose`
 * child: an icon-only purpose always, a text purpose only when the theme
 * allows it. Tested through `toMenuItem`, which the overflow Menu is built from
 * (the Menu itself renders only when open, which static markup cannot reach).
 */
import { describe, it, expect, vi } from 'vitest';
import { createElement as h, isValidElement, type ReactElement } from 'react';
import { Button } from '../Button';
import { BUTTON_ICON_PURPOSES, BUTTON_ICON_ONLY_PURPOSES } from '../Button/icon-purposes';
import { toMenuItem } from './ButtonGroup';

vi.mock('@iconify/react', async (importActual) => ({
  ...(await importActual<typeof import('@iconify/react')>()),
  Icon: ({ icon }: { icon: string }) => h('i', { 'data-icon': icon }),
}));

const glyphOf = (node: unknown): string | undefined =>
  isValidElement(node) ? (node as ReactElement<{ icon?: string }>).props.icon : undefined;

describe('ButtonGroup overflow item icon (#3623)', () => {
  it('shows the glyph of an icon-only purpose, with no allow-list', () => {
    const item = toMenuItem(h(Button, { iconPurpose: 'delete', label: 'Delete' } as never), 0, []);
    expect(item?.label).toBe('Delete');
    expect(glyphOf(item?.icon)).toBe(BUTTON_ICON_ONLY_PURPOSES.delete);
  });

  it('shows a text purpose glyph only when the theme allows it', () => {
    const child = h(Button, { iconPurpose: 'edit' } as never, 'Rename');
    expect(toMenuItem(child, 0, [])?.icon).toBeUndefined();
    expect(glyphOf(toMenuItem(child, 0, ['edit'])?.icon)).toBe(BUTTON_ICON_PURPOSES.edit.icon);
  });

  it('keeps a plain text child icon-less', () => {
    expect(toMenuItem(h(Button, null, 'Archive'), 0, ['edit'])?.icon).toBeUndefined();
  });
});
