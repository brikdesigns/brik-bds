import { describe, it, expect, afterEach } from 'vitest';
import { page } from 'vitest/browser';
import spacingCss from './modes-spacing.css?raw';
import typographyCss from './modes-typography.css?raw';

/**
 * ADR-051 § 4 device-to-mode map, in a real browser at a real viewport. Runs under
 * the `components-browser` project.
 *
 * The CSS is mounted the way a consumer mounts it: mode blocks in `bds-tokens`,
 * a Brand Kit's values in `client-theme`, which is the later layer.
 */

const BASE = `
  :root { --bds-padding-md: 16px; --bds-padding-lg: 24px; --bds-heading-md: 20px; }
`;
// The brand sets padding-md only; padding-lg is left to Foundations.
const BRAND = `:root { --bds-padding-md: 99px; }`;

let styleEl: HTMLStyleElement | null = null;

function mount(html: string, attrs: Record<string, string>) {
  styleEl = document.createElement('style');
  styleEl.textContent = [
    '@layer bds-tokens, client-theme;',
    `@layer bds-tokens { ${BASE} ${spacingCss} ${typographyCss} }`,
    `@layer client-theme { ${BRAND} }`,
  ].join('\n');
  document.head.appendChild(styleEl);
  for (const [k, v] of Object.entries(attrs)) document.documentElement.setAttribute(k, v);
  document.body.innerHTML = html;
}

const read = (el: Element, prop: string) => getComputedStyle(el).getPropertyValue(prop).trim();

afterEach(() => {
  styleEl?.remove();
  styleEl = null;
  for (const a of ['data-mode-spacing-mobile', 'data-mode-typography-mobile', 'data-mode-spacing']) {
    document.documentElement.removeAttribute(a);
  }
  document.body.innerHTML = '';
});

describe('device-to-mode map (ADR-051 § 4)', () => {
  it('375px: a token the brand did not set takes the compact value; a token it set keeps the brand value', async () => {
    await page.viewport(375, 800);
    mount('<div id="probe"></div>', { 'data-mode-spacing-mobile': 'compact' });
    const probe = document.getElementById('probe')!;
    expect(read(probe, '--bds-padding-lg')).toBe('16px'); // compact; Foundations default is 24px
    expect(read(probe, '--bds-padding-md')).toBe('99px'); // brand-set, invariant at every width
  });

  it('1024px: the same attribute does nothing above the tablet rung', async () => {
    await page.viewport(1024, 800);
    mount('<div id="probe"></div>', { 'data-mode-spacing-mobile': 'compact' });
    const probe = document.getElementById('probe')!;
    expect(read(probe, '--bds-padding-lg')).toBe('24px');
    expect(read(probe, '--bds-padding-md')).toBe('99px');
  });

  it('375px: the mobile pick wins over a different site-wide mode, including a token equal to the default', async () => {
    await page.viewport(375, 800);
    mount('<div id="probe"></div>', {
      'data-mode-spacing': 'spacious',
      'data-mode-spacing-mobile': 'compact',
    });
    expect(read(document.getElementById('probe')!, '--bds-padding-lg')).toBe('16px');
  });

  it('375px: typography takes the same switch', async () => {
    await page.viewport(375, 800);
    mount('<div id="probe"></div>', { 'data-mode-typography-mobile': 'compact' });
    const probe = document.getElementById('probe')!;
    expect(read(probe, '--bds-heading-md')).not.toBe('20px'); // the compact value replaces the base
  });
});
