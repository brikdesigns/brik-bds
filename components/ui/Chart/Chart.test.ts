import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ChartLegend } from './ChartParts';
import {
  canHideSeries,
  resolveSeriesColors,
  shouldShowLegend,
  stackSegments,
  toggleSeries,
} from './chartTypes';
import { BarChart } from './BarChart';
import { AreaChart } from './AreaChart';
import { LineChart } from './LineChart';
import { DonutChart } from './DonutChart';
import { FunnelChart } from './FunnelChart';
import { StatusStripChart } from './StatusStripChart';
import { Sparkline } from './Sparkline';

/* ADR-050 § 3 — the two legend rules #3182 must unit-test:
   1. a legend renders only with more than one series;
   2. no toggle can leave zero visible series. */

const keys = ['revenue', 'cost', 'margin'];
const items = keys.map((key, i) => ({
  key,
  label: key,
  color: (['categorical-1', 'categorical-2', 'categorical-3'] as const)[i],
}));

const renderLegend = (props: Record<string, unknown>) =>
  renderToStaticMarkup(createElement(ChartLegend, props as never));

describe('legend renders only with more than one series', () => {
  it('shouldShowLegend is false for 0 or 1 series, true from 2', () => {
    expect(shouldShowLegend(0)).toBe(false);
    expect(shouldShowLegend(1)).toBe(false);
    expect(shouldShowLegend(2)).toBe(true);
  });

  it('ChartLegend renders nothing for a single series', () => {
    expect(renderLegend({ items: items.slice(0, 1), onToggle: () => {} })).toBe('');
  });

  it('ChartLegend renders a list for several series', () => {
    const html = renderLegend({ items, onToggle: () => {} });
    expect(html).toContain('bds-chart__legend');
    expect(html.match(/<button/g)).toHaveLength(3);
  });

  it('ChartLegend renders a detail beside the name and keeps the name', () => {
    const html = renderLegend({ items: items.map((i) => ({ ...i, detail: '12 h' })) });
    expect(html).toContain('bds-chart__legend-detail');
    expect(html).toContain(items[0].label);
  });

  it('a single-series BarChart renders no legend', () => {
    const html = renderToStaticMarkup(
      createElement(BarChart, {
        title: 'Revenue',
        data: [{ month: 'Jan', revenue: 4 }],
        categoryKey: 'month',
        series: [{ key: 'revenue', label: 'Revenue' }],
      }),
    );
    expect(html).not.toContain('bds-chart__legend');
  });
});

describe('the last visible series cannot be hidden', () => {
  it('toggleSeries hides a series while others stay visible', () => {
    expect(toggleSeries([], 'revenue', keys)).toEqual(['revenue']);
    expect(toggleSeries(['revenue'], 'cost', keys)).toEqual(['revenue', 'cost']);
  });

  it('toggleSeries refuses to hide the last visible series', () => {
    expect(toggleSeries(['revenue', 'cost'], 'margin', keys)).toEqual(['revenue', 'cost']);
    expect(toggleSeries([], 'only', ['only'])).toEqual([]);
  });

  it('toggleSeries always lets a hidden series come back', () => {
    expect(toggleSeries(['revenue', 'cost'], 'cost', keys)).toEqual(['revenue']);
  });

  it('no sequence of toggles reaches zero visible series', () => {
    let hidden: string[] = [];
    for (let round = 0; round < 3; round++) {
      for (const key of keys) {
        hidden = toggleSeries(hidden, key, keys);
        expect(keys.filter((k) => !hidden.includes(k)).length).toBeGreaterThan(0);
      }
    }
  });

  it('canHideSeries is false for the last visible series and for a hidden one', () => {
    expect(canHideSeries(['revenue', 'cost'], 'margin', keys)).toBe(false);
    expect(canHideSeries(['revenue'], 'revenue', keys)).toBe(false);
    expect(canHideSeries(['revenue'], 'cost', keys)).toBe(true);
  });

  it('ChartLegend disables the toggle of the last visible series', () => {
    const html = renderLegend({ items, hidden: ['revenue', 'cost'], onToggle: () => {} });
    const buttons = html.match(/<button[^>]*>/g) ?? [];
    expect(buttons).toHaveLength(3);
    // revenue and cost are hidden — their toggles stay enabled so they can come back.
    expect(buttons[0]).toContain('aria-pressed="false"');
    expect(buttons[0]).not.toContain('disabled');
    expect(buttons[1]).not.toContain('disabled');
    // margin is the last one visible — its toggle is disabled.
    expect(buttons[2]).toContain('aria-pressed="true"');
    expect(buttons[2]).toContain('disabled');
  });

  it('ChartLegend leaves every toggle enabled while two or more are visible', () => {
    const html = renderLegend({ items, hidden: ['revenue'], onToggle: () => {} });
    expect(html).not.toContain('disabled');
  });
});

