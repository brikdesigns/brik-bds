/**
 * Tests for scripts/check-netlify-build-cmd.mjs (#2692).
 *
 * Runs the CLI against a local stub of the Netlify API (NETLIFY_API_BASE), so the
 * drift case is a real positive control: the gate must fail when the stub differs.
 */
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { afterEach, describe, expect, it } from 'vitest';
import { tomlBuildCommand } from './check-netlify-build-cmd.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const GATE = join(HERE, 'check-netlify-build-cmd.mjs');
const REAL_CMD = tomlBuildCommand(readFileSync(join(HERE, '..', 'docs-site', 'netlify.toml'), 'utf8'));

/** @type {import('node:http').Server[]} */
const servers = [];
afterEach(() => {
  for (const s of servers.splice(0)) s.close();
});

/** Stub the API with `status` and `body`; run the CLI; resolve `{ code, out }`. */
async function run({ status = 200, body, token = 't' }) {
  const server = createServer((_req, res) => {
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(body ?? {}));
  });
  servers.push(server);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const env = { ...process.env, NETLIFY_API_BASE: `http://127.0.0.1:${server.address().port}` };
  delete env.NETLIFY_AUTH_TOKEN;
  if (token) env.NETLIFY_AUTH_TOKEN = token;
  // async spawn: the stub server shares this event loop, so a sync exec would deadlock it.
  return new Promise((resolve) => {
    const child = spawn('node', [GATE], { env });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (out += d));
    child.on('close', (code) => resolve({ code, out }));
  });
}

describe('tomlBuildCommand', () => {
  it('reads [build].command, not a [context.*] override', () => {
    const toml = '[build]\n  command = "a && b"\n[context.staging]\n  command = "other"\n';
    expect(tomlBuildCommand(toml)).toBe('a && b');
  });
  it('returns null when [build] has no command', () => {
    expect(tomlBuildCommand('[context.staging]\n  command = "x"\n')).toBeNull();
  });
  it('finds the real command in docs-site/netlify.toml', () => {
    expect(REAL_CMD).toMatch(/npm run build/);
  });
});

describe('check-netlify-build-cmd CLI', () => {
  it('passes when the live command matches', async () => {
    const r = await run({ body: { build_settings: { cmd: REAL_CMD } } });
    expect(r.code).toBe(0);
  });
  it('fails when the live command drifted', async () => {
    const r = await run({ body: { build_settings: { cmd: `${REAL_CMD} && echo drift` } } });
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/drifted/);
  });
  it('fails closed without a token', async () => {
    const r = await run({ token: '', body: { build_settings: { cmd: REAL_CMD } } });
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/NETLIFY_AUTH_TOKEN/);
  });
  it('fails closed on an API error', async () => {
    const r = await run({ status: 401 });
    expect(r.code).toBe(1);
  });
  it('fails closed when build_settings.cmd is absent', async () => {
    const r = await run({ body: { build_settings: {} } });
    expect(r.code).toBe(1);
  });
});
