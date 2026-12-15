import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Breadcrumb, type BreadcrumbItem } from '../../../components/ui/Breadcrumb/Breadcrumb';
import figmaTokensCss from '../../../tokens/figma-tokens.css?raw';
import gapFillsCss from '../../../tokens/gap-fills.css?raw';
import heroCss from './Hero.css?raw';

/**
 * WCAG 1.4.10 reflow (#3380): the Hero's breadcrumb slot sits in an
 * `align-items: flex-start` column (shrink-wraps to max-content) that is itself
 * a `1fr` grid item (min-width: auto holds the column open at that width). A long trail with a switcher crumb (never folds) must
 * still stay inside a 375px column instead of scrolling the page sideways.
 */

let host: HTMLDivElement;
let root: Root;
const h = React.createElement;

beforeAll(() => {
  const style = document.createElement('style');
  style.textContent = [figmaTokensCss, gapFillsCss, heroCss].join('\n\n');
  document.head.appendChild(style);
});

afterEach(async () => {
  await act(async () => {
    root?.unmount();
  });
  host?.remove();
});

const switcher = { options: [{ label: 'One', href: '/1' }, { label: 'Two', href: '/2' }], switchLabel: 'Switch' };
const trail: BreadcrumbItem[] = [
  { label: 'Services', href: '/services' },
  { label: 'Marketing', href: '/services/marketing' },
  { label: 'Website Experience Mapping and Conversion Strategy', switcher },
];

/** Px the slot can scroll sideways: a scroll container's scrollWidth counts every box. */
const overflowPx = () => Math.max(0, host.scrollWidth - host.clientWidth);

async function mount() {
  host = document.createElement('div');
  host.style.cssText = 'width:375px;overflow:auto';
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root.render(
      h(
        'div',
        { className: 'bds-hero bds-hero--layout-with-pricing-card' },
        h(
          'div',
          { className: 'bds-hero__container' },
          h('div', { className: 'bds-hero__content' }, h('div', { className: 'bds-hero__breadcrumb' }, h(Breadcrumb, { items: trail }))),
        ),
      ),
    );
  });
  await new Promise((r) => setTimeout(r, 300));
}

describe('Hero breadcrumb slot at 375px', () => {
  it('control: the probe sees a 600px child', async () => {
    await mount();
    const wide = document.createElement('div');
    wide.style.width = '600px';
    host.appendChild(wide);
    expect(overflowPx()).toBeGreaterThan(0);
  });

  it('keeps a long trail inside the column', async () => {
    await mount();
    expect(overflowPx()).toBe(0);
  });
});
