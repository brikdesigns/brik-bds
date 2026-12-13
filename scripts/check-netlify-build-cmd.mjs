#!/usr/bin/env node
/**
 * Netlify build-command drift check (#2692) — `docs-site/netlify.toml`'s
 * `[build].command` must equal the live `brik-bds-docs` site's
 * `build_settings.cmd`, so the two can never silently diverge again (the
 * falsified premise behind #2624). Complements check-docs-surfaces.mjs, which
 * only probes the deployed routes.
 *
 * Fails closed: no NETLIFY_AUTH_TOKEN, an API error, or a missing field is a
 * failure, never a pass.
 *
 * Usage: NETLIFY_AUTH_TOKEN=… node scripts/check-netlify-build-cmd.mjs
 * Env:   NETLIFY_SITE_ID   site id or name (default: brik-bds-docs.netlify.app)
 *        NETLIFY_API_BASE  API origin (default: https://api.netlify.com), for tests
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const TOML = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs-site', 'netlify.toml');

/** The `command` string of the `[build]` table — not a `[context.*]` override. */
export function tomlBuildCommand(toml) {
  let inBuild = false;
  for (const line of toml.split('\n')) {
    const table = line.match(/^\s*\[+([^\]]+)\]+\s*$/);
    if (table) {
      inBuild = table[1].trim() === 'build';
      continue;
    }
    const cmd = inBuild && line.match(/^\s*command\s*=\s*"((?:[^"\\]|\\.)*)"\s*$/);
    if (cmd) return JSON.parse(`"${cmd[1]}"`);
  }
  return null;
}

async function main() {
  const token = process.env.NETLIFY_AUTH_TOKEN;
  if (!token) {
    console.error('✗ NETLIFY_AUTH_TOKEN is not set — cannot read the live build command.');
    process.exit(1);
  }
  const expected = tomlBuildCommand(readFileSync(TOML, 'utf8'));
  if (!expected) {
    console.error('✗ no [build].command found in docs-site/netlify.toml.');
    process.exit(1);
  }

  const site = process.env.NETLIFY_SITE_ID || 'brik-bds-docs.netlify.app';
  const base = process.env.NETLIFY_API_BASE || 'https://api.netlify.com';
  const res = await fetch(`${base}/api/v1/sites/${encodeURIComponent(site)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    console.error(`✗ GET /api/v1/sites/${site} → ${res.status}`);
    process.exit(1);
  }
  const live = (await res.json())?.build_settings?.cmd;
  if (typeof live !== 'string') {
    console.error('✗ the site response has no build_settings.cmd.');
    process.exit(1);
  }

  if (live !== expected) {
    console.error('✗ Netlify build command drifted from docs-site/netlify.toml.');
    console.error(`  netlify.toml: ${expected}`);
    console.error(`  live site:    ${live}`);
    console.error('  Align the Netlify site settings (or the toml) so the two match.');
    process.exit(1);
  }
  console.log('✓ live build_settings.cmd matches docs-site/netlify.toml [build].command');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
