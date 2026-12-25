/**
 * Pins the platform axis the manifest generator reads from the docs pages
 * (brik-bds#1475): one `product` / `web` / `both` value per `<PlatformTag>`,
 * so a typo or a dropped tag fails here rather than shipping unclassified.
 */
import { describe, it, expect } from 'vitest';
import { PLATFORMS, readDocsPlatforms } from '../build-inspector-manifest.mjs';

describe('readDocsPlatforms (#1475)', () => {
  const platforms = readDocsPlatforms();

  it('reads a value for the component pages', () => {
    expect(Object.keys(platforms).length).toBeGreaterThan(100);
  });

  it('only emits product / web / both', () => {
    for (const [slug, value] of Object.entries(platforms)) {
      expect(PLATFORMS, slug).toContain(value);
    }
  });

  it('keys by page slug', () => {
    expect(platforms['button']).toBe('both');
    expect(platforms['pricing-card']).toBe('web');
  });
});
