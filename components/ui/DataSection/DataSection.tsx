import { Children, isValidElement, type HTMLAttributes, type ReactNode } from 'react';
import { bdsClass } from '../../utils';
import type { SectionActions } from '../ButtonGroup';
import { renderActionSlots } from '../ButtonGroup/actionSlots';
import { FieldGrid, type FieldGridColumns } from '../FieldGrid';
import { Skeleton } from '../Skeleton';
import './DataSection.css';

export type DataSectionSpacing = 'md' | 'lg';
export type DataSectionTitleAs = 'h2' | 'h3';

const DEFAULT_SKELETON_COLUMNS: FieldGridColumns = 2;
const DEFAULT_SKELETON_FIELD_COUNT = 4;

/**
 * Reads the shape (`columns` + field count) that the loading skeleton
 * should render from `children`. When `children` is a single `<FieldGrid>`
 * element, matches its `columns` and cell count; otherwise falls back to
 * a generic 2-column, 4-field shape.
 */
function resolveSkeletonShape(children: ReactNode): { columns: FieldGridColumns; count: number } {
  if (isValidElement(children) && children.type === FieldGrid) {
    const { columns = DEFAULT_SKELETON_COLUMNS, children: gridChildren } = children.props as {
      columns?: FieldGridColumns;
      children?: ReactNode;
    };
    return { columns, count: Children.count(gridChildren) || columns * 2 };
  }
  return { columns: DEFAULT_SKELETON_COLUMNS, count: DEFAULT_SKELETON_FIELD_COUNT };
}

export interface DataSectionProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  /** Section title — renders as a heading element (default `<h2>`). */
  title?: string;
  /** Optional secondary line below the title. */
  subtitle?: ReactNode;
  /**
   * Action slots rendered flush-right of the title row — max 2 (two
   * `secondary`, or `primary` + `secondary`), size `sm`. A `destructive` action
   * goes into the "⋯" overflow Menu and is not counted. See {@link SectionActions}.
   */
  actions?: SectionActions;
  /**
   * Centered control slot rendered between the title and `actions` in the
   * header — e.g. a month `<DatePicker>` for a section that browses a time
   * series. When set, the header lays out as a `1fr auto 1fr` grid so the
   * control is optically centered regardless of title/action widths.
   * Suppressed while `loading`, like `actions`.
   */
  headerControl?: ReactNode;
  /**
   * Section body — typically a `<FieldGrid>` of `<Field>`s, but any content works.
   */
  children?: ReactNode;
  /** Vertical rhythm between this section and the next. Default `lg`. */
  spacing?: DataSectionSpacing;
  /**
   * HTML element for the title.
   * Default `h2` — the common case is one DataSection sibling of the page's `<h1>`.
   * Use `h3` only when a DataSection is nested under an existing `<h2>`.
   */
  titleAs?: DataSectionTitleAs;
  /**
   * When `true`, renders the body as `Skeleton` field-row placeholders
   * instead of `children`, matching the column count `children` would have
   * produced (reads `columns` + cell count off a `<FieldGrid>` child,
   * falling back to a generic 2-column shape). Title renders unchanged;
   * `actions` is suppressed. Default `false`.
   */
  loading?: boolean;
}

/**
 * DataSection — page-side section wrapper for read-mode data.
 *
 * Groups a titled block of data (typically a `<FieldGrid>` of `<Field>`s) with
 * an optional actions slot. Page analog to `<SheetSection>`, which lives
 * inside a Sheet body and renders its heading at `h3` by default.
 *
 * The title is a real heading node in the page outline — default `<h2>`,
 * rendered with heading-tier typography. It is NOT an uppercase label.
 * @summary Page-side wrapper for read-mode data sections
 *
 * @see Blueprints/read-mode-page — composition with FieldGrid + Field + ButtonGroup.
 */
export function DataSection({
  title,
  subtitle,
  actions,
  headerControl,
  children,
  spacing = 'lg',
  titleAs = 'h2',
  loading = false,
  className,
  style,
  ...props
}: DataSectionProps) {
  const TitleTag = titleAs;
  const showControl = Boolean(headerControl) && !loading;
  const hasHeader = Boolean(title || subtitle || (actions && !loading) || showControl);
  const skeletonShape = loading ? resolveSkeletonShape(children) : null;

  return (
    <section
      className={bdsClass(
        'bds-data-section',
        `bds-data-section--spacing-${spacing}`,
        className,
      )}
      style={style}
      aria-busy={loading || undefined}
      {...props}
    >
      {hasHeader && (
        <header
          className={bdsClass(
            'bds-data-section__header',
            showControl && 'bds-data-section__header--with-control',
          )}
        >
          {(title || subtitle) && (
            <div className="bds-data-section__titles">
              {title && <TitleTag className="bds-data-section__title">{title}</TitleTag>}
              {subtitle && <p className="bds-data-section__subtitle">{subtitle}</p>}
            </div>
          )}
          {showControl && (
            <div className="bds-data-section__header-control">{headerControl}</div>
          )}
          {actions && !loading && (
            <div className="bds-data-section__actions">{renderActionSlots(actions, 'section')}</div>
          )}
        </header>
      )}
      {skeletonShape ? (
        <div className="bds-data-section__content" aria-hidden="true">
          <FieldGrid columns={skeletonShape.columns}>
            {Array.from({ length: skeletonShape.count }).map((_, i) => (
              <div key={i} className="bds-data-section__skeleton-field">
                <Skeleton variant="text" width="35%" height={12} />
                <Skeleton variant="text" width="70%" />
              </div>
            ))}
          </FieldGrid>
        </div>
      ) : (
        children && <div className="bds-data-section__content">{children}</div>
      )}
    </section>
  );
}

export default DataSection;
