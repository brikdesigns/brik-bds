import type { ButtonSize } from '../Button';

/**
 * Per-container button rules — the code form of the table in
 * `button-group.mdx` § Button rules by container. A container adopts its row;
 * the caller does not choose the count, hierarchy or size.
 *
 * - `max` — most non-destructive buttons the container holds. Destructive
 *   actions never count — except `table-row`, which counts them (see `folds`).
 * - `size` — default size for every button without its own `size`.
 * - `destructive` — where the destructive action goes: `inline` (far left of
 *   the group) or `overflow` (inside the "⋯" Menu).
 *
 * - `folds` — the container folds extra buttons into its "⋯" overflow rather
 *   than reporting them: no development error for a count over `max`. `max` is
 *   then the visible count before the fold. `table-row` folds only when the
 *   TOTAL action count, destructive included, is over `max`: up to 3 actions
 *   (e.g. View + Delete) all stay inline, and `destructive: 'overflow'` means
 *   a destructive action goes last in the "⋯" Menu once the row does fold.
 */
export const BUTTON_GROUP_LEVELS = {
  page: { max: 3, size: 'md', destructive: 'inline' },
  section: { max: 2, size: 'sm', destructive: 'overflow' },
  card: { max: 2, size: 'sm', destructive: 'overflow' },
  prompt: { max: 2, size: 'sm', destructive: 'inline' },
  footer: { max: 2, size: 'md', destructive: 'inline' },
  toolbar: { max: 2, size: 'sm', destructive: 'inline' },
  'table-row': { max: 3, size: 'sm', destructive: 'overflow', folds: true },
} as const satisfies Record<
  string,
  { max: number; size: ButtonSize; destructive: 'inline' | 'overflow'; folds?: boolean }
>;

/** A container level a `ButtonGroup` can enforce. */
export type ButtonGroupLevel = keyof typeof BUTTON_GROUP_LEVELS;
