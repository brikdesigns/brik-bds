import { type HTMLAttributes, type ReactNode } from 'react';
import { bdsClass } from '../../utils';
import { Stat } from '../Stat';
import type { StatTrend } from '../Stat/Stat';
import { renderActionSlots, type SectionActions } from '../ButtonGroup/actionSlots';
import './Chart.css';

export interface MetricProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** What the figure counts — `"Q1 revenue"`. Shown above the value. */
  label: ReactNode;
  /** The figure, pre-formatted — `"$48,250"`. The tile applies no numeric formatting. */
  value: ReactNode;
  /** One line under the value, at most one figure. Use it or `description`, not both. */
  detail?: ReactNode;
  /** Change against a prior period — `{ direction, delta }`, an arrow plus the pre-formatted delta. */
  trend?: StatTrend;
  /** A slot under the figure — one `Sparkline`, ProgressBar or Meter. */
  supplementary?: ReactNode;
  /** Context for the figure — clamped to two lines. */
  description?: ReactNode;
  /** Trailing action slots — max 1 `primary` + 1 `secondary` (or two `secondary`), sized `sm`. */
  action?: SectionActions;
}

/**
 * Metric — the framed dashboard tile for one big number.
 *
 * A `Stat` (`order="label-first"`) inside a bordered surface, with an optional
 * trailing action. `Stat` is the unframed figure; `Metric` is the tile around it.
 *
 * @summary Framed dashboard tile for one big number
 *
 * @example
 * <Metric label="Q1 revenue" value="$48,250" detail="Across 14 invoices" />
 */
export function Metric({
  label,
  value,
  detail,
  trend,
  supplementary,
  description,
  action,
  className,
  ...rest
}: MetricProps) {
  const actionNode = renderActionSlots(action, 'card');
  return (
    <div className={bdsClass('bds-metric', className)} {...rest}>
      <Stat
        className="bds-metric__content"
        order="label-first"
        label={label}
        value={value}
        detail={detail}
        trend={trend}
        supplementary={supplementary}
        description={description}
      />
      {actionNode && <div className="bds-metric__action">{actionNode}</div>}
    </div>
  );
}
