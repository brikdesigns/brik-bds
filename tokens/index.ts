/**
 * BDS Design Token Types
 *
 * Primitive scales and type exports for Storybook docs and ThemeProvider.
 *
 * This file is HAND-MAINTAINED — it is not emitted by Style Dictionary. The
 * token pipeline (design-tokens/foundations.json → tokens-studio.json →
 * Style Dictionary → tokens/figma-tokens.css) produces CSS custom properties
 * only; the constants below mirror those values for the places CSS can't
 * reach (@media conditions, matchMedia, Storybook docs). A mirror drifts, so
 * each one names the generated line it must agree with, and `breakpoints` is
 * pinned to figma-tokens.css by lint-tokens.js § 4b.
 *
 * Primitive values (spaceScale, sizeScale, etc.) are used in Storybook foundation docs.
 * ThemeNumber and BDSThemeConfig drive the ThemeProvider component.
 *
 * For component development, import from @/lib/tokens (consuming project) instead.
 */

import type { CSSProperties } from 'react';
import type {
  SpacingMode as ExpressionSpacingMode,
  RadiusMode,
} from '../content-system/vocabularies';

/**
 * Available theme identifiers
 *
 * Brand themes share the `.theme-brand-brik` class and differentiate via the
 * `data-theme` attribute on <html>. Numbered template themes keep the
 * `.theme-X` class pattern (no data-theme attribute).
 *
 * - brik          → `.theme-brand-brik` + `data-theme="light"` (Brik Brand — poppy red, Poppins)
 * - brik-dark     → `.theme-brand-brik` + `data-theme="dark"` (poppy red on near-black)
 * - client-sim    → `.theme-brand-brik.theme-client-sim` + `data-theme="light"` (Font Audit tool)
 *
 * Website template themes (1-8) moved to brik/brik-website-themes repo.
 */
export type ThemeNumber = 'brik' | 'brik-dark' | 'client-sim';

/**
 * Color mode type (friendly names)
 */
export type ColorMode = 'light' | 'dark' | 'brand' | 'accent';

/**
 * Typography stack type
 */
export type TypographyStack = 'default' | 'serif' | 'modern' | 'classic';

/**
 * Spacing density type
 *
 * Aliased to the BCS vocabulary rather than re-declared — the authority is
 * `[data-mode-spacing]` in tokens/modes-spacing.css, held there by
 * content-system/vocabularies/expression-modes.test.ts (#2774). Type-only, so
 * this entry point gains no runtime dependency on content-system.
 */
export type SpacingMode = ExpressionSpacingMode;

/**
 * Border style type
 *
 * Aliased to the `radius-mode` vocabulary for the same reason. This union
 * previously read `'sharp' | 'rounded' | 'pill'` — a second, hand-maintained
 * copy that had drifted: `rounded` matches no selector in
 * tokens/modes-borderradius.css, which emits `sharp | round | pill`. Nothing
 * consumed the value (getThemeClasses below reads only `themeNumber`), so the
 * rename is inert at runtime; it stops the drift recurring.
 */
export type BorderMode = RadiusMode;

/**
 * Full theme configuration
 */
export interface BDSThemeConfig {
  themeNumber: ThemeNumber;
  // Legacy support for friendly names
  colorMode?: ColorMode;
  typography?: TypographyStack;
  spacing?: SpacingMode;
  border?: BorderMode;
}

/**
 * Default theme configuration
 */
export const defaultTheme: BDSThemeConfig = {
  themeNumber: 'brik',
  colorMode: 'light',
  typography: 'default',
  spacing: 'comfortable',
  border: 'round',
};

/**
 * Theme metadata for UI display
 * Verified against actual CSS color palettes in Webflow export.
 */
export const themeMetadata: Record<ThemeNumber, { name: string; description: string; isDark: boolean }> = {
  'brik': { name: 'Brik Brand', description: 'Company brand — poppy red, near-black, tan (Poppins)', isDark: false },
  'brik-dark': { name: 'Brik Brand (Dark)', description: 'Dark mode — poppy red on near-black (Poppins)', isDark: true },
  'client-sim': { name: 'Client Sim', description: 'Font-family audit tool — Georgia/Verdana/Courier New exposes semantic token misuse', isDark: false },
};

