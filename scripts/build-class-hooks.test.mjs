import { describe, expect, it } from 'vitest';
import { extractClassHooks, extractRenderedClassHooks } from './build-class-hooks.mjs';

describe('extractClassHooks', () => {
  it('captures bds- and bp- classes, elements and modifiers included', () => {
    const css = '.bds-hero__media-card { } .bds-btn--primary:hover, .bp-hero-img-card > .x { }';
    expect([...extractClassHooks(css)].sort()).toEqual([
      'bds-btn--primary',
      'bds-hero__media-card',
      'bp-hero-img-card',
    ]);
  });

  it('ignores commented-out selectors and non-BDS classes', () => {
    const css = '/* .bds-gone { } */ .consumer-card { } .bds-live { }';
    expect([...extractClassHooks(css)]).toEqual(['bds-live']);
  });

  it('captures compound selectors as separate hooks', () => {
    expect([...extractClassHooks('.foo.bds-fake.bp-real { }')].sort()).toEqual(['bds-fake', 'bp-real']);
  });
});

describe('extractRenderedClassHooks', () => {
  // SectionHeader.tsx renders .bds-section-header, which no CSS rule names.
  it('captures whole literal class names a component renders', () => {
    const tsx = "className={bdsClass('bds-section-header', `bds-section-header--align-${align}`)}";
    expect([...extractRenderedClassHooks(tsx)]).toEqual(['bds-section-header']);
  });

  it('skips template prefixes, comments, CSS variables and paths', () => {
    const tsx = [
      'const c = `bds-avatar--size-${size}`;',
      '// bds-gone',
      '/* bds-also-gone */',
      "style={{ color: 'var(--bds-text-primary)' }}",
      "import './bds-thing.css';",
    ].join('\n');
    expect([...extractRenderedClassHooks(tsx)]).toEqual([]);
  });
});
