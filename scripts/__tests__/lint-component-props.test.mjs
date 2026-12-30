import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(__dirname, '..', 'lint-component-props.mjs');

// Hermetic fixture: its own root with a tsconfig + a component .tsx + a docs
// tree. `--root` points tsconfig + marker resolution at it; `--files` selects
// the MDX. The component uses no JSX/React imports so no extra deps are needed.
let root;

const COMPONENT = `
export type WidgetSize = 'sm' | 'md' | 'lg';
export type WidgetSpan = 1 | 2 | 3 | 'auto-fit' | 'auto-fill';
export type WidgetLevel = 1 | 2 | 3;

export interface WidgetProps {
  /** style variant */
  variant?: 'a' | 'b';
  size?: WidgetSize;
  span?: WidgetSpan;
  level?: WidgetLevel;
  count?: number;
  loading?: boolean;
  label: string;
  onChange?: (value: string) => void;
}

export function Widget(props: WidgetProps) {
  const { variant = 'a', size = 'md', count = 3, loading = false } = props;
  return null;
}
`;

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'proptable-'));
  writeFileSync(
    join(root, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: { strict: true, skipLibCheck: true, noEmit: true, moduleResolution: 'node', target: 'ES2020' },
    }),
  );
  mkdirSync(join(root, 'components', 'ui', 'Widget'), { recursive: true });
  writeFileSync(join(root, 'components', 'ui', 'Widget', 'Widget.tsx'), COMPONENT);
  mkdirSync(join(root, 'docs'), { recursive: true });
});

afterAll(() => rmSync(root, { recursive: true, force: true }));

const ALL_PROPS = ['variant', 'size', 'span', 'level', 'count', 'loading', 'label', 'onChange'];

// Every prop opted out of the coverage check. The tests below each document ONE
// row to isolate a single axis (type, default, note-stripping); without this
// they would all also trip `undocumented-prop` on the other seven props, which
// is a different axis with its own tests (§ Coverage).
const MARKER = `{/* props-check: WidgetProps @ components/ui/Widget/Widget.tsx omit=${ALL_PROPS.join(',')} */}`;

// Build a docs page whose single prop table has the given rows, run the linter,
// return { code, json }. `marker` overrides the default all-omitted marker.
function run(rows, marker = MARKER) {
  const mdx =
    `# Widget\n\n## API\n\n${marker}\n` +
    `| Prop | Type | Default |\n|---|---|---|\n${rows.join('\n')}\n`;
  const file = join(root, 'docs', 'widget.mdx');
  writeFileSync(file, mdx);
  let code = 0;
  let stdout = '';
  try {
    stdout = execFileSync('node', [SCRIPT, '--json', '--root', root, '--files', file], { encoding: 'utf8' });
  } catch (err) {
    code = err.status ?? 1;
    stdout = err.stdout?.toString() ?? '';
  }
  return { code, json: JSON.parse(stdout) };
}

const kinds = (json) => json.violations.map((v) => `${v.prop}:${v.kind}`);

