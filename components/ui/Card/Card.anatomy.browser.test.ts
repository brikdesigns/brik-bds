import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Card, CardDescription } from './Card';
import { TextLink } from '../TextLink';

/**
 * Card flat anatomy API (ADR-038, post preset-union removal). Two contracts:
 *  1. Each `layout` renders its dedicated BEM block with the passed slots.
 *  2. The union defect that motivated ADR-038 does not recur: a Card given a
 *     `layout` renders its surface with content, never the empty-outlined-box
 *     the argless union used to fall through to.
 */

let host: HTMLDivElement;
let root: Root;

async function mount(el: React.ReactElement) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root.render(el);
  });
  return host;
}

afterEach(async () => {
  await act(async () => {
    root?.unmount();
  });
  host?.remove();
});

const h = React.createElement;

describe('Card anatomy API (ADR-038)', () => {
  it('layout="row" renders the row block with title + overline', async () => {
    const el = await mount(h(Card as never, { layout: 'row', overline: 'Add-on', title: 'Web Design Retainer' }));
    expect(el.querySelector('.bds-card--layout-row')).not.toBeNull();
    expect(el.querySelector('.bds-card__row-title')?.textContent).toBe('Web Design Retainer');
    expect(el.querySelector('.bds-card__row-overline')?.textContent).toBe('Add-on');
  });

  it('layout="stack" renders the stack surface with title + overline', async () => {
    const el = await mount(h(Card as never, { layout: 'stack', overline: 'Marketing', title: 'Service one' }));
    expect(el.querySelector('.bds-card--layout-stack')).not.toBeNull();
    expect(el.querySelector('.bds-card__stack-title')?.textContent).toBe('Service one');
    const overline = el.querySelector('.bds-card__stack-overline');
    expect(overline?.textContent).toBe('Marketing');
    // Binds the emitted class to its CSS rule: the overline must anchor at its
    // natural width, not stretch in the column flex. Guards the class-name ↔
    // stylesheet rename (a `-tag`→`-overline` mismatch silently regressed this).
    expect(getComputedStyle(overline!).alignSelf).toBe('flex-start');
  });

  it('layout="stack"/"row" body copy resolves --bds-text-primary via the parity rule', async () => {
    // Body arrives as `children`, so a `<CardDescription>` there carries
    // `.bds-card-description` (--bds-text-secondary). The `.bds-card__{stack,row}-body >
    // .bds-card-description` parity rule re-asserts --bds-text-primary; without it every
    // card-grid body line silently re-styles to the lighter secondary color.
    //
    // Sentinel token values rather than `dist/tokens.css`: that file is a build
    // artifact and is absent in CI, and an undefined custom property makes every
    // `var(--text-*)` invalid at computed-value time — the assertion would then
    // pass vacuously on a shared inherited fallback.
    const tokens = document.createElement('style');
    tokens.textContent = ':root{--bds-text-primary:rgb(11,11,11);--bds-text-secondary:rgb(99,99,99)}';
    document.head.appendChild(tokens);

    for (const layout of ['stack', 'row'] as const) {
      const el = await mount(
        h(Card as never, { layout, title: 'T', children: h(CardDescription, null, 'D') }),
      );
      const color = getComputedStyle(el.querySelector('.bds-card-description')!).color;
      expect(color).toBe('rgb(11, 11, 11)');
      await act(async () => { root.unmount(); });
      host.remove();
    }

    tokens.remove();
  });

  it('layout="metric" renders the metric surface with label + value (no numeric formatting)', async () => {
    const el = await mount(h(Card as never, { layout: 'metric', overline: 'Revenue', title: '$48,250' }));
    expect(el.querySelector('.bds-card--layout-metric')).not.toBeNull();
    expect(el.querySelector('.bds-stat__label')?.textContent).toBe('Revenue');
    expect(el.querySelector('.bds-stat__value')?.textContent).toBe('$48,250');
  });

  // Operator report: portal /admin KPI row. A grid row stretches the cards to
  // the tallest; short cards must keep their label at the top, and a trailing
  // action must size to its content instead of taking half the card.
  describe('layout="metric" in a stretched row', () => {
    const row = async () => {
      const el = await mount(
        h(
          'div',
          { style: { display: 'grid', gridTemplateColumns: '300px 300px', width: 600 } },
          h(Card as never, {
            layout: 'metric',
            overline: 'Collected This Month',
            title: '$12,400',
            detail: 'Across 14 invoices',
            action: { primary: h(TextLink as never, { href: '#', size: 'sm' }, 'View billing') },
            style: { minHeight: 240 },
          }),
          h(Card as never, { layout: 'metric', overline: 'Open', title: '3' }),
        ),
      );
      const cards = el.querySelectorAll<HTMLElement>('.bds-card--layout-metric');
      return { tall: cards[0], short: cards[1] };
    };
    const labelOffset = (card: HTMLElement) =>
      card.querySelector('.bds-stat__label')!.getBoundingClientRect().top - card.getBoundingClientRect().top;

    it('top-aligns a short card stretched to the tallest card in the row', async () => {
      const { tall, short } = await row();
      expect(short.getBoundingClientRect().height).toBe(tall.getBoundingClientRect().height);
      expect(Math.abs(labelOffset(short) - labelOffset(tall))).toBeLessThan(1);
    });

    it('sizes the trailing action to its content, not half the card', async () => {
      const { tall } = await row();
      const action = tall.querySelector('.bds-card__metric-action')!.getBoundingClientRect().width;
      const content = tall.querySelector('.bds-card__metric-content')!.getBoundingClientRect().width;
      expect(action).toBeLessThan(tall.getBoundingClientRect().width * 0.4);
      expect(content).toBeGreaterThan(action);
    });
  });

  it('layout="control" renders the control block with title', async () => {
    const el = await mount(h(Card as never, { layout: 'control', title: 'Notion', description: 'D' }));
    expect(el.querySelector('.bds-card--layout-control')).not.toBeNull();
    expect(el.querySelector('.bds-card__control-title')?.textContent).toBe('Notion');
    expect(el.querySelector('.bds-card__control-description')?.textContent).toBe('D');
  });

  it('layout="metric" renders the media + detail slots (the ProductSummaryCard fold)', async () => {
    const el = await mount(h(Card as never, {
      layout: 'metric',
      media: h('span', { 'data-testid': 'glyph' }, '★'),
      overline: 'Interested in',
      title: 'Standard Logo Design',
      detail: '$650 • one time',
    }));
    expect(el.querySelector('.bds-card__metric-media')?.textContent).toBe('★');
    expect(el.querySelector('.bds-stat__detail')?.textContent).toBe('$650 • one time');
    // media/detail are additive — a plain metric still omits both.
    const plain = await mount(h(Card as never, { layout: 'metric', overline: 'X', title: '1' }));
    expect(plain.querySelector('.bds-card__metric-media')).toBeNull();
    expect(plain.querySelector('.bds-stat__detail')).toBeNull();
  });

  // #2508 — `insetPadding` picks the inset frame's --padding-* step. The
  // contract: the default (and explicit `huge`) is byte-identical to the
  // pre-prop inset (ServiceCard / ServiceLineCard consumers), and `lg` is
  // purely additive.
  describe('inset padding scale (#2508)', () => {
    // Token values live in dist/tokens.css — a build artifact absent in CI —
    // so inject sentinels; Card.css is loaded via Card.tsx's import, so the
    // .bds-card--layout-stack-inset{,-lg} rules resolve against these.
    let tokens: HTMLStyleElement;
    beforeEach(() => {
      tokens = document.createElement('style');
      tokens.textContent =
        ':root{--bds-padding-huge:48px;--bds-padding-lg:24px;--bds-gap-xl:40px;--bds-gap-lg:16px}';
      document.head.appendChild(tokens);
    });
    afterEach(() => tokens.remove());

    const insetArgs = { layout: 'stack', mediaTreatment: 'inset', title: 'T' } as const;

    it('default inset is 48px (--bds-padding-huge) with no -lg class — consumers byte-identical', async () => {
      const el = await mount(h(Card as never, insetArgs));
      const rootEl = el.firstElementChild as HTMLElement;
      expect(rootEl.className).toContain('bds-card--layout-stack-inset');
      expect(rootEl.className).not.toContain('bds-card--layout-stack-inset-lg');
      const cs = getComputedStyle(rootEl);
      expect(cs.paddingTop).toBe('48px');
      expect(cs.rowGap).toBe('40px');
    });

    it('insetPadding="huge" matches the default exactly (no -lg class, still 48px)', async () => {
      const el = await mount(h(Card as never, { ...insetArgs, insetPadding: 'huge' }));
      const rootEl = el.firstElementChild as HTMLElement;
      expect(rootEl.className).not.toContain('bds-card--layout-stack-inset-lg');
      expect(getComputedStyle(rootEl).paddingTop).toBe('48px');
    });

    it('insetPadding="lg" tightens the frame to 24px (--bds-padding-lg) + --bds-gap-lg', async () => {
      const el = await mount(h(Card as never, { ...insetArgs, insetPadding: 'lg' }));
      const rootEl = el.firstElementChild as HTMLElement;
      expect(rootEl.className).toContain('bds-card--layout-stack-inset');
      expect(rootEl.className).toContain('bds-card--layout-stack-inset-lg');
      const cs = getComputedStyle(rootEl);
      expect(cs.paddingTop).toBe('24px');
      expect(cs.rowGap).toBe('16px');
    });

    it('insetPadding is ignored for flush media (neither inset class emitted)', async () => {
      const el = await mount(
        h(Card as never, { layout: 'stack', mediaTreatment: 'flush', insetPadding: 'lg', title: 'T' }),
      );
      const rootEl = el.firstElementChild as HTMLElement;
      expect(rootEl.className).not.toContain('bds-card--layout-stack-inset');
    });
  });

  it('a layout Card never falls through to the empty default box', async () => {
    const el = await mount(h(Card as never, { layout: 'stack', title: 'Only a title' }));
    const rootEl = el.firstElementChild as HTMLElement;
    // The ADR-038 defect: an argless union Card rendered <div class="bds-card
    // bds-card--outlined bds-card--padding-md"></div> — empty. The stack layout
    // renders its surface WITH content instead.
    expect(rootEl.className).toContain('bds-card--layout-stack');
    expect(rootEl.textContent).toContain('Only a title');
  });

  it('layout="control" connectionStatus="disabled" shows "Disabled" with a neutral (non-green) Dot', async () => {
    const el = await mount(
      h(Card as never, { layout: 'control', title: 'Source', connectionStatus: 'disabled' }),
    );
    const status = el.querySelector('.bds-card__control-status--status-disabled');
    expect(status).not.toBeNull();
    expect(status?.querySelector('.bds-card__control-status-label')?.textContent).toBe('Disabled');
    expect(status?.querySelector('.bds-dot--tone-neutral')).not.toBeNull();
    expect(status?.querySelector('.bds-dot--tone-positive')).toBeNull();
  });
});