describe('series colour', () => {
  it('a single series defaults to categorical-1, several to categorical by position', () => {
    expect(resolveSeriesColors([{ key: 'a', label: 'A' }])[0].color).toBe('categorical-1');
    expect(
      resolveSeriesColors([
        { key: 'a', label: 'A' },
        { key: 'b', label: 'B' },
      ]).map((s) => s.color),
    ).toEqual(['categorical-1', 'categorical-2']);
  });

  it('an explicit colour wins', () => {
    expect(resolveSeriesColors([{ key: 'a', label: 'A', color: 'negative' }])[0].color).toBe('negative');
  });
});

describe('Sparkline data-table alternative', () => {
  it('server-renders a named image and a hidden table of every value', () => {
    const html = renderToStaticMarkup(
      createElement(Sparkline, { data: [3, 5, 4], label: 'Revenue, last 3 weeks' }),
    );
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="Revenue, last 3 weeks"');
    expect(html).toContain('<caption>Revenue, last 3 weeks</caption>');
    expect(html.match(/<tr>/g)).toHaveLength(4);
  });
});

describe('stacked BarChart', () => {
  const row = { a: 2, b: 3, c: 5 };

  it('stackSegments lays segments end to end from zero, summing to the total', () => {
    expect(stackSegments(row, ['a', 'b', 'c'])).toEqual([
      { key: 'a', start: 0, end: 2 },
      { key: 'b', start: 2, end: 5 },
      { key: 'c', start: 5, end: 10 },
    ]);
  });

  it('hiding a series re-stacks the remaining segments with no gap', () => {
    const hidden = toggleSeries([], 'b', keys);
    const visible = ['a', 'b', 'c'].filter((k) => !hidden.includes(k));
    expect(stackSegments(row, visible)).toEqual([
      { key: 'a', start: 0, end: 2 },
      { key: 'c', start: 2, end: 7 },
    ]);
  });

  it('the last visible series cannot be hidden, so a stack never empties', () => {
    const all = ['a', 'b', 'c'];
    let hidden: string[] = [];
    for (const k of all) hidden = toggleSeries(hidden, k, all);
    expect(stackSegments(row, all.filter((k) => !hidden.includes(k)))).toHaveLength(1);
  });

  it('gaps read as zero and negatives stack downward from zero', () => {
    expect(stackSegments({ a: 2, b: null, c: -3 }, ['a', 'b', 'c'])).toEqual([
      { key: 'a', start: 0, end: 2 },
      { key: 'b', start: 2, end: 2 },
      { key: 'c', start: 0, end: -3 },
    ]);
  });

  it('the data table gains one row per category with a Total column', () => {
    const html = renderToStaticMarkup(
      createElement(BarChart, {
        title: 'Engagements',
        stacked: true,
        data: [{ line: 'Web', a: 2, b: 3 }, { line: 'Brand', a: 1, b: 4 }],
        categoryKey: 'line',
        series: [{ key: 'a', label: 'Active' }, { key: 'b', label: 'Done' }],
      }),
    );
    expect(html).toContain('>Total<');
    expect(html).toContain('>5<');
    expect(html.match(/<tr[ >]/g)).toHaveLength(3);
  });

  it('an unstacked BarChart has no Total column', () => {
    const html = renderToStaticMarkup(
      createElement(BarChart, {
        title: 'Engagements',
        data: [{ line: 'Web', a: 2, b: 3 }],
        categoryKey: 'line',
        series: [{ key: 'a', label: 'Active' }, { key: 'b', label: 'Done' }],
      }),
    );
    expect(html).not.toContain('>Total<');
  });
});

describe('tableMode="sheet" (brik-bds#3520)', () => {
  const props = {
    title: 'Revenue',
    data: [{ month: 'Jan', revenue: 1 }],
    categoryKey: 'month',
    series: [{ key: 'revenue', label: 'Revenue' }],
  };
  const render = (extra: Record<string, unknown>) =>
    renderToStaticMarkup(createElement(BarChart, { ...props, ...extra } as never));

  it('keeps the control but renders no inline table region', () => {
    const html = render({ tableMode: 'sheet' });
    expect(html).toContain('Show data table');
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).not.toContain('bds-chart__table');
    expect(html).not.toContain('aria-expanded');
  });

  it('defaults to the inline table', () => {
    const html = render({});
    expect(html).toContain('bds-chart__table');
    expect(html).toContain('aria-expanded="false"');
  });
});

describe('chart block slots (#3511)', () => {
  const base = {
    title: 'Revenue',
    data: [{ month: 'Jan', revenue: 4 }],
    categoryKey: 'month',
    series: [{ key: 'revenue', label: 'Revenue' }],
  };
  const html = (extra: Record<string, unknown>) =>
    renderToStaticMarkup(createElement(BarChart, { ...base, ...extra } as never));

  it('adds no wrapper elements when no slot is set', () => {
    const out = html({});
    for (const cls of ['__headline', '__kpis', '__split', '__aside', '--layout-split']) {
      expect(out).not.toContain(`bds-chart${cls}`);
    }
  });

  it('renders headline, KPI strip and aside', () => {
    const out = html({
      headline: { value: '$4k', label: 'Revenue', trend: { delta: '+2%', direction: 'up' } },
      kpis: [{ value: '1', label: 'A' }, { value: '2', label: 'B' }],
      aside: 'Side note',
    });
    expect(out).toContain('bds-chart__headline');
    expect(out).toContain('bds-chart__kpis');
    expect(out).toContain('bds-chart__aside');
    expect(out).toContain('Side note');
    expect(out).not.toContain('bds-chart__split');
  });

  it('split with an aside renders the split grid; without one it stays stacked', () => {
    expect(html({ arrangement: 'split', aside: 'Side' })).toContain('bds-chart__split');
    expect(html({ arrangement: 'split' })).not.toContain('bds-chart__split');
  });

  it('shows no slot when the chart is empty', () => {
    const out = html({ empty: true, headline: { value: '1', label: 'x' }, aside: 'Side' });
    expect(out).not.toContain('bds-chart__headline');
    expect(out).not.toContain('bds-chart__aside');
  });
});

