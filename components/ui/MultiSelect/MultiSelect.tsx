'use client';

import {
  useState,
  useMemo,
  useRef,
  useId,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Icon } from '../Icon';
import type { SelectSize } from '../Select/Select';
import { Chip } from '../Chip/Chip';
import { Check, CaretDownBold, XBold } from '../../icons';
import { bdsClass, type AccessibleNameProps } from '../../utils';
import './MultiSelect.css';

/**
 * MultiSelect option type
 */
export interface MultiSelectOption {
  /** Display label */
  label: string;
  /** Option value (unique identifier) */
  value: string;
  /** Optional leading node, shown on the dropdown option and on the default selected chip */
  icon?: ReactNode;
  /**
   * Custom node rendered as the selected chip instead of the default neutral
   * `Chip` — e.g. a line-colored `ServiceTag`. The dropdown option renders
   * `icon` + `label`; put a line-colored glyph or pill in `icon` to show it
   * there too.
   *
   * Two forms, both supported:
   *
   * - **Function** (preferred) — receives MultiSelect's remove control and
   *   places it wherever the chip wants it. Hand it to a slot that renders
   *   *inside* the pill (`ServiceTag`'s `trailing`) so the control inherits
   *   the chip's on-color text token and stays AA on every service fill:
   *   `chip: (remove) => <ServiceTag category="brand" trailing={remove} />`
   * - **Node** — MultiSelect renders its remove control beside the node. Kept
   *   for back-compat; the control can't inherit the chip's color from out
   *   there, so prefer the function form for colored chips.
   */
  chip?: ReactNode | ((remove: ReactNode) => ReactNode);
}

/**
 * Grouped options — section header + its options. Mirrors `Select`'s
 * `SelectOptionGroup`; the dropdown renders one labelled `role="group"` per
 * group (e.g. one group per service line).
 */
export interface MultiSelectOptionGroup {
  /** Group header label, rendered as the group's heading in the dropdown. */
  label: string;
  /** Options belonging to this group. */
  options: MultiSelectOption[];
}

function isOptionGroup(
  opt: MultiSelectOption | MultiSelectOptionGroup,
): opt is MultiSelectOptionGroup {
  return 'options' in opt;
}

/**
 * MultiSelect size variants (matching Select/TextInput)
 */
export type MultiSelectSize = SelectSize;

/**
 * MultiSelect props other than the accessible name (see `MultiSelectProps`).
 */
export interface MultiSelectBaseProps {
  /**
   * Available options to choose from. Flat options or grouped option groups —
   * mix freely; entries with an `options` key render as a labelled group in
   * the dropdown. The flat-only API stays back-compatible.
   */
  options: (MultiSelectOption | MultiSelectOptionGroup)[];
  /** Currently selected values (controlled) */
  value?: string[];
  /** Default selected values (uncontrolled) */
  defaultValue?: string[];
  /** Change handler — called with full array of selected values */
  onChange?: (values: string[]) => void;
  /** Placeholder text shown on the dropdown trigger */
  placeholder?: string;
  /** Size variant (matching Select/TextInput) */
  size?: MultiSelectSize;
  /** Helper text shown below the component */
  helperText?: string;
  /** Error message (shows error state when provided) */
  error?: string;
  /** Disabled state */
  disabled?: boolean;
  /** Full width (default: true — fills container) */
  fullWidth?: boolean;
  /** Chip size for selected items (default: matches size prop) */
  tagSize?: 'sm' | 'md' | 'lg';
  /** Optional className */
  className?: string;
  /** Optional style override */
  style?: CSSProperties;
}

/**
 * MultiSelect component props. An accessible name is required: supply `label`
 * (visible), `aria-label`, or `aria-labelledby` — applied to the dropdown
 * trigger and its listbox. Omitting all three is a type error.
 */
export type MultiSelectProps = MultiSelectBaseProps & AccessibleNameProps;

/**
 * MultiSelect - BDS themed multi-select component
 *
 * A trigger button opens a Radix Popover holding an ARIA multi-select listbox
 * (`role="listbox"`, `aria-multiselectable`). Picking an option toggles it and
 * the list stays open; each pick adds or removes a chip below the trigger,
 * and each chip has a remove button.
 *
 * Uses CSS variables for theming. All spacing, colors, typography,
 * and border-radius reference BDS tokens.
 *
 * @example
 * ```tsx
 * const [selected, setSelected] = useState<string[]>([]);
 *
 * <MultiSelect
 *   label="Services"
 *   placeholder="Select services..."
 *   options={[
 *     { label: 'Brand Design', value: 'brand' },
 *     { label: 'Marketing', value: 'marketing' },
 *     { label: 'Product Design', value: 'product' },
 *   ]}
 *   value={selected}
 *   onChange={setSelected}
 * />
 * ```
 *
 * @summary Themed multi-select listbox dropdown with chip values
 */
