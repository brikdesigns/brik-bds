/**
 * Decor axis on the Astro rail (brik-client-portal#8930).
 *
 * The wrapper lives in `BlueprintDispatcher.astro`, and vitest cannot render a `.astro` file,
 * so this reads (`?raw`) what `scripts/render-astro-blueprints.mjs` rendered through the real dispatcher.
 * `npm run verify:astro-stories` fails when those files are stale, so they cannot drift from the
 * `.astro` source this pins.
 */
import { describe, it, expect } from 'vitest';

import bareCardGrid from './__generated__/CardGrid--card-grid.html?raw';
import noDecor from './__generated__/BlueprintDispatcher--no-decor.html?raw';
import spotEnd from './__generated__/BlueprintDispatcher--decor-spot-end.html?raw';
import edgeStart from './__generated__/BlueprintDispatcher--decor-edge-start.html?raw';

const generated = (slug: string) =>
  ({
    'CardGrid--card-grid': bareCardGrid,
    'BlueprintDispatcher--no-decor': noDecor,
    'BlueprintDispatcher--decor-spot-end': spotEnd,
    'BlueprintDispatcher--decor-edge-start': edgeStart,
  })[slug] as string;

describe('BlueprintDispatcher.astro — decor axis', () => {
  it('no `decor`: no wrapper, byte-identical to the bare block', () => {
    const html = generated('BlueprintDispatcher--no-decor');
    expect(html).not.toContain('bp-section-decor');
    expect(html).toBe(generated('CardGrid--card-grid'));
  });

  it('`decor` wraps the block with a decorative, hidden image', () => {
    const html = generated('BlueprintDispatcher--decor-spot-end').trim();
    const wrapped = html.match(
      /^<div class="bp-section-decor" data-decor-placement="spot-end"><img class="bp-section-decor__art" src="[^"]+" alt="" aria-hidden="true" loading="lazy" decoding="async">([\s\S]*)<\/div>$/,
    );
    expect(wrapped).not.toBeNull();
    // Inside the wrapper is the block, rendered as it renders without decor (this fixture also
    // sets `surface`, which the block stamps on its root — hence the `data-surface` compare).
    expect(wrapped![1]).toContain('data-surface="tint"');
    expect(wrapped![1].replace(' data-surface="tint"', '')).toBe(generated('CardGrid--card-grid').trim());
  });

  it('only the section that carries `decor` is wrapped', () => {
    const html = generated('BlueprintDispatcher--decor-edge-start');
    expect(html.match(/class="bp-section-decor"/g)).toHaveLength(1);
    expect(html).toContain('data-decor-placement="edge-start"');
  });
});
