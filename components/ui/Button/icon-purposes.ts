import { createContext, useContext } from 'react';
import { CaretDown, CaretLeft, CaretRight, CloudArrowUp, Download, Pen, Plus, Trash } from '../../icons';

/**
 * Button icon purposes (#3602) — the fixed list of reasons a text `Button` may
 * carry an icon. A Button never takes an arbitrary icon: it names a *purpose*,
 * each purpose is tied to exactly one glyph and one side, and the theme decides
 * which purposes it allows. Icons in buttons are a brand decision, held with the
 * other button-style attributes (border radius, …); the Brik theme allows only
 * `external`.
 *
 * A purpose the theme does not allow renders the label only, plus a dev-only
 * warning (see {@link warnDisallowedPurpose}).
 *
 * `external` is not a `Button` prop of its own: it rides the anchor `external`
 * prop, so the glyph and `target="_blank"` can never disagree.
 *
 * Like `IconWeightContext` (ADR-036), the allow-list travels on React context,
 * not a `[data-mode-*]` token: which icon renders is decided in JS, which the
 * CSS cascade cannot carry. Lives in its own module so `Button` and
 * ThemeProvider can both import the context without an import cycle.
 */
export type ButtonIconPurpose =
  | 'external'
  | 'edit'
  | 'delete'
  | 'add'
  | 'upload'
  | 'download'
  | 'previous'
  | 'next'
  | 'menu';

/** Which side of the label a purpose's glyph sits on. */
export type ButtonIconSide = 'before' | 'after';

/** Purpose → its one glyph and the side it renders on. Single source of truth. */
export const BUTTON_ICON_PURPOSES = {
  external: { icon: 'ph:arrow-up-right', side: 'after' },
  edit: { icon: Pen, side: 'before' },
  delete: { icon: Trash, side: 'before' },
  add: { icon: Plus, side: 'before' },
  upload: { icon: CloudArrowUp, side: 'before' },
  download: { icon: Download, side: 'before' },
  previous: { icon: CaretLeft, side: 'before' },
  next: { icon: CaretRight, side: 'after' },
  menu: { icon: CaretDown, side: 'after' },
} as const satisfies Record<ButtonIconPurpose, { icon: string; side: ButtonIconSide }>;

/**
 * The Brik decision: external link only. Used when no provider is mounted.
 */
export const DEFAULT_BUTTON_ICON_PURPOSES: readonly ButtonIconPurpose[] = ['external'];

/**
 * Per-app allow-list, set by a provider (ThemeProvider's `buttonIconPurposes`
 * prop). `undefined` means no provider is mounted and callers fall back to
 * {@link DEFAULT_BUTTON_ICON_PURPOSES}.
 */
export const ButtonIconPurposesContext = createContext<readonly ButtonIconPurpose[] | undefined>(
  undefined,
);

/**
 * Resolve the ambient allow-list. Non-throwing by design: a `Button` is used in
 * trees with no provider above it, so a missing provider degrades to the Brik
 * default, never errors.
 */
export function useButtonIconPurposes(): readonly ButtonIconPurpose[] {
  return useContext(ButtonIconPurposesContext) ?? DEFAULT_BUTTON_ICON_PURPOSES;
}

const warned = new Set<ButtonIconPurpose>();

/**
 * Dev-only, once per purpose (a list of 200 rows logs once) — the same dedupe
 * as `components/utils/retiredValue.ts`, guarded the way ThemeProvider guards
 * its dev warning.
 */
export function warnDisallowedPurpose(purpose: ButtonIconPurpose): void {
  if (process.env.NODE_ENV === 'production') return;
  if (warned.has(purpose)) return;
  warned.add(purpose);
  console.warn(
    `[BDS Button] icon purpose "${purpose}" is not allowed by this theme — rendering the label only. ` +
      `Allow it with ThemeProvider \`buttonIconPurposes\`.`,
  );
}