/**
 * Generate CSS class string for theme.
 *
 * Brand themes (brik, brik-dark, client-sim) return `.theme-brand-brik` — the
 * light/dark split is expressed via the `data-theme` attribute on <html>, not
 * the class string. Apply that attribute separately (ThemeProvider does this
 * automatically when `applyToBody` is true).
 *
 * Numbered template themes (theme-1 through theme-8) return their own class.
 */
export function getThemeClasses(config: Partial<BDSThemeConfig>): string {
  const classes: string[] = ['body'];

  if (config.themeNumber === 'brik' || config.themeNumber === 'brik-dark') {
    classes.push('theme-brand-brik');
  } else if (config.themeNumber === 'client-sim') {
    classes.push('theme-brand-brik', 'theme-client-sim');
  } else if (config.themeNumber) {
    classes.push(`theme-${config.themeNumber}`);
  }

  return classes.join(' ');
}

/**
 * Grayscale color primitives
 */
export const grayscale = {
  "dark": "#828282",
  "darker": "#4f4f4f",
  "light": "#bdbdbd",
  "lightest": "#f2f2f2",
  "lighter": "#e0e0e0",
  "darkest": "#333",
  "white": "white",
  "black": "black"
} as const;

/**
 * Brand color primitive scales
 * Source of truth: Figma Variables → tokens-studio.json → Style Dictionary
 * Each family has 6 steps: lightest → lighter → light [base] → dark → darker → darkest
 */
export const poppy = {
  "lightest": "#ffefeb", "lighter": "#ffa693", "light": "#e35335",
  "dark": "#b0351b", "darker": "#7d1d09", "darkest": "#4a0d00"
} as const;

export const tan = {
  "lightest": "#f1f0ec", "lighter": "#cfcdc5", "light": "#adaaa0",
  "dark": "#8b887d", "darker": "#69665c", "darkest": "#47453c"
} as const;

export const orange = {
  "lightest": "#ffe8dc", "lighter": "#ffad92", "light": "#e76134",
  "dark": "#b4411a", "darker": "#812608", "darkest": "#4e1400"
} as const;

export const yellow = {
  "lightest": "#fffee1", "lighter": "#ffecac", "light": "#f4d364",
  "dark": "#c1a443", "darker": "#8e7729", "darkest": "#634716"
} as const;

export const green = {
  "lightest": "#f8fff3", "lighter": "#daffc0", "light": "#bcff8c",
  "dark": "#9ada6c", "darker": "#71a74a", "darkest": "#2a5542"
} as const;

export const blue = {
  "lightest": "#f8fdff", "lighter": "#b2e3f5", "light": "#8ebbcc",
  "dark": "#6c95a3", "darker": "#4d6e7b", "darkest": "#314952"
} as const;

export const purple = {
  "lightest": "#f2f0f7", "lighter": "#c4b0eb", "light": "#9e8bc2",
  "dark": "#796999", "darker": "#574a71", "darkest": "#362d48"
} as const;

export const pink = {
  "lightest": "#ffe9f6", "lighter": "#ffa8dd", "light": "#ff67c3",
  "dark": "#ff25aa", "darker": "#d20080", "darkest": "#8e0057"
} as const;

/**
 * Theme color palettes
 */
export const themePalettes = {
  "blue-green": {
    "blue-light": "#4665f5",
    "blue-dark": "#0e212a",
    "green": "#79d799",
    "blue-lighter": "#79b0d9",
    "blue-lightest": "#edf2f6"
  },
  "neon": {
    "neon-green": "#42ff00",
    "neon-blue": "#00f6ff",
    "neon-purple": "#ae00ff",
    "neon-orange": "#ff5c00",
    "neon-yellow": "#fffc00",
    "neon-pink": "#f0c"
  },
  "blue-orange": {
    "blue": "#3d5b83",
    "yellow": "#f16b4d",
    "blue-dark": "#263343",
    "blue-light": "#98c0d9",
    "blue-lightest": "#ddfbfa"
  },
  "yellow-orange": {
    "yellow": "#e8ea76",
    "yellow-dark": "#d8d96a",
    "orange": "#ef8f4b",
    "black": "black"
  },
  "peach-brown": {
    "peach": "#ed8059",
    "peach-light": "#efc7a2",
    "peach-lightest": "#f2eee5",
    "peach-darkest": "#443b2b"
  },
  "yellow-brown": {
    "yellow": "#f3b94d",
    "green": "#615f36",
    "brown": "#372d2b",
    "tan": "#fffaeb"
  },
  "green-orange": {
    "yellow-light": "#fdd595",
    "brown-light": "#656153",
    "yellow": "#ffa600",
    "green-light": "#9eb28d",
    "brown": "#322b2f"
  },
  "vibrant": {
    "blue": "#5889f7",
    "green": "#4aa35b",
    "orange": "#ed7648",
    "yellow": "#f6c647",
    "purple": "#7a78f7",
    "tan": "#fcf9f2"
  },
  "blue-red": {
    "green": "#74b4a8",
    "green-blue": "#317d9e",
    "red": "#fe1755",
    "blue-dark": "#f5ffbe",
    "green-light": "#b2dbc0"
  },
  "orange-green": {
    "green": "#1bb58c",
    "orange-light": "#ffae26",
    "orange-lightest": "#fef2cd",
    "red": "#fd2253",
    "orange": "#ff7828"
  },
  "pastel": {
    "purple": "#c8aff4",
    "green": "#b9fd98",
    "blue": "#384ce2",
    "orange-light": "#fdf2d5",
    "black": "black"
  }
} as const;

