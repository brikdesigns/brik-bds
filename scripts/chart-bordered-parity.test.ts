/**
 * `ChartFrame bordered` paints the frame of `Card layout="metric"` (brik-bds#3566).
 *
 * Chart.css restates Card.css's fill, border, radius and padding because the
 * two components cannot share a selector. This pins the copy to Card.css, so a
 * change to the metric card's frame fails here instead of drifting a chart off
 * the KPI cards beside it.
 *
 * Lives under `scripts/` (node environment) because the `components` vitest
 * project does not load CSS text.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { describe, it, expect } from 'vitest';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'components', 'ui');
const read = (file: string) => readFileSync(join(root, file), 'utf8');

const rule = (css: string, selector: string) => {
  const start = css.indexOf(`${selector} {`);
  expect(start, `${selector} not found`).toBeGreaterThan(-1);
  return css.slice(start, css.indexOf('}', start));
};

describe('ChartFrame bordered matches Card layout="metric"', () => {
  it('paints the same fill, border, radius and padding', () => {
    const card = read('Card/Card.css');
    const bordered = rule(read('Chart/Chart.css'), '.bds-chart--bordered');
    const declarations = [
      /background-color: [^;]+;/.exec(rule(card, '.bds-card--layout-metric')),
      /border: [^;]+;/.exec(rule(card, '.bds-card--layout-metric')),
      /border-radius: [^;]+;/.exec(rule(card, '.bds-card')),
      /padding: [^;]+;/.exec(rule(card, '.bds-card__metric-inner')),
    ];
    for (const decl of declarations) {
      expect(decl).not.toBeNull();
      expect(bordered).toContain(decl![0]);
    }
  });
});
