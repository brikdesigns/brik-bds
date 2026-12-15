import { useState } from 'react';
import { ChartFrame, type ChartTooltipState } from './ChartFrame';
import { ChartDataTable, ChartTooltipContent, titleText, truncateLabel } from './ChartParts';
import {
  DEFAULT_CHART_EMPTY,
  defaultValueFormatter,
  estimateLabelWidth,
  formatCategory,
  readValue,
  type ChartBaseProps,
  type ChartColor,
  type ChartDatum,
  type ChartValueFormatter,
} from './chartTypes';

export interface FunnelChartProps extends ChartBaseProps {
  /** One row per stage, in funnel order — the first stage is the whole. Keep it to 8 or fewer. */
  data: ChartDatum[];
  /** The `data` field naming each stage. */
  stageKey: string;
  /** The numeric `data` field counting each stage. */
  valueKey: string;
  /** Colour of every stage. Default `categorical-1`; the stages are one series, so they share it. */
  color?: ChartColor;
  /** Formats counts in the stage labels, the tooltip and the data table. */
  valueFormatter?: ChartValueFormatter;
  /** Heads the data table's first column. Default `"Stage"`. */
  stageLabel?: string;
}

interface Stage {
  key: string;
  label: string;
  value: number;
}

const percentFormat = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 1 });

/** Row gap between stage marks, px. */
const GAP = 2;
/** Room for a two-line label (name over count and share), px. */
const TWO_LINE_ROW = 34;

/**
 * FunnelChart — how many survive each stage. Each stage's width is its count,
 * and the marks taper into the next stage so the drop is visible. The name,
 * count and share of the first stage sit beside the marks, never on them.
 *
 * @summary How many survive each stage — name, count and share of the first
 */
export function FunnelChart({
  data,
  stageKey,
  valueKey,
  color = 'categorical-1',
  valueFormatter = defaultValueFormatter,
  stageLabel = 'Stage',
  title,
  empty,
  emptyState = DEFAULT_CHART_EMPTY,
  ...frameProps
}: FunnelChartProps) {
  const [tooltip, setTooltip] = useState<ChartTooltipState | null>(null);
  const name = titleText(title);

  const stages: Stage[] = data.map((d, i) => {
    const label = formatCategory(d[stageKey]);
    return { key: `${i}-${label}`, label, value: Math.max(0, readValue(d, valueKey) ?? 0) };
  });
  const first = stages[0]?.value ?? 0;
  const share = (v: number) => percentFormat.format(first > 0 ? v / first : 0);

  const table = (
    <ChartDataTable
      label={`${name} data`}
      columns={[
        { key: 'stage', label: stageLabel },
        { key: 'value', label: 'Count', numeric: true },
        { key: 'share', label: 'Share of first stage', numeric: true },
      ]}
      rows={stages.map((s) => ({ stage: s.label, value: valueFormatter(s.value), share: share(s.value) }))}
    />
  );

  return (
    <ChartFrame
      title={title}
      tooltip={tooltip}
      table={table}
      empty={empty ?? (data.length === 0 || first === 0)}
      emptyState={emptyState}
      {...frameProps}
    >
      {({ width, height }) => {
        const labelWidth = Math.min(
          Math.round(width * 0.4),
          Math.max(...stages.map((s) => estimateLabelWidth(`${valueFormatter(s.value)} · ${share(s.value)}`)), 80),
        );
        const plotX = labelWidth + 12;
        const plotWidth = Math.max(0, width - plotX);
        const rowHeight = stages.length > 0 ? height / stages.length : 0;
        const twoLines = rowHeight >= TWO_LINE_ROW;
        const markWidth = (v: number) => (first > 0 ? (v / first) * plotWidth : 0);

        return (
          <svg
            className="bds-chart__svg"
            width={width}
            height={height}
            role="img"
            aria-label={`${name}, funnel chart of ${stages.length} stages`}
            onPointerLeave={() => setTooltip(null)}
          >
            {stages.map((s, i) => {
              const top = i * rowHeight;
              const bottom = top + rowHeight - GAP;
              const mid = (top + bottom) / 2;
              const cx = plotX + plotWidth / 2;
              const w = markWidth(s.value);
              // Taper into the next stage; the last stage keeps its own width.
              const next = i < stages.length - 1 ? markWidth(stages[i + 1].value) : w;
              const points = [
                [cx - w / 2, top],
                [cx + w / 2, top],
                [cx + next / 2, bottom],
                [cx - next / 2, bottom],
              ]
                .map((p) => p.join(','))
                .join(' ');
              const detail = `${valueFormatter(s.value)} · ${share(s.value)}`;
              const nameText = truncateLabel(s.label, labelWidth);

              return (
                <g key={s.key} data-chart-color={color}>
                  <polygon
                    className="bds-chart__slice"
                    points={points}
                    onPointerEnter={() =>
                      setTooltip({
                        x: cx,
                        y: mid,
                        content: (
                          <ChartTooltipContent
                            title={s.label}
                            rows={[{ key: s.key, label: share(s.value), color, value: valueFormatter(s.value) }]}
                          />
                        ),
                      })
                    }
                  />
                  {twoLines ? (
                    <>
                      <text className="bds-chart__tick" x={0} y={mid - 8} dominantBaseline="middle">
                        {nameText}
                      </text>
                      <text className="bds-chart__direct-label" x={0} y={mid + 8} dominantBaseline="middle">
                        {detail}
                      </text>
                    </>
                  ) : (
                    <text className="bds-chart__tick" x={0} y={mid} dominantBaseline="middle">
                      {truncateLabel(`${s.label} · ${detail}`, labelWidth)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        );
      }}
    </ChartFrame>
  );
}

export default FunnelChart;