/**
 * Space scale primitives (in px)
 */
export const spaceScale = {
  "0": "0px",
  "25": "1px",
  "50": "2px",
  "100": "4px",
  "150": "6px",
  "200": "8px",
  "250": "10px",
  "300": "12px",
  "350": "14px",
  "400": "16px",
  "450": "18px",
  "500": "20px",
  "600": "24px",
  "700": "28px",
  "800": "32px",
  "900": "36px",
  "1000": "40px",
  "1100": "44px",
  "1200": "48px",
  "1300": "52px",
  "1400": "56px",
  "1500": "60px",
  "1600": "64px",
  "1700": "72px",
  "1800": "80px",
  "1900": "84px",
  "2000": "88px",
  "2100": "96px",
  "2200": "104px",
  "2300": "112px",
  "2400": "128px",
  "2500": "136px",
  "2600": "144px",
  "2700": "152px",
  "2800": "160px",
  "2900": "168px",
  "3000": "176px"
} as const;

/**
 * Size scale primitives (in px)
 */
export const sizeScale = {
  "0": "0px",
  "25": "1px",
  "50": "2px",
  "100": "4px",
  "150": "6px",
  "200": "8px",
  "300": "12px",
  "400": "16px",
  "500": "20px",
  "600": "24px",
  "700": "28px",
  "800": "32px",
  "900": "36px",
  "1000": "40px",
  "1100": "44px",
  "1200": "48px",
  "1300": "48px",
  "1400": "52px",
  "1500": "56px",
  "1600": "60px",
  "1700": "64px",
  "1800": "72px",
  "1900": "80px",
  "2000": "84px",
  "2100": "88px",
  "2200": "96px"
} as const;

/**
 * Border width scale primitives
 */
export const borderWidthScale = {
  "0": "0px",
  "25": ".25px",
  "50": ".5px",
  "100": "1px",
  "200": "2px",
  "300": "3px",
  "400": "4px",
  "500": "5px",
  "600": "6px"
} as const;

/**
 * Border radius scale primitives
 */
export const borderRadiusScale = {
  "0": "0px",
  "50": "2px",
  "100": "4px",
  "200": "8px",
  "300": "10px",
  "400": "12px",
  "500": "14px",
  "600": "16px",
  "700": "20px",
  "800": "24px",
  "900": "28px",
  "1000": "32px",
  "1100": "36px",
  "1200": "40px",
  "1300": "44px",
  "1400": "48px",
  "1500": "999px",
  "1600": "9999px",
  "pill": "999px",
  "circle": "9999px"
} as const;

/**
 * Shadow spread scale primitives
 */
export const shadowSpreadScale = {
  "0": "0px",
  "100": "2px",
  "200": "4px",
  "300": "8px",
  "400": "10px",
  "500": "12px",
  "600": "14px",
  "700": "16px",
  "800": "16px"
} as const;

/**
 * Shadow blur scale primitives
 */
export const shadowBlurScale = {
  "0": "0px",
  "100": "2px",
  "200": "4px",
  "300": "6px",
  "400": "8px",
  "500": "10px",
  "600": "12px",
  "700": "14px",
  "800": "16px"
} as const;

/**
 * Font size scale primitives
 */
