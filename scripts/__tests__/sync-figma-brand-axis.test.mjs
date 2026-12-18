import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

// ADR-051 § 6 (#3587): `sync-figma-mcp.js --library=brand-kit` writes a Brand Kit
// `{axis}/value` set instead of filing it under unknownSets, and exits 1 naming a
// variable that is not a Foundations name for the axis or that aliases anything
// but a primitive. Drives the CLI against temp-dir fixtures via --target.

const REPO_ROOT = resolve(import.meta.dirname, '..', '..');
const SYNC = resolve(REPO_ROOT, 'scripts', 'sync-figma-mcp.js');

let dir;
beforeAll(() => { dir = mkdtempSync(join(tmpdir(), 'sync-brand-axis-')); });
afterAll(() => { rmSync(dir, { recursive: true, force: true }); });

// A pull dump for one `border-radius` collection whose single mode is `value`.
function pullDump(variables) {
  return {
    totalCollections: 1,
    collections: [
      {
        name: 'border-radius',
        modes: [{ name: 'value', modeId: 'm1' }],
        variables: variables.map(({ name, value }, i) => ({
          id: `VariableID:${i}`,
          name,
          resolvedType: 'FLOAT',
          valuesByMode: { m1: value },
          description: '',
          scopes: [],
        })),
      },
    ],
  };
}

function runSync(name, variables, extra = []) {
  const target = join(dir, `${name}-kit.json`);
  const input = join(dir, `${name}-pull.json`);
  writeFileSync(target, JSON.stringify({
    $metadata: { tokenSetOrder: ['primitives/value'] },
    'primitives/value': {},
  }));
  writeFileSync(input, JSON.stringify(pullDump(variables)));
  const res = spawnSync(
    'node',
    [SYNC, input, '--library=brand-kit', `--target=${target}`, '--no-merge', '--no-prune', ...extra],
    { cwd: REPO_ROOT, encoding: 'utf8' },
  );
  return { res, kit: JSON.parse(readFileSync(target, 'utf8')) };
}

describe('sync-figma-mcp — Brand Kit axis sets (#3587)', () => {
  it('writes a {axis}/value set and orders it, not unknownSets', () => {
    const { res, kit } = runSync('ok', [{ name: 'md', value: 400 }]);
    expect(res.status).toBe(0);
    expect(res.stdout + res.stderr).not.toMatch(/missing from tokens-studio/);
    expect(kit['border-radius/value'].md.$value).toBe(400);
    expect(kit.$metadata.tokenSetOrder).toContain('border-radius/value');
  });

  it('fails naming a variable that is not a Foundations name', () => {
    const { res, kit } = runSync('badname', [{ name: 'squircle', value: 4 }]);
    expect(res.status).toBe(1);
    expect(res.stderr).toMatch(/"squircle" is not a Foundations border-radius name/);
    expect(kit['border-radius/value']).toBeUndefined();
  });

  it('fails naming a variable that aliases a non-primitive', () => {
    const { res } = runSync('badalias', [{ name: 'md', value: '{border-radius.soft.md}' }]);
    expect(res.status).toBe(1);
    expect(res.stderr).toMatch(/"md" aliases \{border-radius\.soft\.md\}, which is not a primitive/);
  });

  it('accepts a variable that aliases a primitive', () => {
    const { res, kit } = runSync('goodalias', [{ name: 'md', value: '{border-radius.600}' }]);
    expect(res.status).toBe(0);
    expect(kit['border-radius/value'].md.$value).toBe('{border-radius.600}');
  });
});