describe('lint-component-props', () => {
  it('passes an accurate table (alias, expanded union, defaults, function, required)', () => {
    const { code, json } = run([
      "| `variant` | `'a' \\| 'b'` | `'a'` |",
      '| `size` | `WidgetSize` | `\'md\'` |',            // alias form
      '| `count` | `number` | `3` |',
      '| `loading` | `boolean` | `false` |',
      '| `label` | `string` *(required)* | — |',
      '| `onChange` | `(value: string) => void` | — |', // function: type-check skipped
    ]);
    expect(json.violations).toEqual([]);
    expect(code).toBe(0);
  });

  it('accepts the expanded literal union for an aliased source type', () => {
    const { code } = run(["| `size` | `'sm' \\| 'md' \\| 'lg'` | `'md'` |"]);
    expect(code).toBe(0);
  });

  // ── Mixed literal-kind unions (#1917) ────────────────────────────────────
  // A union of numeric literals — or numeric mixed with string, the
  // `GridColumns` shape — is the same authoring style as an all-string union,
  // and a docs page spells it out for the same reason.

  it('accepts an expanded union mixing numeric and string literals', () => {
    const { code, json } = run(["| `span` | `1 \\| 2 \\| 3 \\| 'auto-fit' \\| 'auto-fill'` | — |"]);
    expect(json.violations).toEqual([]);
    expect(code).toBe(0);
  });

  it('accepts an all-numeric expanded union', () => {
    const { code } = run(['| `level` | `1 \\| 2 \\| 3` | — |']);
    expect(code).toBe(0);
  });

  it('accepts the alias name for a mixed-literal union too', () => {
    const { code } = run(['| `span` | `WidgetSpan` | — |']);
    expect(code).toBe(0);
  });

  it('FAILS on a wrong member in a numeric union — widening is not blanket acceptance', () => {
    const { code, json } = run(['| `level` | `1 \\| 2 \\| 3 \\| 4` | — |']);
    expect(code).toBe(1);
    expect(kinds(json)).toContain('level:type-mismatch');
  });

  it('accepts union members in any order', () => {
    const { code } = run(["| `size` | `'lg' \\| 'sm' \\| 'md'` | `'md'` |"]);
    expect(code).toBe(0);
  });

  it('FAILS on a phantom prop (renamed / removed)', () => {
    const { code, json } = run(['| `variantt` | `\'a\' \\| \'b\'` | `\'a\'` |']);
    expect(code).toBe(1);
    expect(kinds(json)).toContain('variantt:phantom-prop');
  });

  it('FAILS on a wrong type', () => {
    const { code, json } = run(['| `count` | `string` | `3` |']);
    expect(code).toBe(1);
    expect(kinds(json)).toContain('count:type-mismatch');
  });

  // ── Trailing type notes (#1916) ──────────────────────────────────────────
  // A note carries what the source type cannot — a unit, a slot's concrete
  // shape, an example. It is stripped only as a fallback, so it can add
  // information without ever masking drift.

  it('accepts a trailing type note when the remainder matches source', () => {
    const { code, json } = run([
      '| `count` | `number (ms)` | `3` |',
      "| `size` | `WidgetSize (t-shirt scale)` | `'md'` |",
      '| `label` | `string (e.g. \'Save\')` | — |',
    ]);
    expect(json.violations).toEqual([]);
    expect(code).toBe(0);
  });

  it('strips the note before the union sort, so a `|` inside it is inert', () => {
    const { code } = run(['| `count` | `number (ms \\| s)` | `3` |']);
    expect(code).toBe(0);
  });

  it('FAILS on a wrong type inside a note — the note must not mask drift', () => {
    const { code, json } = run(['| `count` | `string (ms)` | `3` |']);
    expect(code).toBe(1);
    expect(kinds(json)).toContain('count:type-mismatch');
  });

  it('reports the cell as written, never the stripped form', () => {
    const { json } = run(['| `count` | `string (ms)` | `3` |']);
    expect(json.violations[0].detail).toContain('"string (ms)"');
  });

  it('only strips a TRAILING note — a leading one still fails', () => {
    const { code, json } = run(['| `count` | `(ms) number` | `3` |']);
    expect(code).toBe(1);
    expect(kinds(json)).toContain('count:type-mismatch');
  });

  it('FAILS on a wrong default', () => {
    const { code, json } = run(["| `size` | `WidgetSize` | `'sm'` |"]);
    expect(code).toBe(1);
    expect(kinds(json)).toContain('size:default-mismatch');
  });

  it('does not default-check a prop with no source default (no false positive)', () => {
    // `label` has no destructured default; documenting one must not flag.
    const { code } = run(['| `label` | `string` | `\'hi\'` |']);
    expect(code).toBe(0);
  });

  it('existence-checks every name in a multi-prop cell', () => {
    const { code, json } = run(['| `variant` / `ghost` | `boolean` | — |']);
    expect(code).toBe(1);
    expect(kinds(json)).toContain('ghost:phantom-prop');
    expect(kinds(json)).not.toContain('variant:phantom-prop');
  });

  it('exits 2 when a marker points at a missing type', () => {
    const mdx = `# X\n\n{/* props-check: NopeProps @ components/ui/Widget/Widget.tsx */}\n| Prop | Type | Default |\n|---|---|---|\n| \`label\` | \`string\` | — |\n`;
    const file = join(root, 'docs', 'bad.mdx');
    writeFileSync(file, mdx);
    let code = 0;
    try {
      execFileSync('node', [SCRIPT, '--json', '--root', root, '--files', file], { encoding: 'utf8' });
    } catch (err) {
      code = err.status ?? 1;
    }
    expect(code).toBe(2);
  });

  it('is a no-op when no markers are present', () => {
    const mdx = '# X\n\n| Prop | Type | Default |\n|---|---|---|\n| `whatever` | `nope` | — |\n';
    const file = join(root, 'docs', 'unmarked.mdx');
    writeFileSync(file, mdx);
    const stdout = execFileSync('node', [SCRIPT, '--json', '--root', root, '--files', file], { encoding: 'utf8' });
    expect(JSON.parse(stdout).violations).toEqual([]);
  });

  // ── Coverage: every own-declared prop is documented somewhere ─────────────
  // The reverse of the existence check. `getPropertiesOfType` resolves the full
  // structural type, so this axis can only work off the props DECLARED on the
  // type — inherited HTML attributes are not the component's own contract.

  const BARE = '{/* props-check: WidgetProps @ components/ui/Widget/Widget.tsx */}';

  it('FAILS on a prop declared in source but absent from the table', () => {
    const { code, json } = run(["| `variant` | `'a' \\| 'b'` | `'a'` |"], BARE);
    expect(code).toBe(1);
    expect(kinds(json)).toContain('size:undocumented-prop');
    expect(kinds(json)).toContain('onChange:undocumented-prop');
    expect(kinds(json)).not.toContain('variant:undocumented-prop');
  });

  it('passes when every declared prop has a row', () => {
    const { code, json } = run([
      "| `variant` | `'a' \\| 'b'` | `'a'` |",
      "| `size` | `WidgetSize` | `'md'` |",
      '| `span` | `WidgetSpan` | — |',
      '| `level` | `WidgetLevel` | — |',
      '| `count` | `number` | `3` |',
      '| `loading` | `boolean` | `false` |',
      '| `label` | `string` *(required)* | — |',
      '| `onChange` | `(value: string) => void` | — |',
    ], BARE);
    expect(json.violations).toEqual([]);
    expect(code).toBe(0);
  });

  it('counts a prop documented in a multi-name cell as covered', () => {
    const { code, json } = run([
      "| `variant` / `size` | `'a' \\| 'b'` | — |",
      '| `span` | `WidgetSpan` | — |',
      '| `level` | `WidgetLevel` | — |',
      '| `count` | `number` | `3` |',
      '| `loading` | `boolean` | `false` |',
      '| `label` | `string` *(required)* | — |',
      '| `onChange` | `(value: string) => void` | — |',
    ], BARE);
    expect(kinds(json)).not.toContain('size:undocumented-prop');
    expect(code).toBe(0);
  });

  it('honours omit= for a deliberately-uncurated prop', () => {
    const marker =
      '{/* props-check: WidgetProps @ components/ui/Widget/Widget.tsx omit=span,level,onChange */}';
    const { code, json } = run([
      "| `variant` | `'a' \\| 'b'` | `'a'` |",
      "| `size` | `WidgetSize` | `'md'` |",
      '| `count` | `number` | `3` |',
      '| `loading` | `boolean` | `false` |',
      '| `label` | `string` *(required)* | — |',
    ], marker);
    expect(json.violations).toEqual([]);
    expect(code).toBe(0);
  });

  it('does not require inherited HTML attributes', () => {
    // WidgetProps declares 8 props and inherits nothing; a type that spreads
    // HTMLAttributes must not have its hundreds of DOM props required.
    mkdirSync(join(root, 'components', 'ui', 'Spread'), { recursive: true });
    writeFileSync(
      join(root, 'components', 'ui', 'Spread', 'Spread.tsx'),
      `import type { HTMLAttributes } from 'react';
export interface SpreadProps extends HTMLAttributes<HTMLDivElement> {
  tone?: 'a' | 'b';
}
export function Spread(props: SpreadProps) { return null; }
`,
    );
    const mdx =
      '# Spread\n\n{/* props-check: SpreadProps @ components/ui/Spread/Spread.tsx */}\n' +
      "| Prop | Type | Default |\n|---|---|---|\n| `tone` | `'a' \\| 'b'` | — |\n";
    const file = join(root, 'docs', 'spread.mdx');
    writeFileSync(file, mdx);
    const stdout = execFileSync('node', [SCRIPT, '--json', '--root', root, '--files', file], { encoding: 'utf8' });
    expect(JSON.parse(stdout).violations).toEqual([]);
  });

  it('does not require className / style — the passthrough sentence covers them', () => {
    mkdirSync(join(root, 'components', 'ui', 'Passthru'), { recursive: true });
    writeFileSync(
      join(root, 'components', 'ui', 'Passthru', 'Passthru.tsx'),
      `export interface PassthruProps {
  tone?: 'a' | 'b';
  className?: string;
  style?: Record<string, string>;
}
export function Passthru(props: PassthruProps) { return null; }
`,
    );
    const mdx =
      '# Passthru\n\n{/* props-check: PassthruProps @ components/ui/Passthru/Passthru.tsx */}\n' +
      "| Prop | Type | Default |\n|---|---|---|\n| `tone` | `'a' \\| 'b'` | — |\n";
    const file = join(root, 'docs', 'passthru.mdx');
    writeFileSync(file, mdx);
    const stdout = execFileSync('node', [SCRIPT, '--json', '--root', root, '--files', file], { encoding: 'utf8' });
    expect(JSON.parse(stdout).violations).toEqual([]);
  });

  it('treats several tables for one type as one curation surface', () => {
    // Button / LinkButton / IconButton are three curated views of ButtonProps;
    // a prop documented in any of them is documented.
    const mdx =
      '# Widget\n\n## A\n\n' + BARE + '\n' +
      "| Prop | Type | Default |\n|---|---|---|\n| `variant` | `'a' \\| 'b'` | `'a'` |\n" +
      "| `size` | `WidgetSize` | `'md'` |\n| `span` | `WidgetSpan` | — |\n" +
      '| `level` | `WidgetLevel` | — |\n\n## B\n\n' + BARE + '\n' +
      '| Prop | Type | Default |\n|---|---|---|\n| `count` | `number` | `3` |\n' +
      '| `loading` | `boolean` | `false` |\n| `label` | `string` *(required)* | — |\n' +
      '| `onChange` | `(value: string) => void` | — |\n';
    const file = join(root, 'docs', 'split.mdx');
    writeFileSync(file, mdx);
    const stdout = execFileSync('node', [SCRIPT, '--json', '--root', root, '--files', file], { encoding: 'utf8' });
    expect(JSON.parse(stdout).violations).toEqual([]);
  });
});