export const fontSizeScale = {
  "25": "10.26px",
  "50": "11.54px",
  "75": "14px",
  "100": "16px",
  "200": "18px",
  "300": "20px",
  "400": "22.5px",
  "500": "25.3px",
  "600": "28.5px",
  "700": "32px",
  "800": "36px",
  "900": "40.5px",
  "1000": "45.5px",
  "1100": "51px",
  "1200": "57.5px",
  "1300": "64.7px",
  "1400": "72.8px",
  "1500": "81.9px",
  "1600": "92.2px",
  "1700": "103.9px",
  "1800": "116.9px",
  "1900": "143px",
  "2000": "171px",
  "2100": "205px",
  "2200": "247px",
  "2300": "296px",
  "2400": "355px",
  "2500": "426px",
  "2600": "515px"
} as const;

/**
 * Font weight primitives
 */
export const fontWeights = {
  "bold": "700",
  "regular": "400",
  "semibold": "600",
  "light": "300",
  "medium": "500",
  "extrabold": "800",
  "black": "900"
} as const;

/**
 * Font line height primitives
 */
export const fontLineHeights = {
  "100": "100%",
  "125": "125%",
  "150": "150%",
  "175": "175%",
  "200": "200%",
  "none": "0%"
} as const;

/**
 * Font weight scale, exposed as `var()` references (never literal numbers)
 * so weight stays on the Foundations cascade. The steps (light…black) are the
 * fixed root scale; the role keys (display, heading, label, body) alias the
 * Figma `typography/font-weight/<role>` variables, which name one step each.
 * Presets and component CSS compose a role, so a client theme rebinds a
 * role in one place (#3584).
 */
export const weight = {
  light: 'var(--bds-font-weight-light)',
  /** @deprecated `thin` was value 300 (CSS Light) — use `light` (#2222); drops next minor. */
  thin: 'var(--bds-font-weight-light)',
  regular: 'var(--bds-font-weight-regular)',
  medium: 'var(--bds-font-weight-medium)',
  semibold: 'var(--bds-font-weight-semibold)',
  bold: 'var(--bds-font-weight-bold)',
  extrabold: 'var(--bds-font-weight-extrabold)',
  black: 'var(--bds-font-weight-black)',
  display: 'var(--bds-font-weight-display)',
  heading: 'var(--bds-font-weight-heading)',
  label: 'var(--bds-font-weight-label)',
  body: 'var(--bds-font-weight-body)',
} as const;

/**
 * Line height scale, exposed as `var()` references like `weight`. A root
 * scale with no role aliases — the presets below compose a step (#3429).
 */
export const lineHeight = {
  none: 'var(--bds-font-line-height-none)',
  tight: 'var(--bds-font-line-height-tight)',
  snug: 'var(--bds-font-line-height-snug)',
  moderate: 'var(--bds-font-line-height-moderate)',
  normal: 'var(--bds-font-line-height-normal)',
  relaxed: 'var(--bds-font-line-height-relaxed)',
  loose: 'var(--bds-font-line-height-loose)',
} as const;

// ─── Shared typography presets ────────────────────────────────────────
//
// Composable CSSProperties objects built from BDS tokens, mirroring the
// per-repo `src/lib/styles.ts` presets (brik-client-portal, brikdesigns) so
// consumers can swap their local exports for these verbatim. Plain
// serializable objects — SSR/RSC-safe, no client boundary required.
//
// Role composition (CSS components follow it). Weight is the role token,
// line height a scale step; Brik binds the weight roles as shown:
//   display  weight.display (semibold) / tight
//   heading  weight.heading (semibold) / snug
//   label    weight.label   (semibold) / snug
//   body     weight.body    (regular)  / normal
// No bold(700) in a heading preset, full stop.

