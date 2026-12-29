/**
 * Blueprint field contracts (brik-bds#3810).
 *
 * The Astro rail is traced in `scripts/render-astro-blueprints.mjs` (it needs
 * the Astro container, which only runs there). This file proves the check
 * itself catches a drifted field, and traces the React-only fields through the
 * React rail, which the Astro trace cannot see.
 *
 * JSX is avoided to keep this a `.test.ts` file (the `content-system` vitest
 * project's include glob is `**\/*.test.ts`).
 */
import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import {
  BLUEPRINT_FIELD_CONTRACTS,
  normalizeFieldPath,
  traceFieldReads,
  unreadDeclaredFields,
  type BlueprintField,
} from './field-contracts';
import { WIRED_BLUEPRINT_KEYS } from './astro/types';
import { sectionFor } from './astro/__fixtures__/sections';
import { BlueprintDispatcher } from './react/BlueprintDispatcher';
import { baseClientFacts, baseTheme } from './react/_fixtures';

describe('unreadDeclaredFields', () => {
  const twoColumnDetail = BLUEPRINT_FIELD_CONTRACTS.two_column_detail;
  // What the Astro trace records for `two_column_detail` (CardGrid, two-column-list).
  const traced = new Set([
    'section.subtitle',
    'section.title',
    'section.body',
    'section.items',
    'section.items[]',
    'section.items[].title',
    'section.items[].description',
  ]);

  it('passes a contract whose every field the block read', () => {
    expect(unreadDeclaredFields(twoColumnDetail, traced)).toEqual([]);
  });

  it('fails one drifted field: a declared field the block does not read', () => {
    const drifted: BlueprintField[] = [
      ...twoColumnDetail,
      { path: 'section.items[].href', rendersAs: 'a link', required: false },
    ];
    expect(unreadDeclaredFields(drifted, traced)).toEqual(['section.items[].href']);
  });

  it('checks each path of a two-path row', () => {
    const field: BlueprintField = {
      path: ['section.items[].title', 'section.items[].imageAlt'],
      rendersAs: 'x',
      required: false,
    };
    expect(unreadDeclaredFields([field], traced)).toEqual(['section.items[].imageAlt']);
  });

  it('reads an indexed path as any index', () => {
    expect(normalizeFieldPath('section.items[0].title')).toBe('section.items[].title');
    const field: BlueprintField = { path: 'section.items[0].title', rendersAs: 'x', required: true };
    expect(unreadDeclaredFields([field], traced)).toEqual([]);
  });

  it('skips slots and fields of the other rail', () => {
    const fields: BlueprintField[] = [
      { path: 'decoration', rendersAs: 'x', required: false, source: 'slot' },
      { path: 'section.description', rendersAs: 'x', required: false, rails: ['react'] },
    ];
    expect(unreadDeclaredFields(fields, traced, 'astro')).toEqual([]);
    expect(unreadDeclaredFields(fields, traced, 'react')).toEqual(['section.description']);
  });
});

describe('traceFieldReads', () => {
  it('records nested and indexed reads, not array methods', () => {
    const seen = new Set<string>();
    const section = traceFieldReads({ title: 'T', items: [{ title: 'a', href: '#' }] }, 'section', seen);
    section.items.map((item) => item.title);
    expect([...seen].sort()).toEqual(['section.items', 'section.items[]', 'section.items[].title']);
  });
});

describe('BLUEPRINT_FIELD_CONTRACTS', () => {
  it('has one contract per wired key, and every contract lists at least one field', () => {
    expect(Object.keys(BLUEPRINT_FIELD_CONTRACTS).sort()).toEqual([...WIRED_BLUEPRINT_KEYS].sort());
    for (const fields of Object.values(BLUEPRINT_FIELD_CONTRACTS)) expect(fields.length).toBeGreaterThan(0);
  });

  it('declares each path once per key', () => {
    for (const [key, fields] of Object.entries(BLUEPRINT_FIELD_CONTRACTS)) {
      const paths = (fields as readonly BlueprintField[]).flatMap((f) => (typeof f.path === 'string' ? [f.path] : f.path));
      expect(paths, key).toEqual([...new Set(paths)]);
    }
  });

  it('every React-only field is read by the React rail', () => {
    // The only React-only fields today are on `logo_wall`; trace that fixture.
    const reactOnly = Object.entries(BLUEPRINT_FIELD_CONTRACTS).filter(([, fields]) =>
      (fields as readonly BlueprintField[]).some((f) => f.rails && !f.rails.includes('astro')),
    );
    expect(reactOnly.map(([key]) => key)).toEqual(['logo_wall']);

    // `external` is read only on a linked logo, so every item gets an `href`.
    const fixture = sectionFor('LogoWall', 'static');
    const linked = { ...fixture, items: fixture.items.map((item) => ({ ...item, href: '#' })) };
    const seen = new Set<string>();
    renderToStaticMarkup(
      createElement(BlueprintDispatcher, {
        sections: [traceFieldReads(linked, 'section', seen)],
        clientFacts: baseClientFacts,
        theme: baseTheme,
      }),
    );
    const reactFields = BLUEPRINT_FIELD_CONTRACTS.logo_wall.filter(
      (f: BlueprintField) => f.rails && !f.rails.includes('astro'),
    );
    expect(unreadDeclaredFields(reactFields, seen, 'react')).toEqual([]);
  });
});
