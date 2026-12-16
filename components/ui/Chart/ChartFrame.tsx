import { type HTMLAttributes, type ReactNode, useId, useState } from 'react';
import * as RadixPopover from '@radix-ui/react-popover';
import { Button } from '../Button';
import { Sheet } from '../Sheet';
import { Stat, type StatProps } from '../Stat';
import { Skeleton } from '../Skeleton';
import { DataViewShell, type DataViewEmpty } from '../DataView/DataView';
import { useElementWidth } from '../shared/useElementWidth';
import { bdsClass } from '../../utils';
import {
  DEFAULT_CHART_HEIGHT,
  type ChartArrangement,
  type ChartHeadline,
  type ChartTableMode,
} from './chartTypes';
import './Chart.css';

/** Where the tooltip points, in px from the plot's top-left corner, and what it says. */
export interface ChartTooltipState {
  x: number;
  y: number;
  content: ReactNode;
}

/** The measured plot box handed to `ChartFrame`'s render function. */
export interface ChartPlotSize {
  width: number;
  height: number;
}

export interface ChartFrameProps
  extends Omit<HTMLAttributes<HTMLElement>, 'title' | 'children'> {
  /** Chart title — rendered as an `<h2>` at `heading-sm`. */
  title: ReactNode;
  /** One line under the title — the period, the unit, the source. */
  description?: ReactNode;
  /** Headline figure under the header — a `Stat` with an optional delta. Shown only when the chart has data. */
  headline?: ChartHeadline;
  /** KPI strip under the headline — 2 to 4 `Stat`s in one row. Shown only when the chart has data. */
  kpis?: StatProps[];
  /** Aside slot — a stat list or note beside the plot (`arrangement="split"`), else under it. Shown only when the chart has data. */
  aside?: ReactNode;
  /**
   * `'stacked'` (default) puts headline, KPI strip, plot and table top to bottom.
   * `'split'` puts the plot beside the `aside`, stacking again when the block is narrow.
   * `'split'` without an `aside` renders stacked.
   */
  arrangement?: ChartArrangement;
  /** Legend slot — sits between the header and the plot. */
  legend?: ReactNode;
  /** Axis slot — the value axis caption, shown above the plot. */
  yAxisLabel?: ReactNode;
  /** Axis slot — the category / time axis caption, shown under the plot. */
  xAxisLabel?: ReactNode;
  /** Tooltip slot — pointer-only, anchored at `x`/`y` inside the plot. `null` closes it. */
  tooltip?: ChartTooltipState | null;
  /**
   * Data-table alternative (ADR-050 § 3). When set, a "Show data table" button
   * reveals it under the plot. Every chart in the family passes one.
   */
  table?: ReactNode;
  /**
   * Where the `table` opens. `'inline'` (default) reveals it under the plot;
   * `'sheet'` opens it in a `Sheet` titled with the chart's title, so reading
   * the numbers does not push the page down. Ignored without `table`.
   */
  tableMode?: ChartTableMode;
  /**
   * Paints the frame as a panel — the fill, border, radius and padding of
   * `Card layout="metric"` — so a chart sits level with the KPI cards beside it.
   * Default `false`. Leave it off inside a container that already has a surface.
   */
  bordered?: boolean;
  /** Plot height in px. Default `240`. */
  height?: number;
  /** Render the loading skeleton instead of the plot. */
  loading?: boolean;
  /** When set, render an error `Banner` instead of the plot. */
  error?: string | null;
  /** Title for the error banner. Default `"Couldn't load"`. */
  errorTitle?: string;
  /** Render the empty state instead of the plot. */
  empty?: boolean;
  /** Empty-state copy. An object renders `<EmptyState>`; a node renders as-is. */
  emptyState?: DataViewEmpty;
  /** Override the loading skeleton. */
  skeleton?: ReactNode;
  /**
   * Draws the marks. Called with the frame's own measured width (ADR-019) once
   * it is known — nothing is drawn on the server or before the first measure.
   */
  children: (size: ChartPlotSize) => ReactNode;
}

/**
 * ChartFrame — everything in a chart that is not the marks: title, legend,
 * axis captions, tooltip, loading / empty / error states and the data-table
 * alternative. `BarChart`, `LineChart` and `DonutChart` render inside it; use
 * it directly only to build a new chart type.
 *
 * @summary Chart chrome — title, legend, tooltip, states, table
 */