// ── Docs name only real exports (#2700) ───────────────────────────────────────

describe('lint-component-props — docs names must be real exports', () => {
  let xroot;

  beforeAll(() => {
    xroot = mkdtempSync(join(tmpdir(), 'docnames-'));
    writeFileSync(join(xroot, 'tsconfig.json'), JSON.stringify({ compilerOptions: { noEmit: true } }));
    mkdirSync(join(xroot, 'components', 'ui', 'Real'), { recursive: true });
    writeFileSync(join(xroot, 'components', 'ui', 'Real', 'Real.tsx'), 'export const Real = 1;\nexport const Direct = 2;\n');
    writeFileSync(join(xroot, 'components', 'ui', 'Real', 'index.ts'), "export * from './Real';\nexport { Direct as Renamed } from './Real';\n");
    writeFileSync(join(xroot, 'components', 'ui', 'index.ts'), "export * from './Real';\n");
    // Entry re-exports ui via `export *` AND exports a name directly.
    writeFileSync(join(xroot, 'components', 'index.ts'), "export * from './ui';\nexport const Top = 3;\n");
    mkdirSync(join(xroot, 'docs'), { recursive: true });
  });
  afterAll(() => rmSync(xroot, { recursive: true, force: true }));

  const check = (mdx) => {
    const file = join(xroot, 'docs', 'page.mdx');
    writeFileSync(file, mdx);
    let code = 0;
    let stdout = '';
    try {
      stdout = execFileSync('node', [SCRIPT, '--json', '--root', xroot, '--files', file], { encoding: 'utf8' });
    } catch (err) {
      code = err.status ?? 1;
      stdout = err.stdout?.toString() ?? '';
    }
    const json = JSON.parse(stdout);
    return { code, names: json.violations.filter((v) => v.kind === 'absent-export').map((v) => v.prop) };
  };

  it('passes real exports (re-exported, renamed, direct) in JSX and bds imports', () => {
    const r = check(
      "```tsx\nimport { Real, Renamed, Top } from '@brikdesigns/bds';\n<Real><Renamed /><Top /></Real>\n```\n",
    );
    expect(r).toEqual({ code: 0, names: [] });
  });

  it('flags an absent JSX tag and an absent bds import (red)', () => {
    const r = check("```tsx\nimport { Ghost } from '@brikdesigns/bds';\n<Real><Split /></Real>\n```\n");
    expect(r.code).toBe(1);
    expect(r.names.sort()).toEqual(['Ghost', 'Split']);
  });

  it('flags an absent name in a Component table column, not in prose', () => {
    const r = check(
      '| Layer | Component |\n|---|---|\n| Layout | `Real`, `Row` |\n\nProse naming `Stat` and <Spec /> is fine.\n',
    );
    expect(r.names).toEqual(['Row']);
  });

  it('does not flag generics, locally declared tags, or other-module imports', () => {
    const r = check(
      "```tsx\nimport { Link } from 'next/link';\nfunction Mine() { return null; }\n" +
      'const [x] = useState<Thing[]>([]);\n<Link><Mine /></Link>\n```\n',
    );
    expect(r).toEqual({ code: 0, names: [] });
  });

  it('ignores non-code fences and allowlisted names (Icon pattern, retired)', () => {
    const r = check(
      '```html\n<Nope />\n```\n\n```tsx\n<Real icon={<PlusIcon />} />\n<AlertBanner />\n```\n',
    );
    expect(r).toEqual({ code: 0, names: [] });
  });
});

