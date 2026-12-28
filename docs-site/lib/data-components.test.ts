import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DATA_COMPONENTS } from './data-components';

// The unprefixed components `getMDXComponents` registers itself, read from its
// source: importing the registry would load the whole BDS bundle and the
// client components under Node. Shorthand entries (`SpacingScale,`) are the
// registered names; the `...defaultMdxComponents` spread, the `BDS:` namespace
// and the `...extra` spread are not.
const source = readFileSync(new URL('./mdx-components.tsx', import.meta.url), 'utf8');
const body = source.slice(source.indexOf('export function getMDXComponents'));
const registered = [...body.slice(0, body.indexOf('\n}\n')).matchAll(/^\s+([A-Z]\w*),$/gm)].map(
  ([, name]) => name,
);

describe('DATA_COMPONENTS', () => {
  it('classifies every component mdx-components.tsx registers', () => {
    const missing = registered.filter((name) => !(name in DATA_COMPONENTS));
    expect(missing).toEqual([]);
    expect(registered.length).toBe(32);
  });

  it('lists no component that is not registered', () => {
    const extra = Object.keys(DATA_COMPONENTS).filter((name) => !registered.includes(name));
    expect(extra).toEqual([]);
  });
});
