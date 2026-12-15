import { useState } from 'react';
import { ChartFrame, type ChartTooltipState } from './ChartFrame';
import { ChartDataTable, ChartLegend, ChartTooltipContent, titleText } from './ChartParts';
import {
  DEFAULT_CHART_EMPTY,
  formatCategory,
  type ChartBaseProps,
  type ChartColor,
  type ChartDatum,
} from './chartTypes';

/** One status a period can hold: the `data` value that selects it, its text name and its colour. */
export interface StatusStripStatus {
  /** The `data` value that selects this status. */
  value: string;
  /** Text name — the tick's accessible name, the legend, the tooltip and the data table. */
  label: string;
  /** Chart colour — `positive`, `warning`, `negative`, `info` or `neutral`. */
  color: ChartColor;
}

export interface StatusStripChartProps extends Omit<ChartBaseProps, 'height'> {
  /** One row per period, oldest first. */
  data: ChartDatum[];
  /** The `data` field naming each period — a date or a label. */
  periodKey: string;
  /** The `data` field holding each period's status value. */
  statusKey: string;
  /** The statuses a period can hold. Default healthy · degraded · down · no data. */
  statuses?: StatusStripStatus[];
  /** Show the text legend under the strip. Default `true`; colour is never the only label. */
  showLegend?: boolean;
  /** Heads the data table's first column. Default `"Period"`. */
  periodLabel?: string;
  /** Strip height in px. Default `40`. */
  height?: number;
}

/** Default statuses — the four a health row needs. */
export const DEFAULT_STATUS_STRIP_STATUSES: StatusStripStatus[] = [
  { value: 'healthy', label: 'Healthy', color: 'positive' },
  { value: 'degraded', label: 'Degraded', color: 'warning' },
  { value: 'down', label: 'Down', color: 'negative' },
  { value: 'unknown', label: 'No data', color: 'neutral' },
];

/** Gap between ticks, px. */
const GAP = 2;

/**
 * StatusStripChart — when was it healthy, degraded or down. One tick per
 * period, coloured by status. Each tick carries its period and status as an
 * accessible name, and the legend names every status in text.
 *
 * @summary One tick per period, coloured by status — healthy, degraded, down
 */
export function StatusStripChart({
  data,
  periodKey,
  statusKey,
  statuses = DEFAULT_STATUS_STRIP_STATUSES,
  showLegend = true,
  periodLabel = 'Period',
  height = 40,
  title,
  empty,
  emptyState = DEFAULT_CHART_EMPTY,
  ...frameProps
}: StatusStripChartProps) {
  const [tooltip, setTooltip] = useState<ChartTooltipState | null>(null);
  const name = titleText(title);

  const byValue = new Map(statuses.map((s) => [s.value, s]));
  const fallback = statuses[statuses.length - 1];
  const periods = data.map((d, i) => {
    const period = formatCategory(d[periodKey]);
    const raw = formatCategory(d[statusKey]);
    const status = byValue.get(raw) ?? fallback;
    return { key: `${i}-${period}`, period, status };
  });

  const legend = showLegend ? (
    <ChartLegend items={statuses.map((s) => ({ key: s.value, label: s.label, color: s.color }))} />
  ) : undefined;

  const table = (
    <ChartDataTable
      label={`${name} data`}
      columns={[
        { key: 'period', label: periodLabel },
        { key: 'status', label: 'Status' },
      ]}
      rows={periods.map((p) => ({ period: p.period, status: p.status?.label ?? '' }))}
    />
  );

  return (
    <ChartFrame
      title={title}
      legend={legend}
      tooltip={tooltip}
      table={table}
      height={height}
      empty={empty ?? (data.length === 0 || statuses.length === 0)}
      emptyState={emptyState}
      {...frameProps}
    >
      {({ width, height: plotHeight }) => {
        const tick = periods.length > 0 ? width / periods.length : 0;
        return (
          <svg
            className="bds-chart__svg"
            width={width}
            height={plotHeight}
            role="group"
            aria-label={`${name}, status strip of ${periods.length} periods`}
            onPointerLeave={() => setTooltip(null)}
          >
            {periods.map((p, i) => {
              const x = i * tick;
              return (
                <g key={p.key} data-chart-color={p.status?.color}>
                  <rect
                    className="bds-chart__bar"
                    x={x + GAP / 2}
                    y={0}
                    width={Math.max(0, tick - GAP)}
                    height={plotHeight}
                    role="img"
                    aria-label={`${p.period}: ${p.status?.label ?? ''}`}
                    onPointerEnter={() =>
                      setTooltip({
                        x: x + tick / 2,
                        y: plotHeight / 2,
                        content: (
                          <ChartTooltipContent
                            title={p.period}
                            rows={[
                              {
                                key: p.key,
                                label: 'Status',
                                color: p.status?.color ?? 'neutral',
                                value: p.status?.label ?? '',
                              },
                            ]}
                          />
                        ),
                      })
                    }
                  />
                </g>
              );
            })}
          </svg>
        );
      }}
    </ChartFrame>
  );
}

export default StatusStripChart;