describe('AreaChart (#3513)', () => {
  const data = [
    { m: 'Jan', a: 2, b: 3 },
    { m: 'Feb', a: 4, b: 1 },
  ];
  const series = [
    { key: 'a', label: 'Alpha' },
    { key: 'b', label: 'Beta' },
  ];

  it('renders no legend for a single series and one legend for several', () => {
    const one = renderToStaticMarkup(createElement(AreaChart, { title: 'T', data, xKey: 'm', series: series.slice(0, 1) }));
    const two = renderToStaticMarkup(createElement(AreaChart, { title: 'T', data, xKey: 'm', series }));
    expect(one).not.toContain('bds-chart__legend');
    expect(two).toContain('bds-chart__legend');
  });

  it('renders the empty state when there is no data', () => {
    const html = renderToStaticMarkup(createElement(AreaChart, { title: 'T', data: [], xKey: 'm', series }));
    expect(html).not.toContain('bds-chart__area');
  });

  it('offers the data-table alternative', () => {
    const html = renderToStaticMarkup(createElement(AreaChart, { title: 'T', data, xKey: 'm', series }));
    expect(html).toContain('Show data table');
  });
});

describe('FunnelChart (#3514)', () => {
  const data = [
    { s: 'Sent', n: 100 },
    { s: 'Signed', n: 25 },
  ];
  const props = { title: 'T', data, stageKey: 's', valueKey: 'n' };

  it('offers the data-table alternative', () => {
    expect(renderToStaticMarkup(createElement(FunnelChart, props))).toContain('Show data table');
  });

  it('renders the empty state when there is no data', () => {
    const html = renderToStaticMarkup(createElement(FunnelChart, { ...props, data: [] }));
    expect(html).not.toContain('bds-chart__slice');
  });

  it('renders the loading and error states instead of the chart', () => {
    expect(renderToStaticMarkup(createElement(FunnelChart, { ...props, error: 'Boom' }))).toContain('Boom');
    expect(renderToStaticMarkup(createElement(FunnelChart, { ...props, loading: true }))).not.toContain('Show data table');
  });
});

describe('StatusStripChart (#3515)', () => {
  const data = [
    { d: 'Mon', s: 'healthy' },
    { d: 'Tue', s: 'down' },
  ];
  const props = { title: 'T', data, periodKey: 'd', statusKey: 's' };

  it('offers the data-table alternative and the text legend', () => {
    const html = renderToStaticMarkup(createElement(StatusStripChart, props));
    expect(html).toContain('Show data table');
    expect(html).toContain('bds-chart__legend');
  });

  it('can hide the legend', () => {
    expect(renderToStaticMarkup(createElement(StatusStripChart, { ...props, showLegend: false }))).not.toContain('bds-chart__legend');
  });

  it('renders the empty state when there is no data', () => {
    expect(renderToStaticMarkup(createElement(StatusStripChart, { ...props, data: [] }))).not.toContain('bds-chart__bar');
  });
});

describe('bordered frame (#3566)', () => {
  const frames = {
    BarChart: [BarChart, { categoryKey: 'k', series: [{ key: 'v', label: 'V' }] }],
    LineChart: [LineChart, { xKey: 'k', series: [{ key: 'v', label: 'V' }] }],
    AreaChart: [AreaChart, { xKey: 'k', series: [{ key: 'v', label: 'V' }] }],
    DonutChart: [DonutChart, { categoryKey: 'k', valueKey: 'v' }],
    FunnelChart: [FunnelChart, { stageKey: 'k', valueKey: 'v' }],
    StatusStripChart: [StatusStripChart, { periodKey: 'k', statusKey: 'v' }],
  } as const;
  const render = (name: keyof typeof frames, extra: Record<string, unknown>) => {
    const [Chart, props] = frames[name];
    return renderToStaticMarkup(createElement(Chart as never, { title: 'T', data: [], ...props, ...extra }));
  };

  for (const name of Object.keys(frames) as (keyof typeof frames)[]) {
    it(`${name} paints the bordered frame only when bordered is set`, () => {
      expect(render(name, { bordered: true })).toContain('bds-chart--bordered');
      expect(render(name, {})).not.toContain('bds-chart--bordered');
      expect(render(name, { bordered: false })).not.toContain('bds-chart--bordered');
    });
  }
});
