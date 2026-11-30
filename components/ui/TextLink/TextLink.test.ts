/**
 * TextLink `external` (#3430) — one external affordance: arrow-up-right glyph
 * plus target/rel. JSX is avoided (the `components` vitest project globs `*.test.ts`).
 */
import { describe, it, expect, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { TextLink } from './TextLink';

vi.mock('@iconify/react', () => ({
  Icon: ({ icon }: { icon: string }) => createElement('i', { 'data-icon': icon }),
}));

const html = (props: Record<string, unknown>) =>
  renderToStaticMarkup(createElement(TextLink as never, props, 'Docs'));

describe('TextLink external', () => {
  it('renders arrow-up-right in the after slot with target + rel', () => {
    const markup = html({ href: 'https://example.com', external: true });
    expect(markup).toContain('target="_blank"');
    expect(markup).toContain('rel="noopener noreferrer"');
    expect(markup).toContain('bds-text-link-icon-after');
    expect(markup).toContain('data-icon="ph:arrow-up-right"');
  });

  it('adds nothing without external', () => {
    const markup = html({ href: '/x' });
    expect(markup).not.toContain('target=');
    expect(markup).not.toContain('arrow-up-right');
  });
});
