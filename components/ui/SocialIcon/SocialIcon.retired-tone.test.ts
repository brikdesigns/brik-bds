/**
 * ADR-033 § 2's hue-source rename, at the render boundary (#1925).
 *
 * `resolveRetiredProp` is unit-tested on its own; this asserts the wiring for
 * `SocialIcon`, whose `tone` prop was the *emphasis* axis, not the valence one
 * — so a consumer still passing `tone` keeps rendering the same pixels for one
 * minor. `TextLink` and `ContactIcon` carried the same rename; their `tone`
 * shims were removed with no consumer use (#3320), and `SocialIcon` stays
 * because brik-client-portal still passes it.
 *
 * JSX is avoided to keep this a `.test.ts` file (the `components` vitest
 * project's include glob is `**\/*.test.ts`), matching Badge.retired-tone.test.ts.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SocialIcon } from './SocialIcon';

const social = (props: Record<string, unknown>) =>
  renderToStaticMarkup(createElement(SocialIcon, { platform: 'youtube', ...props } as never));

describe('SocialIcon retired `tone` prop', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders the emphasis modifier for a canonical `emphasis`', () => {
    expect(social({ emphasis: 'brand' })).toContain('bds-social-icon--emphasis-brand');
  });

  it('honours the deprecated `tone` prop', () => {
    expect(social({ tone: 'neutral' })).toContain('bds-social-icon--emphasis-neutral');
    expect(social({ tone: 'accent' })).toContain('bds-social-icon--emphasis-accent');
  });

  it('lets `emphasis` win when both props are passed', () => {
    expect(social({ emphasis: 'accent', tone: 'brand' })).toContain('bds-social-icon--emphasis-accent');
  });

  it('defaults to `neutral` when neither prop is passed', () => {
    expect(social({})).toContain('bds-social-icon--emphasis-neutral');
  });
});

/*
 * The warning TEXT is asserted in components/utils/retiredValue.test.ts, not
 * here: `resolveRetiredProp` de-dupes per component + prop pair in a
 * module-level Set that outlives an individual `it`, so the first case above to
 * pass `tone` consumes the one warning and every later one is silent by design.
 */
