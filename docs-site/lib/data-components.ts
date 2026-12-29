// Which shared MDX components the Markdown twin renders (ADR-052 § 3 item 1).
//
// A data component is a pure server function that turns imported code data
// into a plain HTML table or list: no state, no browser API. The twin renders
// each one into Markdown, so an agent and brik-rag read the same rows the
// browser shows. Everything else is left in the twin as written.
//
// Every unprefixed component registered in `mdx-components.tsx` must appear
// here; `data-components.test.ts` fails on one that is missing.

export type DataKind = 'data' | 'not-data';

export const DATA_COMPONENTS: Record<string, DataKind> = {
  // Data: tables or lists over imported code data.
  BlueprintBridge: 'data',
  BlueprintFields: 'data',
  SemanticSpacing: 'data',
  SpacingScale: 'data',
  BorderRadiusPreview: 'data',
  BorderWidthPreview: 'data',
  ShadowScale: 'data',
  SemanticTypographyTable: 'data',
  TokenValueTable: 'data',

  // Client components ('use client'): their values are read in the browser.
  ColorGrid: 'not-data',
  PaletteGrid: 'not-data',
  TypographyScale: 'not-data',
  FontFamilyShowcase: 'not-data',
  FontWeightShowcase: 'not-data',
  ComponentPreview: 'not-data',
  EffectGrid: 'not-data',
  AnimationDemo: 'not-data',
  ClipRevealDemo: 'not-data',
  GrainDemo: 'not-data',
  GlassDemo: 'not-data',
  TextEffectDemo: 'not-data',
  HoverDemo: 'not-data',
  VideoDemo: 'not-data',
  SectionThemeDemo: 'not-data',

  // Layout over props the author wrote on the page: the twin already shows
  // those props as written.
  ComparisonGrid: 'not-data',
  ComponentAnatomy: 'not-data',
  EmphasisLadder: 'not-data',
  MetadataStrip: 'not-data',
  PlatformTag: 'not-data',
  TierBadge: 'not-data',

  // Previews and catalogs: rendered HTML samples, headings and disclosure
  // panels, not a plain table or list.
  AtmospherePreview: 'not-data',
  NavigationIASpec: 'not-data',
  BlueprintLibrary: 'not-data',
};

/** The registered components the list marks as data, by name. */
export function sharedDataComponents<T>(registry: Record<string, T>): Map<string, T> {
  const found = new Map<string, T>();
  for (const [name, kind] of Object.entries(DATA_COMPONENTS)) {
    if (kind === 'data' && registry[name] !== undefined) found.set(name, registry[name]);
  }
  return found;
}
