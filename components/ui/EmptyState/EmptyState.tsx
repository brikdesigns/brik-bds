import { type HTMLAttributes, type ReactNode } from 'react';
import { bdsClass } from '../../utils';
import { renderActionSlots, type PromptActions } from '../ButtonGroup/actionSlots';
import './EmptyState.css';

export interface EmptyStateProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  /** Heading text */
  title: string;
  /** Optional description below the title */
  description?: string;
  /**
   * Optional illustration/media rendered above the text. Compose a BDS
   * primitive — canonically an `<Image ratio="…" src="…" />` (or, once the
   * illustration kit ships runtime assets, an illustration node). Omit to
   * hide; presence is the show/hide control.
   */
  media?: ReactNode;
  /** Actions as slots — max 1 `primary` + 1 `secondary`, size `sm`. A third action is a type error. */
  actions?: PromptActions;
  /** Optional custom content below the text and actions */
  children?: ReactNode;
  /**
   * Strip the surface chrome (background, border, min-height) so the empty
   * state sits flush inside a container that already provides its own surface.
   */
  inline?: boolean;
}

/**
 * EmptyState — feedback component for empty content areas
 *
 * Displays an optional centered illustration/media, a title, an optional
 * description, and an optional `sm` action slots (one primary, one secondary) within a bordered surface
 * container. The `media` slot is composed (canonically an `<Image>`); its
 * presence is the show/hide control.
 *
 * @summary Empty/zero-state messaging with optional media + action
 */
export function EmptyState({
  title,
  description,
  media,
  actions,
  children,
  inline,
  className,
  style,
  ...props
}: EmptyStateProps) {
  return (
    <div
      className={bdsClass('bds-empty-state', className)}
      style={style}
      data-inline={inline || undefined}
      {...props}
    >
      {media && <div className="bds-empty-state__media">{media}</div>}
      <div className="bds-empty-state__text">
        <h2 className="bds-empty-state__title">{title}</h2>
        {description && <p className="bds-empty-state__description">{description}</p>}
      </div>
      {renderActionSlots(actions, 'prompt')}
      {children}
    </div>
  );
}

export default EmptyState;