export function MultiSelect({
  options,
  value: controlledValue,
  defaultValue,
  onChange,
  placeholder = 'Select...',
  size = 'md',
  label,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledby,
  helperText,
  error,
  disabled = false,
  fullWidth = true,
  tagSize,
  className = '',
  style,
}: MultiSelectProps) {
  // Internal state for uncontrolled mode
  const [internalValue, setInternalValue] = useState<string[]>(defaultValue ?? []);
  const [open, setOpen] = useState(false);
  const selectedValues = controlledValue ?? internalValue;

  const baseId = useId();
  const triggerId = `${baseId}-trigger`;
  const labelId = `${baseId}-label`;
  const listboxId = `${baseId}-listbox`;
  const errorId = `${baseId}-error`;
  const helperId = `${baseId}-helper`;
  const hasError = Boolean(error);

  const listRef = useRef<HTMLDivElement>(null);
  const typeahead = useRef({ buffer: '', timer: 0 });

  const resolvedTagSize = tagSize ?? size;

  // Flatten groups to a single option list for lookups + counts.
  const flatOptions = useMemo(
    () => options.flatMap((opt) => (isOptionGroup(opt) ? opt.options : [opt])),
    [options],
  );

  const selectedSet = useMemo(() => new Set(selectedValues), [selectedValues]);

  // Count of selectable options left — drives the "all selected" placeholder.
  const remainingCount = useMemo(
    () => flatOptions.filter((opt) => !selectedSet.has(opt.value)).length,
    [flatOptions, selectedSet],
  );

  // Build a lookup map for labels
  const optionMap = useMemo(() => {
    const map = new Map<string, MultiSelectOption>();
    for (const opt of flatOptions) {
      map.set(opt.value, opt);
    }
    return map;
  }, [flatOptions]);

  function addValue(val: string) {
    if (!val || selectedValues.includes(val)) return;
    const next = [...selectedValues, val];
    if (!controlledValue) setInternalValue(next);
    onChange?.(next);
  }

  function removeValue(val: string) {
    const next = selectedValues.filter((v) => v !== val);
    if (!controlledValue) setInternalValue(next);
    onChange?.(next);
  }

  function toggleValue(val: string) {
    if (selectedSet.has(val)) removeValue(val);
    else addValue(val);
  }

  const optionEls = () =>
    Array.from(listRef.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? []);

  // Roving focus: the listbox's options are real focusable elements, so the
  // focused row is the active descendant without any aria-activedescendant.
  function handleListKeyDown(e: ReactKeyboardEvent<HTMLDivElement>) {
    const els = optionEls();
    if (els.length === 0) return;
    const current = els.indexOf(document.activeElement as HTMLElement);
    const move = (index: number) => {
      e.preventDefault();
      els[Math.max(0, Math.min(els.length - 1, index))]?.focus();
    };
    switch (e.key) {
      case 'ArrowDown':
        return move(current + 1);
      case 'ArrowUp':
        return move(current < 0 ? 0 : current - 1);
      case 'Home':
        return move(0);
      case 'End':
        return move(els.length - 1);
      case 'Enter':
      case ' ': {
        const val = els[current]?.dataset.value;
        if (val === undefined) return;
        e.preventDefault();
        toggleValue(val);
        return;
      }
      default: {
        // Type-ahead: a printable key jumps to the next option whose label
        // starts with the typed prefix (buffer resets after 500ms).
        if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return;
        const ta = typeahead.current;
        window.clearTimeout(ta.timer);
        ta.buffer += e.key.toLowerCase();
        ta.timer = window.setTimeout(() => {
          ta.buffer = '';
        }, 500);
        const ordered = [...els.slice(current + 1), ...els.slice(0, current + 1)];
        const hit = ordered.find((el) =>
          (el.dataset.label ?? '').toLowerCase().startsWith(ta.buffer),
        );
        if (hit) {
          e.preventDefault();
          hit.focus();
        }
      }
    }
  }

  function handleTriggerKeyDown(e: ReactKeyboardEvent<HTMLButtonElement>) {
    if (!disabled && !open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      setOpen(true);
    }
  }

  const renderOption = (opt: MultiSelectOption) => {
    const isSelected = selectedSet.has(opt.value);
    return (
      <div
        key={opt.value}
        role="option"
        tabIndex={-1}
        aria-selected={isSelected}
        data-value={opt.value}
        data-label={opt.label}
        className={bdsClass(
          'bds-multi-select__option',
          isSelected && 'bds-multi-select__option--selected',
        )}
        onClick={() => toggleValue(opt.value)}
      >
        {opt.icon && (
          <span className="bds-multi-select__option-icon" aria-hidden="true">
            {opt.icon}
          </span>
        )}
        <span className="bds-multi-select__option-label">{opt.label}</span>
        <span className="bds-multi-select__option-check" aria-hidden="true">
          {isSelected && <Icon icon={Check} />}
        </span>
      </div>
    );
  };

  // The listbox takes the same accessible name as the trigger.
  const listboxName = ariaLabelledby
    ? { 'aria-labelledby': ariaLabelledby }
    : label
      ? { 'aria-labelledby': labelId }
      : { 'aria-label': ariaLabel };

  return (
    <div
      className={bdsClass(
        'bds-multi-select',
        `bds-multi-select--size-${size}`,
        !fullWidth && 'bds-multi-select--auto-width',
        className,
      )}
      style={style}
    >
      {label && (
        <label
          id={labelId}
          htmlFor={triggerId}
          className={bdsClass(
            'bds-multi-select__label',
            hasError && 'bds-multi-select__label--tone-negative',
          )}
        >
          {label}
        </label>
      )}

      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild disabled={disabled}>
          <button
            id={triggerId}
            type="button"
            className={bdsClass(
              'bds-multi-select__trigger',
              hasError && 'bds-multi-select__trigger--tone-negative',
              open && 'bds-multi-select__trigger--open',
            )}
            aria-haspopup="listbox"
            aria-label={label ? undefined : ariaLabel}
            aria-labelledby={ariaLabelledby}
            aria-describedby={error ? errorId : helperText ? helperId : undefined}
            onKeyDown={handleTriggerKeyDown}
          >
            <span className="bds-multi-select__placeholder">
              {remainingCount === 0 ? 'All options selected' : placeholder}
            </span>
            <span className="bds-multi-select__chevron" aria-hidden="true">
              <Icon icon={CaretDownBold} />
            </span>
          </button>
        </Popover.Trigger>

        <Popover.Portal>
          <Popover.Content
            role="presentation"
            sideOffset={4}
            align="start"
            className="bds-multi-select__popover"
            onOpenAutoFocus={(e) => {
              // Land on the first picked option (else the first option) so the
              // arrow keys work immediately.
              e.preventDefault();
              const els = optionEls();
              (els.find((el) => el.getAttribute('aria-selected') === 'true') ?? els[0])?.focus();
            }}
          >
            <div
              ref={listRef}
              id={listboxId}
              role="listbox"
              aria-multiselectable="true"
              {...listboxName}
              className="bds-multi-select__listbox"
              onKeyDown={handleListKeyDown}
            >
              {options.map((entry, i) =>
                isOptionGroup(entry) ? (
                  <div
                    key={`${entry.label}-${i}`}
                    role="group"
                    aria-labelledby={`${baseId}-group-${i}`}
                    className="bds-multi-select__group"
                  >
                    <div
                      id={`${baseId}-group-${i}`}
                      role="presentation"
                      className="bds-multi-select__group-label"
                    >
                      {entry.label}
                    </div>
                    {entry.options.map(renderOption)}
                  </div>
                ) : (
                  renderOption(entry)
                ),
              )}
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>

      {error && (
        <span id={errorId} className="bds-multi-select__helper bds-multi-select__helper--tone-negative" role="alert">
          {error}
        </span>
      )}
      {helperText && !error && (
        <span id={helperId} className="bds-multi-select__helper">
          {helperText}
        </span>
      )}

      {selectedValues.length > 0 && (
        <div className="bds-multi-select__tags">
          {selectedValues.map((val) => {
            const opt = optionMap.get(val);
            if (!opt) return null;
            // Custom chip (e.g. a line-colored ServiceTag). MultiSelect always
            // owns the remove control; the function form lets the chip place it
            // in its own trailing slot, the node form renders it alongside.
            if (opt.chip) {
              const remove = disabled ? null : (
                <button
                  type="button"
                  className="bds-multi-select__remove"
                  aria-label={`Remove ${opt.label}`}
                  onClick={() => removeValue(val)}
                >
                  <Icon icon={XBold} />
                </button>
              );
              return (
                <span key={val} className="bds-multi-select__item">
                  {typeof opt.chip === 'function' ? (
                    opt.chip(remove)
                  ) : (
                    <>
                      {opt.chip}
                      {remove}
                    </>
                  )}
                </span>
              );
            }
            return (
              <Chip
                key={val}
                label={opt.label}
                size={resolvedTagSize}
                icon={opt.icon}
                onRemove={disabled ? undefined : () => removeValue(val)}
                disabled={disabled}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

export default MultiSelect;
