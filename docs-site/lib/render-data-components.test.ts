import { createElement, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { renderDataComponents, type DataComponent } from './render-data-components';

// Stand-ins for a shared data component: one reads a string prop, one reads
// data the page imported (`scale={spaceScale}` in the text).
const Bridge: DataComponent = ({ kind }) =>
  createElement(
    'table',
    null,
    createElement('thead', null, createElement('tr', null, createElement('th', null, 'Mood'))),
    createElement('tbody', null, createElement('tr', null, createElement('td', null, String(kind)))),
  );

const Scale: DataComponent = ({ scale }) =>
  createElement(
    'ul',
    null,
    Object.entries(scale as Record<string, string>).map(([step, value]) =>
      createElement('li', { key: step }, createElement('code', null, `--space-${step}`), ' ', value),
    ),
  );

const components = new Map<string, DataComponent>([
  ['Bridge', Bridge],
  ['Scale', Scale],
]);

const page = (...children: ReactNode[]) => createElement('div', null, ...children);

describe('renderDataComponents', () => {
  it('renders a shared component with string props', () => {
    const out = renderDataComponents(
      '<Bridge kind="calm" />\n',
      page(createElement(Bridge, { kind: 'calm' })),
      components,
      '/docs/test',
    );
    expect(out).toBe('| Mood |\n| - |\n| calm |\n');
  });

  it('resolves an expression prop from the compiled page', () => {
    const out = renderDataComponents(
      '<Scale scale={spaceScale} />\n',
      page(createElement(Scale, { scale: { '100': '4px', '200': '8px' } })),
      components,
      '/docs/test',
    );
    expect(out).toBe('* `--space-100` 4px\n* `--space-200` 8px\n');
  });

  it('leaves a not-data component as written', () => {
    const markdown = '<Callout type="warn">\n  Keep this.\n</Callout>\n\n<Bridge kind="calm" />\n';
    const out = renderDataComponents(
      markdown,
      page(createElement('aside', null, 'Keep this.'), createElement(Bridge, { kind: 'calm' })),
      components,
      '/docs/test',
    );
    expect(out.startsWith('<Callout type="warn">\n  Keep this.\n</Callout>\n\n')).toBe(true);
    expect(out).not.toContain('<Bridge');
  });

  it('returns text outside a data tag byte for byte', () => {
    const before = '# Title\n\nA  line   with\tspacing, `code` and | pipes |.\n\n';
    const after = '\n\n* a list\n\n<Callout>left alone</Callout>\n\n  trailing  \n';
    const out = renderDataComponents(
      `${before}<Scale scale={spaceScale} />${after}`,
      page(createElement(Scale, { scale: { '100': '4px' } })),
      components,
      '/docs/test',
    );
    expect(out).toBe(`${before}* \`--space-100\` 4px${after}`);
  });

  it('pairs repeated tags with their props in document order', () => {
    const out = renderDataComponents(
      '<Bridge kind="calm" />\n\n<Bridge kind="bold" />\n',
      page(createElement(Bridge, { kind: 'calm' }), createElement(Bridge, { kind: 'bold' })),
      components,
      '/docs/test',
    );
    expect(out.indexOf('calm')).toBeLessThan(out.indexOf('bold'));
  });

  it('fails, naming the page and tag, when a prop cannot be resolved', () => {
    expect(() =>
      renderDataComponents('<Scale scale={spaceScale} />\n', page(), components, '/docs/test'),
    ).toThrow('/docs/test: <Scale> appears 1 time(s) in the Markdown but 0 time(s) in the compiled page');
  });

  it('does not parse a page that names no data component', () => {
    // Not valid MDX: an unclosed `<T>` like the one in a generic type signature.
    const markdown = '| type | `Array<T>` |\n| - | - |\n\nList<T> of rows\n';
    expect(renderDataComponents(markdown, page(), components, '/docs/test')).toBe(markdown);
  });
});
