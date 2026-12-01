/**
 * Imagery — the closed vocabularies that describe a client's imagery choice,
 * captured in the client portal and rendered in the client's brand guide
 * (brik-client-portal#7581).
 *
 * The portal's single `image_approach` value mixed two axes — the imagery
 * TYPE (photography / illustration) and its SOURCE (client / stock / AI).
 * These vocabularies split them, and add the modifiers that decide which
 * brand-guide sections a client gets:
 *
 *   - type                → which imagery leads (one per client)
 *   - photography source  → where photos come from (photography clients)
 *   - illustration source → who makes the illustration (illustration clients)
 *   - illustration style  → the illustration's style family
 *   - dimension           → 2D or 3D rendering (illustration, icons)
 *   - icon source         → whether the client has an icon set, and its origin
 *   - icon style          → how the icon glyphs are drawn
 *
 * Distinct from `IMAGE_MOOD_VALUES`, which describes how imagery is composed
 * and lit, not where it comes from.
 *
 * Photography has NO AI source on purpose: Brik's AI-imagery policy bans
 * AI-generated photorealistic images presented as photos (`→ rag:ai-imagery-policy`,
 * lane 2; brik-client-portal#7581). AI generation is an illustration source.
 *
 * Each vocabulary ships a description record so consumers render helper text
 * and the docs page renders its table from one source.
 */

// ── Imagery type ─────────────────────────────────────────────────────────

export const IMAGERY_TYPE_VALUES = [
  'photography',
  'illustration',
  'abstract',
  'text-forward',
] as const;

export type ImageryType = (typeof IMAGERY_TYPE_VALUES)[number];

export const IMAGERY_TYPE_DESCRIPTIONS: Record<ImageryType, string> = {
  photography: 'Photographs lead the imagery.',
  illustration: 'Drawn or rendered illustration leads the imagery.',
  abstract: 'Brand-colored gradients, patterns, and shapes carry the visuals; no photos or figures.',
  'text-forward': 'Imagery is minimal; type, scale, and whitespace carry the design.',
};

export const isImageryType = (value: string): value is ImageryType =>
  (IMAGERY_TYPE_VALUES as readonly string[]).includes(value);

// ── Photography source ───────────────────────────────────────────────────

export const PHOTOGRAPHY_SOURCE_VALUES = ['client-shot', 'stock', 'mixed'] as const;

export type PhotographySource = (typeof PHOTOGRAPHY_SOURCE_VALUES)[number];

export const PHOTOGRAPHY_SOURCE_DESCRIPTIONS: Record<PhotographySource, string> = {
  'client-shot': "The client's own professional photography.",
  stock: 'Licensed stock photography chosen to match the brand.',
  mixed: 'Client photography leads; stock fills the gaps.',
};

export const isPhotographySource = (value: string): value is PhotographySource =>
  (PHOTOGRAPHY_SOURCE_VALUES as readonly string[]).includes(value);

// ── Illustration source ──────────────────────────────────────────────────

export const ILLUSTRATION_SOURCE_VALUES = ['custom', 'ai-generated'] as const;

export type IllustrationSource = (typeof ILLUSTRATION_SOURCE_VALUES)[number];

export const ILLUSTRATION_SOURCE_DESCRIPTIONS: Record<IllustrationSource, string> = {
  custom: 'Illustration drawn by a designer, supplied as files (Drive or Figma).',
  'ai-generated': 'Illustration generated from a brand-trained AI style.',
};

export const isIllustrationSource = (value: string): value is IllustrationSource =>
  (ILLUSTRATION_SOURCE_VALUES as readonly string[]).includes(value);

// ── Illustration style ───────────────────────────────────────────────────

export const ILLUSTRATION_STYLE_VALUES = [
  'line',
  'flat',
  'hand-drawn',
  'collage',
  'dimensional',
] as const;

export type IllustrationStyle = (typeof ILLUSTRATION_STYLE_VALUES)[number];

export const ILLUSTRATION_STYLE_DESCRIPTIONS: Record<IllustrationStyle, string> = {
  line: 'Outlines with a consistent stroke and little or no fill.',
  flat: 'Solid fills and simple geometric shapes, no shading.',
  'hand-drawn': 'Visible hand-made marks, texture, and uneven strokes.',
  collage: 'Layered cut-outs that mix photos, shapes, and drawn elements.',
  dimensional: '2D art with shading, highlights, or depth cues; not a 3D render.',
};

export const isIllustrationStyle = (value: string): value is IllustrationStyle =>
  (ILLUSTRATION_STYLE_VALUES as readonly string[]).includes(value);

// ── Dimension ────────────────────────────────────────────────────────────

export const IMAGERY_DIMENSION_VALUES = ['2d', '3d'] as const;

export type ImageryDimension = (typeof IMAGERY_DIMENSION_VALUES)[number];

export const IMAGERY_DIMENSION_DESCRIPTIONS: Record<ImageryDimension, string> = {
  '2d': 'Drawn on a flat plane.',
  '3d': 'Rendered as 3D objects with material, lighting, and perspective.',
};

export const isImageryDimension = (value: string): value is ImageryDimension =>
  (IMAGERY_DIMENSION_VALUES as readonly string[]).includes(value);

// ── Icon source ──────────────────────────────────────────────────────────

export const ICON_SOURCE_VALUES = ['none', 'library', 'custom'] as const;

export type IconSource = (typeof ICON_SOURCE_VALUES)[number];

export const ICON_SOURCE_DESCRIPTIONS: Record<IconSource, string> = {
  none: 'The brand has no icon set of its own.',
  library: 'A chosen open-source icon library, used as-is.',
  custom: 'Icons designed for the brand.',
};

export const isIconSource = (value: string): value is IconSource =>
  (ICON_SOURCE_VALUES as readonly string[]).includes(value);

// ── Icon style ───────────────────────────────────────────────────────────

export const ICON_STYLE_VALUES = ['outline', 'filled', 'duotone'] as const;

export type IconStyle = (typeof ICON_STYLE_VALUES)[number];

export const ICON_STYLE_DESCRIPTIONS: Record<IconStyle, string> = {
  outline: 'Drawn with strokes of a consistent weight.',
  filled: 'Solid shapes.',
  duotone: 'Two tones: a solid base with a lighter secondary layer.',
};

export const isIconStyle = (value: string): value is IconStyle =>
  (ICON_STYLE_VALUES as readonly string[]).includes(value);