// ── values-check / const-check / css-check (#3808) ─────────────────────────────
// Three more table kinds that repeat a set code owns. Each test that expects a
// pass has a twin that drifts one row and expects the failure, so a green run
// shows the check could have said otherwise.
describe('source tables', () => {
  const run2 = (marker, rows, header = '| Key | Use |') => {
    const file = join(root, 'docs', 'source-table.mdx');
    writeFileSync(file, `${marker}\n\n${header}\n|---|---|\n${rows.join('\n')}\n`);
    let code = 0;
    let stdout = '';
    try {
      stdout = execFileSync('node', [SCRIPT, '--json', '--root', root, '--files', file], { encoding: 'utf8' });
    } catch (err) {
      code = err.status ?? 1;
      stdout = err.stdout?.toString() ?? '';
    }
    return { code, json: JSON.parse(stdout) };
  };

  beforeAll(() => {
    writeFileSync(
      join(root, 'components', 'ui', 'Widget', 'tones.ts'),
      [
        "export const WIDGET_TONES = { calm: 1, loud: 2 } as const;",
        "export const WIDGET_LINES = ['brand', 'back-office'] as const;",
      ].join('\n'),
    );
    writeFileSync(
      join(root, 'components', 'ui', 'Widget', 'Widget.css'),
      '.bds-widget { gap: var(--bds-widget-gap, 4px); --bds-widget-tint: red; }\n',
    );
  });

  const VALUES = '{/* values-check: WidgetSize @ components/ui/Widget/Widget.tsx */}';
  const CONST_OBJ = '{/* const-check: WIDGET_TONES @ components/ui/Widget/tones.ts */}';
  const CONST_ARR = '{/* const-check: WIDGET_LINES @ components/ui/Widget/tones.ts */}';
  const CSS = '{/* css-check: Widget @ components/ui/Widget/Widget.css */}';

  it('passes a values table that names every member, with a (default) note', () => {
    const { code, json } = run2(VALUES, ['| `sm` | Small |', '| `md` (default) | Medium |', '| `lg` | Large |']);
    expect(json.violations).toEqual([]);
    expect(json.tables).toBe(1);
    expect(code).toBe(0);
  });

  it('FAILS a values table with a member the type does not hold', () => {
    const { code, json } = run2(VALUES, ['| `sm` | S |', '| `md` | M |', '| `lg` | L |', '| `xl` | XL |']);
    expect(code).toBe(1);
    expect(kinds(json)).toContain('xl:values-phantom');
  });

  it('FAILS a values table that leaves a member out, and omit= lifts it', () => {
    const rows = ['| `sm` | S |', '| `md` | M |'];
    expect(kinds(run2(VALUES, rows).json)).toContain('lg:values-undocumented');
    const omitted = VALUES.replace(' */}', ' omit=lg */}');
    expect(run2(omitted, rows).code).toBe(0);
  });

  it('reads numeric literal members of a type', () => {
    const marker = '{/* values-check: WidgetLevel @ components/ui/Widget/Widget.tsx */}';
    expect(run2(marker, ['| `1` | a |', '| `2` | b |', '| `3` | c |']).code).toBe(0);
    expect(kinds(run2(marker, ['| `1` | a |', '| `2` | b |', '| `3` | c |', '| `4` | d |']).json)).toContain('4:values-phantom');
  });

  it('passes a const table for an object literal and FAILS a drifted row', () => {
    expect(run2(CONST_OBJ, ['| `calm` | a |', '| `loud` | b |']).code).toBe(0);
    const bad = run2(CONST_OBJ, ['| `calm` | a |', '| `shout` | b |']);
    expect(bad.code).toBe(1);
    expect(kinds(bad.json)).toEqual(expect.arrayContaining(['shout:const-phantom', 'loud:const-undocumented']));
  });

  it('reads a plain-text key as lowercase with hyphens (array const)', () => {
    expect(run2(CONST_ARR, ['| Brand | a |', '| Back Office | b |']).code).toBe(0);
    expect(kinds(run2(CONST_ARR, ['| Brand | a |', '| Backoffice | b |']).json)).toContain('backoffice:const-phantom');
  });

  it('passes a css table for a declared and a read property, FAILS an unknown one', () => {
    expect(run2(CSS, ['| `--bds-widget-gap` | `4px` |', '| `--bds-widget-tint` | `red` |']).code).toBe(0);
    const bad = run2(CSS, ['| `--bds-widget-gap` | `4px` |', '| `--bds-widget-hue` | `red` |']);
    expect(bad.code).toBe(1);
    expect(kinds(bad.json)).toContain('--bds-widget-hue:css-phantom');
  });

  it('does not demand a row for every property the css holds (curated subset)', () => {
    expect(run2(CSS, ['| `--bds-widget-gap` | `4px` |']).code).toBe(0);
  });

  it('FAILS when the marker names a type or file that is not there', () => {
    const noType = run2('{/* values-check: Nope @ components/ui/Widget/Widget.tsx */}', ['| `a` | b |']);
    expect(kinds(noType.json)).toContain('Nope:source-unresolved');
    const noFile = run2('{/* const-check: X @ components/ui/Widget/missing.ts */}', ['| `a` | b |']);
    expect(kinds(noFile.json)).toContain('components/ui/Widget/missing.ts:source-missing');
  });

  it('FAILS a marker that does not parse, so a typo cannot switch the check off', () => {
    const { code, json } = run2('{/* css-check: Widget */}', ['| `--a` | b |']);
    expect(code).toBe(1);
    expect(kinds(json)).toContain('marker:marker-malformed');
  });
});
