import { type HTMLAttributes, type ReactNode } from 'react';
import { bdsClass, resolveRetiredProp, resolveRetiredValue } from '../../utils';
import './Field.css';

export type FieldOrientation = 'vertical' | 'horizontal';

export type FieldSpan = 'full';
export type FieldDensity = 'comfortable' | 'compact';

/** Retired `tier` spellings → `density` (ADR-033 § 2: density is spacing compression, not tier). */
const RETIRED_TIERS: Record<string, FieldDensity> = { standard: 'comfortable' };
const RETIRED_TIER_REPLACEMENTS: Record<string, string> = { standard: 'density="comfortable"' };
export type FieldHelperTone = 'neutral' | 'negative';

const RETIRED_TONES: Record<string, FieldHelperTone> = { error: 'negative' };

export interface FieldProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Field label — rendered above (vertical) or beside (horizontal) the value. */
  label: string;
  /** Value content — text, <TagGroup>, <BulletList>, <a>, or any ReactNode. */
  children?: ReactNode;
  /** `vertical` = label above value (default). `horizontal` = label / value on one row. */
  orientation?: FieldOrientation;
  /**
   * Label density override. **Omit it** — density is derived from the
   * container, so a Field is page-density (`--bds-label-md`) by default and
   * sheet-density (`--bds-label-sm`) inside a `Sheet` body, with no prop passed.
   *
   * Pass a value only to pin against the container: `comfortable` forces
   * `--bds-label-md` even inside a Sheet body, `compact` forces `--bds-label-sm`
   * anywhere. A dual-context component should not pass this at all.
   */
  density?: FieldDensity;
  /**
   * @deprecated Use `density` instead (ADR-033 § 2). `standard` → `comfortable`;
   * `compact` is unchanged. Honoured for one minor version; `density` wins when both are passed.
   */
  tier?: FieldDensity;
  /**
   * Rendered when `children` is null / undefined / empty string.
   * Defaults to the inline muted string "Not set".
   * Pass `<EmptyState />` when a whole section is empty and a larger
   * treatment is warranted — prefer inline text for per-row empties.
   */
  empty?: ReactNode;
  /**
   * `full` spans every column of a parent `FieldGrid` at every width. Omit it for
   * the default single cell. No effect outside a grid.
   */
  span?: FieldSpan;
  /** Helper or validation text rendered below the value. */
  helper?: ReactNode;
  /** Tone for the helper slot. `neutral` = muted gray (default). `negative` = red. */
  helperTone?: FieldHelperTone;
}

function isEmpty(value: ReactNode): boolean {
  return value == null || value === '' || value === false;
}

/**
 * Field — label + value pair for read-mode display on a page or in a Sheet.
 *
 * The single biggest win over ad-hoc markup: one API covers text,
 * tags, URLs, bullet lists, and empty states. Locks label typography,
 * value spacing, and the "Not set" empty treatment.
 *
 * The typography tier is **derived from the container**: page-tier by default,
 * sheet-tier inside a `Sheet` body. Pass `tier` only to pin against that. Use
 * `helper` + `helperTone` for validation or hint text below the value.
 *
 * Hierarchy is label → value → helper: a status `Badge` and a `TextLink` never
 * share the value slot — the link goes in `helper` or the section's actions.
 *
 * @summary Read-mode label + value pair, page- or sheet-tier by context
 */
export function Field({
  label,
  children,
  orientation = 'vertical',
  density,
  tier,
  empty = 'Not set',
  span,
  helper,
  helperTone,
  className,
  style,
  ...props
}: FieldProps) {
  const resolvedHelperTone =
    resolveRetiredValue('Field', 'helperTone', helperTone, RETIRED_TONES) ?? 'neutral';
  const resolvedDensity = resolveRetiredValue(
    'Field',
    'tier',
    resolveRetiredProp('Field', 'tier', 'density', tier, density),
    RETIRED_TIERS,
    RETIRED_TIER_REPLACEMENTS,
  );
  const showEmpty = isEmpty(children);

  return (
    <div
      className={bdsClass(
        'bds-field',
        `bds-field--orientation-${orientation}`,
        // Only an explicit tier emits a class. No class = the container's
        // inherited default applies, which is how context adaptivity works.
        resolvedDensity && `bds-field--density-${resolvedDensity}`,
        span && `bds-field--span-${span}`,
        className,
      )}
      style={style}
      {...props}
    >
      <span className="bds-field__label">{label}</span>
      {showEmpty ? (
        <span className="bds-field__empty">{empty}</span>
      ) : (
        <div className="bds-field__value">{children}</div>
      )}
      {helper != null && (
        <span
          className={bdsClass(
            'bds-field__helper',
            resolvedHelperTone === 'negative' && 'bds-field__helper--tone-negative',
          )}
        >
          {helper}
        </span>
      )}
    </div>
  );
}

export default Field;
