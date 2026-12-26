/**
 * Tests for scripts/lint-nesting-bans.mjs (#1765) — the positive controls: the
 * gate must go red on a planted nesting and on an unclaimed doc ban.
 */
import { describe, expect, it } from 'vitest';
import { findViolations } from './lint-nesting-bans.mjs';

const hits = (src) => findViolations(src).map((v) => `${v.rule.inner}>${v.rule.outer}`);

describe('findViolations', () => {
  it('flags a direct self-nesting', () => {
    expect(hits('const a = <Modal><Modal /></Modal>;')).toEqual(['Modal>Modal']);
  });
  it('flags a nesting reached through an expression', () => {
    expect(hits('const a = <Page>{ok && <div><Page /></div>}</Page>;')).toEqual(['Page>Page']);
  });
  it('flags SubNavigation inside PageContent', () => {
    expect(hits('const a = <PageContent><SubNavigation /></PageContent>;')).toEqual(['SubNavigation>PageContent']);
  });
  it('passes siblings', () => {
    expect(hits('const a = <><Modal /><Modal /></>;')).toEqual([]);
  });
  it('resets ancestors at a function boundary', () => {
    expect(hits('const a = <Modal>{() => <Modal />}</Modal>;')).toEqual([]);
  });
});
