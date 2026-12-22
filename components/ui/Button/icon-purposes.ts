import { createContext, useContext } from 'react';
import {
  ACTION_ICONS,
  ArrowDown,
  ArrowUp,
  Bell,
  CaretDown,
  CaretDownBold,
  CaretLeft,
  CaretRight,
  CaretUpBold,
  CheckCircle,
  CloudArrowUp,
  Copy,
  Download,
  Ellipsis,
  Pen,
  Plus,
  Trash,
  X,
} from '../../icons';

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
 * Icon-only button purposes (#3623) — the fixed list of reasons an icon-only
 * `Button` (`iconPurpose` + `label`, no children) may exist. The glyph is the
 * button's only visible content, so these are **not** gated by the theme's
 * allow-list: there is no text-only fallback to degrade to.
 *
 * Drawn from BDS call sites plus portal usage at two or more sites. A purpose
 * that shares a name with a text purpose, or with `ACTION_ICONS` (#1127),
 * reuses that glyph, so one purpose never shows two glyphs. Needs a purpose
 * that is not here? Add it, with its reason, rather than reaching for a raw
 * icon.
 */
export type ButtonIconOnlyPurpose =
  | 'view'
  | 'edit'
  | 'delete'
  | 'add'
  | 'remove'
  | 'close'
  | 'more'
  | 'menu'
  | 'previous'
  | 'next'
  | 'move-up'
  | 'move-down'
  | 'minimize'
  | 'restore'
  | 'open-external'
  | 'sync'
  | 'connect'
  | 'disconnect'
  | 'download'
  | 'upload'
  | 'copy'
  | 'start'
  | 'complete'
  | 'help'
  | 'notifications'
  | 'expand'
  | 'collapse'
  | 'sidebar'
  | 'dark-mode'
  | 'light-mode'
  | 'activity'
  | 'operations'
  | 'fleet'
  | 'linkedin'
  | 'email'
  | 'website';

/** Icon-only purpose → its one glyph. Single source of truth. */
export const BUTTON_ICON_ONLY_PURPOSES = {
  /** Read / inspect a record. */
  view: ACTION_ICONS.view,
  /** Edit a record. */
  edit: BUTTON_ICON_PURPOSES.edit.icon,
  /** Delete a record (destructive). */
  delete: BUTTON_ICON_PURPOSES.delete.icon,
  /** Add / create a record. */
  add: BUTTON_ICON_PURPOSES.add.icon,
  /** Take an entry out of a list without deleting the record behind it. */
  remove: 'ph:minus-circle',
  /** Close or dismiss a panel, toast or notice. */
  close: X,
  /** Open a menu of further actions. */
  more: Ellipsis,
  /** Open a menu of choices (a switcher). */
  menu: BUTTON_ICON_PURPOSES.menu.icon,
  /** Step to the previous page, period or item. */
  previous: BUTTON_ICON_PURPOSES.previous.icon,
  /** Step to the next page, period or item. */
  next: BUTTON_ICON_PURPOSES.next.icon,
  /** Move a list entry up one place. */
  'move-up': ArrowUp,
  /** Move a list entry down one place. */
  'move-down': ArrowDown,
  /** Shrink a floating panel to its header. */
  minimize: CaretDownBold,
  /** Bring a minimized floating panel back to full size. */
  restore: CaretUpBold,
  /** Open in an external system, in a new tab. */
  'open-external': ACTION_ICONS.openExternal,
  /** Sync or refresh from a source. */
  sync: ACTION_ICONS.sync,
  /** Set up, connect or test an integration. */
  connect: ACTION_ICONS.connect,
  /** Disconnect / unlink an integration. */
  disconnect: ACTION_ICONS.disconnect,
  /** Download a file. */
  download: BUTTON_ICON_PURPOSES.download.icon,
  /** Upload a file. */
  upload: BUTTON_ICON_PURPOSES.upload.icon,
  /** Copy to the clipboard. */
  copy: Copy,
  /** Start a task or run. */
  start: 'ph:play',
  /** Mark a task complete. */
  complete: CheckCircle,
  /** Open help or support. */
  help: 'ph:question',
  /** Open notifications. */
  notifications: Bell,
  /** Reveal a collapsed row or group. */
  expand: CaretRight,
  /** Hide an expanded row or group. */
  collapse: CaretDown,
  /** Collapse or expand a side panel. */
  sidebar: 'ph:sidebar-simple',
  /** Switch to the dark theme. */
  'dark-mode': 'ph:moon',
  /** Switch to the light theme. */
  'light-mode': 'ph:sun',
  /** Open the activity feed (top-bar chrome). */
  activity: 'ph:lightning',
  /** Open the operations view (top-bar chrome). */
  operations: 'ph:gauge',
  /** Open the agent fleet view (top-bar chrome). */
  fleet: 'ph:robot',
  /** Open a person's or company's LinkedIn profile. */
  linkedin: 'ph:linkedin-logo',
  /** Email a person or company. */
  email: 'ph:envelope-simple',
  /** Open a person's or company's website. */
  website: 'ph:globe',
} as const satisfies Record<ButtonIconOnlyPurpose, string>;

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
