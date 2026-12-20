import type { ButtonSize } from '../Button';

/**
 * Per-container button rules — the code form of the table in
 * `button-group.mdx` § Button rules by container. A container adopts its row;
 * the caller does not choose the count, hierarchy or size.
 *
 * - `max` — most non-destructive buttons the container holds. Destructive
 *   actions never count.
 * - `size` — default size for every button without its own `size`.
 * - `destructive` — where the destructive action goes: `inline` (far left of
 *   the group) or `overflow` (inside the "⋯" Menu).
 *
 * Later levels (table-row, filter-bar) add a row here.
 */
export const BUTTON_GROUP_LEVELS = {
  page: { max: 3, size: 'md', destructive: 'inline' },
  section: { max: 2, size: 'sm', destructive: 'overflow' },
  card: { max: 2, size: 'sm', destructive: 'overflow' },
  prompt: { max: 2, size: 'sm', destructive: 'inline' },
  footer: { max: 2, size: 'md', destructive: 'inline' },
} as const satisfies Record<string, { max: number; size: ButtonSize; destructive: 'inline' | 'overflow' }>;

/** A container level a `ButtonGroup` can enforce. */
export type ButtonGroupLevel = keyof typeof BUTTON_GROUP_LEVELS;
