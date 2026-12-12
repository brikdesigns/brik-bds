/**
 * Card `layout="metric"` — `trend`, `supplementary` and `description` pass
 * through to the inner Stat (brik-bds#3510). None render a node when omitted.
 *
 * JSX is avoided to keep this a `.test.ts` file (the `components` vitest
 * project's include glob is `**\/*.test.ts`).
 */
import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Card } from './Card';

const render = (props: Record<string, unknown>) =>
  renderToStaticMarkup(
    createElement(Card as never, { layout: 'metric', overline: 'Revenue', title: '$48K', ...props }),
  );

describe('Card layout="metric" trend + supplementary + description', () => {
  it('renders trend, supplementary and description through Stat', () => {
    const html = render({
      trend: { direction: 'up', delta: '+12%' },
      supplementary: createElement('span', { className: 'spark' }, 'line'),
      description: 'Vs last quarter',
    });
    expect(html).toContain('bds-stat__trend bds-stat__trend--tone-positive');
    expect(html).toContain('+12%');
    expect(html).toContain('bds-stat__supplementary"><span class="spark">line</span>');
    expect(html).toContain('bds-stat__description">Vs last quarter<');
  });

  it('keeps the new props off the DOM root', () => {
    const html = render({ trend: { direction: 'down', delta: '-3%' }, supplementary: 'x', description: 'y' });
    expect(html).not.toMatch(/<div class="bds-card[^>]*(trend|supplementary|description)=/);
  });

  it('renders no trend, supplementary or description node on a bare metric card', () => {
    const html = render({});
    expect(html).not.toContain('bds-stat__trend');
    expect(html).not.toContain('bds-stat__meta');
    expect(html).not.toContain('bds-stat__supplementary');
    expect(html).not.toContain('bds-stat__description');
  });
});
