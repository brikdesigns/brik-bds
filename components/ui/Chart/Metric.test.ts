/**
 * `Metric` — the framed dashboard tile around one Stat (brik-bds#3788).
 *
 * JSX is avoided to keep this a `.test.ts` file (the `components` vitest
 * project's include glob is `**\/*.test.ts`).
 */
import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Metric } from './Metric';

const render = (props: Record<string, unknown>) =>
  renderToStaticMarkup(createElement(Metric as never, { label: 'Revenue', value: '$48K', ...props }));

describe('Metric', () => {
  it('renders a label-first Stat inside the bds-metric surface', () => {
    const html = render({ detail: 'Across 14 invoices' });
    expect(html).toContain('class="bds-metric"');
    expect(html).toContain('bds-metric__content');
    expect(html.indexOf('bds-stat__label')).toBeLessThan(html.indexOf('bds-stat__value'));
    expect(html).toContain('$48K');
    expect(html).toContain('Across 14 invoices');
  });

  it('renders trend, supplementary and description through Stat', () => {
    const html = render({
      trend: { direction: 'up', delta: '+12%' },
      supplementary: createElement('span', { className: 'spark' }, 'line'),
      description: 'Vs last quarter',
    });
    expect(html).toContain('bds-stat__trend bds-stat__trend--tone-positive');
    expect(html).toContain('bds-stat__supplementary"><span class="spark">line</span>');
    expect(html).toContain('bds-stat__description">Vs last quarter<');
  });

  it('renders the action slot only when given', () => {
    expect(render({})).not.toContain('bds-metric__action');
    const html = render({ action: { primary: createElement('button', null, 'View') } });
    expect(html).toContain('bds-metric__action');
    expect(html).toContain('View');
  });

  it('has no media slot and keeps the Card metric classes off the DOM', () => {
    const html = render({ media: 'star' });
    expect(html).not.toContain('bds-metric__media');
    expect(html).not.toContain('>star<');
    expect(html).not.toContain('bds-card');
  });

  it('keeps the new props off the DOM root', () => {
    const html = render({ trend: { direction: 'down', delta: '-3%' }, supplementary: 'x', description: 'y', detail: 'z' });
    expect(html).not.toMatch(/<div class="bds-metric[^>]*(label|value|trend|supplementary|description|detail)=/);
  });

  it('renders no trend, supplementary or description node on a bare metric', () => {
    const html = render({});
    expect(html).not.toContain('bds-stat__trend');
    expect(html).not.toContain('bds-stat__supplementary');
    expect(html).not.toContain('bds-stat__description');
  });
});
