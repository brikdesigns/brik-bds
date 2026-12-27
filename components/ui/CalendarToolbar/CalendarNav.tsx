import { Button, type ButtonSize } from '../Button';
import './CalendarNav.css';

export interface CalendarNavProps {
  /** Size of the three buttons. Default `sm`, the CalendarToolbar size. */
  size?: ButtonSize;
  /** Accessible name of the previous icon button (default "Previous"). */
  prevLabel?: string;
  /** Visible text of the Today button (default "Today"). */
  todayLabel?: string;
  /** Accessible name of the next icon button (default "Next"). */
  nextLabel?: string;
  /** Step to the previous period. Ignored when `prevHref` is set. */
  onPrev?: () => void;
  /** Jump to the current period. Ignored when `todayHref` is set. */
  onToday?: () => void;
  /** Step to the next period. Ignored when `nextHref` is set. */
  onNext?: () => void;
  /** Link equivalent of `onPrev` — serializable, so a server component can pass it. Wins over `onPrev`. */
  prevHref?: string;
  /** Link equivalent of `onToday`. Wins over `onToday`. */
  todayHref?: string;
  /** Link equivalent of `onNext`. Wins over `onNext`. */
  nextHref?: string;
  /** Disable Previous (no limit reached → leave unset). */
  prevDisabled?: boolean;
  /** Disable Today (e.g. already on the current period). */
  todayDisabled?: boolean;
  /** Disable Next. */
  nextDisabled?: boolean;
}

/**
 * The prev / Today / next group of `CalendarToolbar`, single-sourced so
 * `PageHeader variant="calendar"` renders the same markup. Internal: it is not
 * exported from the package index; consumers use one of those two components.
 *
 * Each control is an `<a>` when its `*Href` is set and it is not disabled,
 * otherwise a `<button>`. A disabled control never carries an href — a disabled
 * anchor would still navigate. Two `Button` calls per control rather than a
 * spread, because `href` discriminates Button's anchor/button prop union.
 */
export function CalendarNav({
  size = 'sm',
  prevLabel = 'Previous',
  todayLabel = 'Today',
  nextLabel = 'Next',
  onPrev,
  onToday,
  onNext,
  prevHref,
  todayHref,
  nextHref,
  prevDisabled,
  todayDisabled,
  nextDisabled,
}: CalendarNavProps) {
  return (
    <div className="bds-calendar-toolbar__nav" role="group" aria-label="Navigate calendar">
      {prevHref && !prevDisabled ? (
        <Button variant="secondary" size={size} iconPurpose="previous" label={prevLabel} href={prevHref} />
      ) : (
        <Button variant="secondary" size={size} iconPurpose="previous" label={prevLabel} onClick={onPrev} disabled={prevDisabled} />
      )}
      {todayHref && !todayDisabled ? (
        <Button variant="secondary" size={size} href={todayHref}>
          {todayLabel}
        </Button>
      ) : (
        <Button variant="secondary" size={size} onClick={onToday} disabled={todayDisabled}>
          {todayLabel}
        </Button>
      )}
      {nextHref && !nextDisabled ? (
        <Button variant="secondary" size={size} iconPurpose="next" label={nextLabel} href={nextHref} />
      ) : (
        <Button variant="secondary" size={size} iconPurpose="next" label={nextLabel} onClick={onNext} disabled={nextDisabled} />
      )}
    </div>
  );
}