export const text = {
  /** body/md · 16/150 — default body text */
  body: {
    fontFamily: 'var(--bds-font-family-body)',
    fontSize: 'var(--bds-body-md)',
    fontWeight: weight.body,
    lineHeight: lineHeight.normal,
    color: 'var(--bds-text-primary)',
  } satisfies CSSProperties,

  /** body/lg · 18/150 — larger body text (marketing) */
  bodyLg: {
    fontFamily: 'var(--bds-font-family-body)',
    fontSize: 'var(--bds-body-lg)',
    fontWeight: weight.body,
    lineHeight: lineHeight.normal,
    color: 'var(--bds-text-primary)',
  } satisfies CSSProperties,

  /** body/sm · 14/150 — secondary body text */
  bodySmall: {
    fontFamily: 'var(--bds-font-family-body)',
    fontSize: 'var(--bds-body-sm)',
    fontWeight: weight.body,
    lineHeight: lineHeight.normal,
    color: 'var(--bds-text-secondary)',
  } satisfies CSSProperties,

  /** body/xs · 11.5/150 — fine print, timestamps */
  bodyXs: {
    fontFamily: 'var(--bds-font-family-body)',
    fontSize: 'var(--bds-body-xs)',
    fontWeight: weight.body,
    lineHeight: lineHeight.normal,
    color: 'var(--bds-text-muted)',
  } satisfies CSSProperties,

  /** body/md muted — descriptive text, notes */
  muted: {
    fontFamily: 'var(--bds-font-family-body)',
    fontSize: 'var(--bds-body-md)',
    fontWeight: weight.body,
    lineHeight: lineHeight.normal,
    color: 'var(--bds-text-secondary)',
  } satisfies CSSProperties,
} as const;

export const heading = {
  /** Page-level heading (heading/large · 32px) */
  page: {
    fontFamily: 'var(--bds-font-family-heading)',
    fontSize: 'var(--bds-heading-lg)',
    fontWeight: weight.heading,
    lineHeight: lineHeight.snug,
    color: 'var(--bds-text-primary)',
    margin: 0,
  } satisfies CSSProperties,

  /** Section heading inside a card (heading/sm · 20px) */
  section: {
    fontFamily: 'var(--bds-font-family-heading)',
    fontSize: 'var(--bds-heading-sm)',
    fontWeight: weight.heading,
    color: 'var(--bds-text-primary)',
    margin: 0,
  } satisfies CSSProperties,

  /** Sub-section heading (heading/tiny · 16px) */
  subsection: {
    fontFamily: 'var(--bds-font-family-heading)',
    fontSize: 'var(--bds-heading-tiny)',
    fontWeight: weight.heading,
    color: 'var(--bds-text-primary)',
    margin: 0,
  } satisfies CSSProperties,

  /** Card title (heading/small, no margin) */
  card: {
    fontFamily: 'var(--bds-font-family-heading)',
    fontSize: 'var(--bds-heading-sm)',
    fontWeight: weight.heading,
    color: 'var(--bds-text-primary)',
    margin: 0,
  } satisfies CSSProperties,

  /** heading/lg · 32/110 (marketing) — top-level page heading */
  lg: {
    fontFamily: 'var(--bds-font-family-heading)',
    fontSize: 'var(--bds-heading-lg)',
    fontWeight: weight.heading,
    lineHeight: 'var(--bds-font-line-height-tight)',
    color: 'var(--bds-text-primary)',
    margin: 0,
  } satisfies CSSProperties,

  /** heading/md · 25.3/125 (marketing) */
  md: {
    fontFamily: 'var(--bds-font-family-heading)',
    fontSize: 'var(--bds-heading-md)',
    fontWeight: weight.heading,
    lineHeight: lineHeight.snug,
    color: 'var(--bds-text-primary)',
    margin: 0,
  } satisfies CSSProperties,

  /** heading/sm · 20/125 (marketing) */
  sm: {
    fontFamily: 'var(--bds-font-family-heading)',
    fontSize: 'var(--bds-heading-sm)',
    fontWeight: weight.heading,
    lineHeight: lineHeight.snug,
    color: 'var(--bds-text-primary)',
    margin: 0,
  } satisfies CSSProperties,
} as const;

export const label = {
  /** subtitle/md — uppercase label (Figma "subtitle/md") */
  subtitle: {
    fontFamily: 'var(--bds-font-family-label)',
    fontSize: 'var(--bds-label-sm)',
    fontWeight: weight.label,
    color: 'var(--bds-text-secondary)',
    textTransform: 'uppercase' as const,
    letterSpacing: 'var(--bds-letter-spacing-wide)',
  } satisfies CSSProperties,

  /** Standard label (label/sm · 14px) */
  sm: {
    fontFamily: 'var(--bds-font-family-label)',
    fontSize: 'var(--bds-label-sm)',
    fontWeight: weight.label,
    color: 'var(--bds-text-primary)',
  } satisfies CSSProperties,

  /** Label/md (16px) */
  md: {
    fontFamily: 'var(--bds-font-family-label)',
    fontSize: 'var(--bds-label-md)',
    fontWeight: weight.label,
    color: 'var(--bds-text-primary)',
  } satisfies CSSProperties,

  /** label/sm · 14/125 semibold (marketing) — bolder counterpart to `label.sm` */
  smBold: {
    fontFamily: 'var(--bds-font-family-label)',
    fontSize: 'var(--bds-label-sm)',
    fontWeight: weight.semibold,
    lineHeight: lineHeight.snug,
    color: 'var(--bds-text-primary)',
    whiteSpace: 'nowrap' as const,
    margin: 0,
  } satisfies CSSProperties,

  /** label/tiny — semibold for badges and compact metadata */
  tiny: {
    fontFamily: 'var(--bds-font-family-label)',
    fontSize: 'var(--bds-label-tiny)',
    fontWeight: weight.semibold,
    color: 'var(--bds-text-primary)',
  } satisfies CSSProperties,
} as const;

