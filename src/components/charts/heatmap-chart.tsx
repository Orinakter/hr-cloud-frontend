"use client";

import { Fragment, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { ChartFrame } from "./chart-frame";
import { CHART_PALETTE } from "./chart-theme";

export interface HeatmapColumn {
  key: string;
  label?: string;
}

export interface HeatmapRow {
  key: string;
  label: string;
}

export interface HeatmapCell {
  row: string;
  column: string;
  value: number;
  label?: string;
}

interface HeatmapChartProps {
  title: string;
  description?: string;
  action?: ReactNode;
  rows: readonly HeatmapRow[];
  columns: readonly HeatmapColumn[];
  cells: readonly HeatmapCell[];
  locale?: string;
  minValue?: number;
  maxValue?: number;
  formatValue: (value: number) => string;
  legendLowLabel: string;
  legendHighLabel: string;
  emptyTitle: string;
  emptyDescription: string;
  emptyIcon?: LucideIcon;
  summary?: string;
  tableColumns?: readonly string[];
  tableRows?: ReadonlyArray<ReadonlyArray<string | number>>;
  tableCaption?: string;
  className?: string;
}

const SCALE_LEVELS = [0.16, 0.34, 0.52, 0.7, 0.88] as const;

/** Accessible grid heatmap with scrollable calendar-style cells and a scale legend. */
export function HeatmapChart({
  title,
  description,
  action,
  rows,
  columns,
  cells,
  minValue,
  maxValue,
  formatValue,
  legendLowLabel,
  legendHighLabel,
  emptyTitle,
  emptyDescription,
  emptyIcon,
  summary,
  tableColumns,
  tableRows,
  tableCaption,
  className,
}: HeatmapChartProps) {
  if (cells.length === 0 || rows.length === 0 || columns.length === 0) {
    return (
      <ChartFrame title={title} description={description} action={action} className={className}>
        <EmptyState
          compact
          icon={emptyIcon}
          title={emptyTitle}
          description={emptyDescription}
        />
      </ChartFrame>
    );
  }

  const values = cells.map((cell) => cell.value);
  const resolvedMin = minValue ?? Math.min(...values);
  const resolvedMax = maxValue ?? Math.max(...values);
  const spread = resolvedMax - resolvedMin;
  const cellMap = new Map(
    cells.map((cell) => [`${cell.row}::${cell.column}`, cell] as const),
  );
  const color = CHART_PALETTE[1];

  const intensityFor = (value: number): number => {
    if (spread <= 0) {
      return 0.6;
    }
    const ratio = (value - resolvedMin) / spread;
    return Math.min(1, Math.max(0, ratio));
  };

  const legend = (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <span>{legendLowLabel}</span>
      <span className="flex items-center gap-0.5" aria-hidden="true">
        {SCALE_LEVELS.map((level) => (
          <span
            key={level}
            className="size-3 rounded-[2px]"
            style={{ backgroundColor: color, opacity: level }}
          />
        ))}
      </span>
      <span>{legendHighLabel}</span>
    </div>
  );

  const gridMinWidth = Math.max(280, columns.length * 16 + 44);

  return (
    <ChartFrame
      title={title}
      description={description}
      action={action}
      legend={legend}
      summary={summary}
      columns={tableColumns}
      rows={tableRows}
      tableCaption={tableCaption ?? title}
      className={className}
    >
      <div className="overflow-x-auto pb-1">
        <div
          className="grid items-center gap-1"
          style={{
            gridTemplateColumns: `auto repeat(${columns.length}, minmax(14px, 1fr))`,
            minWidth: gridMinWidth,
          }}
          aria-hidden="true"
        >
          <span />
          {columns.map((column) => (
            <span
              key={column.key}
              className="h-4 overflow-visible whitespace-nowrap pb-1 text-[10px] leading-none text-muted-foreground"
            >
              {column.label ?? ""}
            </span>
          ))}
          {rows.map((row) => (
            <Fragment key={row.key}>
              <span className="pr-1 text-right text-[10px] leading-none text-muted-foreground">
                {row.label}
              </span>
              {columns.map((column) => {
                const cell = cellMap.get(`${row.key}::${column.key}`);
                if (!cell) {
                  return (
                    <span
                      key={`${row.key}-${column.key}`}
                      className="aspect-square min-h-3 w-full rounded-[2px] border border-border/50 bg-surface-secondary/60"
                    />
                  );
                }
                const intensity = intensityFor(cell.value);
                return (
                  <span
                    key={`${row.key}-${column.key}`}
                    title={cell.label ?? formatValue(cell.value)}
                    className="aspect-square min-h-3 w-full rounded-[2px]"
                    style={{
                      backgroundColor: color,
                      opacity: 0.18 + intensity * 0.82,
                    }}
                  />
                );
              })}
            </Fragment>
          ))}
        </div>
      </div>
    </ChartFrame>
  );
}