export function ChartFrame({
  title,
  description,
  headline,
  kpis,
  aside,
  arrangement = 'stacked',
  legend,
  yAxisLabel,
  xAxisLabel,
  tooltip = null,
  table,
  tableMode = 'inline',
  bordered = false,
  height = DEFAULT_CHART_HEIGHT,
  loading,
  error,
  errorTitle,
  empty,
  emptyState,
  skeleton,
  children,
  className,
  ...props
}: ChartFrameProps) {
  const [bodyRef, width] = useElementWidth<HTMLDivElement>();
  const [showTable, setShowTable] = useState(false);
  const titleId = useId();
  const tableId = useId();
  const hasContent = !error && !loading && !empty;
  const inSheet = tableMode === 'sheet';
  const isSplit = arrangement === 'split' && aside != null && hasContent;

  const main = (
    <>
      {hasContent && legend}

      <div ref={bodyRef} className="bds-chart__body">
        <DataViewShell
          loading={loading}
          error={error}
          errorTitle={errorTitle}
          empty={empty}
          emptyState={emptyState}
          skeleton={skeleton}
          defaultSkeleton={<Skeleton variant="rectangular" width="100%" height={height} />}
        >
          {yAxisLabel && <p className="bds-chart__axis-label" data-axis="y">{yAxisLabel}</p>}
          <RadixPopover.Root open={tooltip !== null}>
            <div className="bds-chart__plot" style={{ height }}>
              {width !== null && width > 0 && children({ width, height })}
              <RadixPopover.Anchor asChild>
                <span
                  className="bds-chart__tooltip-anchor"
                  style={tooltip ? { left: tooltip.x, top: tooltip.y } : undefined}
                  aria-hidden="true"
                />
              </RadixPopover.Anchor>
            </div>
            <RadixPopover.Portal>
              <RadixPopover.Content
                className="bds-chart__tooltip"
                side="top"
                sideOffset={8}
                role="tooltip"
                onOpenAutoFocus={(e) => e.preventDefault()}
                onCloseAutoFocus={(e) => e.preventDefault()}
              >
                {tooltip?.content}
              </RadixPopover.Content>
            </RadixPopover.Portal>
          </RadixPopover.Root>
          {xAxisLabel && <p className="bds-chart__axis-label" data-axis="x">{xAxisLabel}</p>}
        </DataViewShell>
      </div>
    </>
  );

  return (
    <section className={bdsClass('bds-chart', bordered && 'bds-chart--bordered', isSplit && 'bds-chart--layout-split', className)} aria-labelledby={titleId} {...props}>
      <div className="bds-chart__header">
        <div className="bds-chart__heading">
          <h2 id={titleId} className="bds-chart__title">
            {title}
          </h2>
          {description && <p className="bds-chart__description">{description}</p>}
        </div>
        {table && hasContent && (
          <Button
            variant="ghost"
            size="sm"
            {...(inSheet
              ? { 'aria-haspopup': 'dialog' as const }
              : { 'aria-expanded': showTable, 'aria-controls': tableId })}
            onClick={() => setShowTable((open) => !open)}
          >
            {showTable && !inSheet ? 'Hide data table' : 'Show data table'}
          </Button>
        )}
      </div>

      {hasContent && headline && (
        <div className="bds-chart__headline">
          <Stat size="2xl" value={headline.value} label={headline.label} trend={headline.trend} />
        </div>
      )}

      {hasContent && kpis && kpis.length > 0 && (
        <div className="bds-chart__kpis">
          {kpis.map((kpi, i) => (
            <Stat key={i} size="lg" {...kpi} />
          ))}
        </div>
      )}

      {isSplit ? (
        <div className="bds-chart__split">
          <div className="bds-chart__main">{main}</div>
          <div className="bds-chart__aside">{aside}</div>
        </div>
      ) : (
        <>
          {main}
          {hasContent && aside != null && <div className="bds-chart__aside">{aside}</div>}
        </>
      )}

      {table && hasContent && inSheet && (
        <Sheet isOpen={showTable} onClose={() => setShowTable(false)} title={title}>
          <div className="bds-chart__table">{table}</div>
        </Sheet>
      )}

      {table && hasContent && !inSheet && (
        <div id={tableId} className="bds-chart__table" hidden={!showTable}>
          {table}
        </div>
      )}
    </section>
  );
}

export default ChartFrame;