/**
 * Semantic space tokens (default values)
 * Used by Storybook Spacing.mdx to render the semantic spacing scale.
 * Maps to SD single-dash --space-* variables (NOT the legacy --space-- double-dash format).
 */
export const semanticSpace = {
  "none": "var(--bds-space-0)",
  "3nano": "var(--bds-space-50)",
  "2nano": "var(--bds-space-100)",
  "nano": "var(--bds-space-150)",
  "tiny": "var(--bds-space-200)",
  "xs": "var(--bds-space-250)",
  "sm": "var(--bds-space-300)",
  "md": "var(--bds-space-400)",
  "lg": "var(--bds-space-600)",
  "xl": "var(--bds-space-800)",
  "huge": "var(--bds-space-1200)",
  "gap--none": "var(--bds-space-0)",
  "gap--tiny": "var(--bds-space-50)",
  "gap--xs": "var(--bds-space-100)",
  "gap--sm": "var(--bds-space-150)",
  "gap--md": "var(--bds-space-200)",
  "gap--lg": "var(--bds-space-400)",
  "gap--xl": "var(--bds-space-600)",
  "gap--huge": "var(--bds-space-800)",
  "button": "var(--bds-space-200)",
  "input": "var(--bds-space-200)"
} as const;

/**
 * Breakpoint values for use in CSS @media queries.
 * CSS custom properties (--breakpoint-*) cannot be used inside @media rules —
 * use these TS constants instead (ADR-025 §4).
 *
 * Mirrors the ❖ Brik Foundations `breakpoint` collection, emitted as
 * `--breakpoint-*` in tokens/figma-tokens.css. `lint-tokens.js` § 4b fails the
 * build if the two disagree, so edit the Figma collection and re-run
 * `npm run build:all-tokens` — never this literal alone.
 *
 * These five are the whole collection. A sixth rung, `web`, was a legacy
 * layout-width value (1200 default / 800 compact / 1400 comfortable) and the
 * only one that ever varied by mode; it was never a screen breakpoint, bound
 * to nothing in Figma and called by nothing in code, and was retired from the
 * Foundations library in #2604. There is no `--breakpoint-web` any more.
 *
 * @example
 * import { breakpoints } from '@bds-tokens';
 * const isMobile = window.matchMedia(`(max-width: ${breakpoints.tablet})`).matches;
 *
 * @example (styled-components / emotion)
 * const styles = css`
 *   @media (min-width: ${breakpoints.desktop}) { ... }
 * `;
 */
export const breakpoints = {
  mobile:  '320px',
  tablet:  '768px',
  desktop: '1024px',
  wide:    '1280px',
  wider:   '1440px',
} as const;

export type Breakpoint = keyof typeof breakpoints;

/**
 * Ready-made media-query conditions, derived from `breakpoints` above.
 *
 * Derived, never re-typed: a second literal ladder is a second thing to drift,
 * and § 4b only pins `breakpoints`. Every entry is a bare condition string, so
 * it composes with `@media`, `matchMedia`, and `window.matchMedia` alike.
 *
 * - `up.<rung>`   — mobile-first: at or above that width (`min-width`).
 * - `down.<rung>` — below that width, so `up` and `down` never both match at
 *   the boundary. The 0.02px step-down is the standard exclusive-max idiom
 *   (fractional viewport widths exist on fractional-DPR displays, where a
 *   plain `max-width: 767px` leaves a dead band).
 *
 * `mobile` (320px) has no useful `down` — nothing is narrower — so `down`
 * omits it and the type reflects that.
 *
 * @example
 * import { mediaQueries } from '@bds-tokens';
 * const styles = css`
 *   @media ${mediaQueries.up.desktop} { ... }
 * `;
 *
 * @example
 * const isCompact = window.matchMedia(mediaQueries.down.tablet).matches;
 */
