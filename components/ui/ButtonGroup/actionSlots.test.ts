/**
 * #3601 — ButtonGroup levels: the shared slot renderer and the development
 * checks. Effects don't run in `renderToStaticMarkup`, so the checks are
 * tested through the pure `levelViolations` function the effect calls.
 */
import { describe, it, expect } from 'vitest';
import { createElement as h, Fragment } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Button } from '../Button';
import { ButtonGroup, levelViolations } from './ButtonGroup';
import { renderActionSlots } from './actionSlots';

const btn = (label: string, props: Record<string, unknown> = {}) =>
  h(Button, { key: label, ...props } as never, label);

describe('levelViolations', () => {
  it('passes a page group at its max of 3', () => {
    expect(levelViolations([btn('A'), btn('B'), btn('C')], 'page')).toEqual([]);
  });

  it('flags a 4th non-destructive button on page', () => {
    const v = levelViolations([btn('A'), btn('B'), btn('C'), btn('D')], 'page');
    expect(v).toHaveLength(1);
    expect(v[0]).toContain('4 buttons');
    expect(v[0]).toContain('max is 3');
  });

  it('does not count destructive buttons', () => {
    const kids = [btn('A'), btn('B'), btn('Del', { variant: 'negative' })];
    expect(levelViolations(kids, 'section')).toEqual([]);
  });

  it('flags a 3rd button on section', () => {
    expect(levelViolations([btn('A'), btn('B'), btn('C')], 'section')).toHaveLength(1);
  });

  it('looks through fragments and nested ButtonGroups', () => {
    const nested = h(ButtonGroup, null, btn('C'), btn('D'));
    const kids = [h(Fragment, null, btn('A'), btn('B')), nested];
    expect(levelViolations(kids, 'section')).toHaveLength(1);
  });

  it('flags a ghost child', () => {
    const v = levelViolations([btn('A', { variant: 'ghost' })], 'page');
    expect(v).toHaveLength(1);
    expect(v[0]).toContain('ghost');
  });
});

describe('renderActionSlots', () => {
  const html = (el: unknown) => renderToStaticMarkup(el as never);

  it('orders page slots destructive · secondary · primary at size md', () => {
    const out = html(
      renderActionSlots(
        {
          primary: btn('Save', { variant: 'primary' }),
          secondary: [btn('Edit'), btn('Copy')],
          destructive: btn('Delete', { variant: 'negative' }),
        },
        'page',
      ),
    );
    const order = ['Delete', 'Edit', 'Copy', 'Save'].map((l) => out.indexOf(`>${l}<`));
    expect(order.every((i) => i > -1)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(out).toContain('bds-button--size-md');
    expect(out).not.toContain('bds-button--size-sm');
  });

  it('renders toolbar secondaries at the bar size, not the level size', () => {
    const out = html(renderActionSlots({ secondary: [btn('Export'), btn('Assign')] }, 'toolbar', { size: 'md' }));
    expect(out).toContain('bds-button--size-md');
    expect(out).not.toContain('bds-button--size-sm');
    expect(levelViolations([btn('A'), btn('B'), btn('C')], 'toolbar')).toHaveLength(1);
  });

  it('keeps an explicit child size', () => {
    const out = html(renderActionSlots({ primary: btn('Go', { size: 'lg' }) }, 'page'));
    expect(out).toContain('bds-button--size-lg');
  });

  it('renders section buttons at sm and moves destructive behind the overflow trigger', () => {
    const out = html(
      renderActionSlots(
        { secondary: [btn('View'), btn('Edit')], destructive: btn('Delete', { variant: 'negative' }) },
        'section',
      ),
    );
    expect(out).toContain('bds-button--size-sm');
    expect(out).toContain('>View<');
    expect(out).toContain('>Edit<');
    expect(out).not.toContain('View More');
    expect(out).toMatch(/aria-label="More actions"/);
    expect(out).toContain('aria-haspopup="menu"');
    expect(out).not.toContain('bds-button--variant-ghost');
  });

  it('shows the icon "⋯" trigger (secondary, "More actions") even when the visible buttons are text', () => {
    const out = html(
      renderActionSlots({ secondary: btn('Edit'), destructive: btn('Delete', { variant: 'negative' }) }, 'section'),
    );
    const trigger = out.slice(out.indexOf('aria-haspopup'));
    expect(out).toMatch(/<button[^>]*aria-label="More actions"/);
    expect(trigger).toBeTruthy();
    expect(out).toContain('bds-button--variant-secondary');
  });

  it('returns null when every slot is empty', () => {
    expect(renderActionSlots({}, 'page')).toBeNull();
    expect(renderActionSlots(undefined, 'section')).toBeNull();
  });

  it('card: sm buttons, destructive behind the overflow trigger', () => {
    const out = html(
      renderActionSlots(
        { primary: btn('Open'), secondary: btn('Share'), destructive: btn('Delete', { variant: 'negative' }) },
        'card',
      ),
    );
    expect(out).toContain('bds-button--size-sm');
    expect(out).toContain('>Open<');
    expect(out).toContain('>Share<');
    expect(out).toMatch(/aria-label="More actions"/);
  });

  it('prompt: one primary and one secondary, both sm, no overflow', () => {
    const out = html(renderActionSlots({ primary: btn('Create'), secondary: btn('Import') }, 'prompt'));
    expect(out).toContain('>Create<');
    expect(out).toContain('>Import<');
    expect(out).toContain('bds-button--size-sm');
    expect(out).not.toContain('More actions');
  });

  it('footer: destructive far left, secondary then primary, all md, no overflow', () => {
    const out = html(
      renderActionSlots(
        { primary: btn('Save'), secondary: btn('Cancel'), destructive: btn('Delete', { variant: 'negative' }) },
        'footer',
      ),
    );
    expect(out).not.toContain('bds-button--size-sm');
    expect(out).not.toContain('More actions');
    expect(out.indexOf('>Delete<')).toBeLessThan(out.indexOf('>Cancel<'));
    expect(out.indexOf('>Cancel<')).toBeLessThan(out.indexOf('>Save<'));
  });
});
