import type { HTMLAttributes } from 'react';
import { bdsClass } from '../../utils';
import type { SectionActions } from '../ButtonGroup';
import { renderActionSlots } from '../ButtonGroup/actionSlots';
import './ContentHeader.css';

export type ContentHeaderTitleAs = 'h2' | 'h3';

export interface ContentHeaderProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  /** Header title — renders as a heading element (default `<h2>`). */
  title?: string;
  /** Optional secondary line below the title. */
  subtitle?: string;
  /**
   * Action slots rendered flush-right of the title row — max 2 (two
   * `secondary`, or `primary` + `secondary`), size `sm`. A `destructive` action
   * goes into the "⋯" overflow Menu and is not counted. See {@link SectionActions}.
   * Actions here apply to every section below the header.
   */
  actions?: SectionActions;
  /**
   * HTML element for the title. Default `h2` — a body header sits directly
   * under the page's `<h1>`. Use `h3` only when it is nested under an
   * existing `<h2>`.
   */
  titleAs?: ContentHeaderTitleAs;
}

/**
 * ContentHeader — page-body header over a run of `DataSection`s.
 *
 * Holds a title plus actions that apply to every section below it. Sits
 * directly inside `PageContent`; the sections that follow take
 * `titleAs="h3"`. Its title renders one step above `DataSection`
 * (`--bds-heading-md`) so the two outline levels read as parent and child.
 * @summary Page-body header over a run of data sections
 */
export function ContentHeader({
  title,
  subtitle,
  actions,
  titleAs = 'h2',
  className,
  ...props
}: ContentHeaderProps) {
  const TitleTag = titleAs;

  return (
    <header className={bdsClass('bds-content-header', className)} {...props}>
      {(title || subtitle) && (
        <div className="bds-content-header__titles">
          {title && <TitleTag className="bds-content-header__title">{title}</TitleTag>}
          {subtitle && <p className="bds-content-header__subtitle">{subtitle}</p>}
        </div>
      )}
      {actions && (
        <div className="bds-content-header__actions">{renderActionSlots(actions, 'section')}</div>
      )}
    </header>
  );
}

export default ContentHeader;