const stepDown = (px: string) => `${parseFloat(px) - 0.02}px`;

export const mediaQueries = {
  up: {
    mobile:  `(min-width: ${breakpoints.mobile})`,
    tablet:  `(min-width: ${breakpoints.tablet})`,
    desktop: `(min-width: ${breakpoints.desktop})`,
    wide:    `(min-width: ${breakpoints.wide})`,
    wider:   `(min-width: ${breakpoints.wider})`,
  },
  down: {
    tablet:  `(max-width: ${stepDown(breakpoints.tablet)})`,
    desktop: `(max-width: ${stepDown(breakpoints.desktop)})`,
    wide:    `(max-width: ${stepDown(breakpoints.wide)})`,
    wider:   `(max-width: ${stepDown(breakpoints.wider)})`,
  },
} as const;

export type MediaQueryUp = keyof typeof mediaQueries.up;
export type MediaQueryDown = keyof typeof mediaQueries.down;

/**
 * Content column max-widths — the ONE horizontal-cap ladder (ADR-041).
 *
 * Every rung carries exactly one role, and the role is in the name: a `text*`
 * rung caps a TEXT column, a bare rung sizes a BAND. Band-vs-measure is a role,
 * not a second token family — the `--measure-*` ladder ADR-032 §1 minted is
 * retired into the `text*` rungs here.
 *
 * Use with `max-width` on the element that OWNS the column. A column has one
 * content width and one left edge: blocks nested inside it never re-cap
 * themselves (brikdesigns#1827).
 *
 * Keys match the CSS custom properties exactly (`textSm` →
 * `--bds-content-width-text-sm`); the old `narrow`/`default`/`wide` keys are gone,
 * as their CSS aliases are already deprecated in gap-fills.css.
 */
export const contentWidths = {
  textXs: '448px',  // text — short intro: eyebrow + one-line title
  textSm: '600px',  // text — section intro: title + description (the default)
  textMd: '720px',  // text — long-form prose, rich-text body
  sm:     '640px',  // band — narrow band, focused forms
  md:     '800px',  // band — standard text-led body section
  lg:    '1024px',  // band — feature grids, CTA bands
  xl:    '1280px',  // band — the page band: hero, header, footer
  full:   '100%',   // band — full-bleed
} as const;

export type ContentWidth = keyof typeof contentWidths;

/**
 * Page inset — the inline inset between the viewport edge and a page's
 * content band (ADR-025 recipe). Device-fluid (ADR-042): a piecewise clamp()
 * threading the mobile/tablet/desktop endpoints, so it is exposed as a var()
 * reference, not a raw px value. Maps to the --bds-page-inset CSS custom property
 * in tokens/layout-fluid.css.
 */
export const pageInset = 'var(--bds-page-inset)' as const;

/**
 * Section block padding — the layout tier's vertical rhythm for a top-level
 * blueprint section (ADR-042), superseding the hand-written 7vw clamp()
 * (ADR-021). Device-fluid like {@link pageInset}, so exposed the same way.
 * Maps to the --bds-section-padding-block CSS custom property in
 * tokens/layout-fluid.css.
 */
export const sectionPaddingBlock = 'var(--bds-section-padding-block)' as const;

/**
 * Measure — the max inline width of a CENTERED text column inside a band.
 *
 * Named roles over the low rungs of {@link contentWidths}; there is no separate
 * `--measure-*` ladder any more (ADR-041, superseding ADR-032 §1). This is the
 * vocabulary `SectionHeader`'s `measure` prop speaks, mapped onto the one ladder
 * so a text column and the band around it are always comparable numbers.
 */
export const measures = {
  sm: contentWidths.textXs,  // 448px — short intro
  md: contentWidths.textSm,  // 600px — section intro (the default)
  lg: contentWidths.textMd,  // 720px — long-form prose
} as const;

export type Measure = keyof typeof measures;

// Theme registry — consumer entry point for adding client themes to the
// Contrast Compliance audit (and future multi-theme probes). See
// ./theme-registry for usage.
export {
  type ThemeSpec,
  BUILT_IN_THEMES,
  registerClientTheme,
  getAllThemes,
} from './theme-registry';
