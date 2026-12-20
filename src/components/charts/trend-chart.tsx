"use client";

import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState } from "@/components/shared/empty-state";
import { useReducedMotion } from "@/lib/hooks/use-reduced-motion";
import { formatNumber } from "@/lib/utils/format";
import { ChartFrame } from "./chart-frame";
import { ChartTooltip } from "./chart-tooltip";
import { CHART_AXIS_COLOR, CHART_GRID_COLOR, CHART_PALETTE } from "./chart-theme";

export type TrendDatum = Record<string, string | number | null>;

export interface TrendSeries {
  key: string;
  label: string;
  kind: "line" | "bar";
  color?: string;
  axis?: "left" | "right";
  formatValue?: (value: number) => string;
}

interface TrendChartProps {
  title: string;
  description?: string;
  action?: ReactNode;
  data: readonly TrendDatum[];
  xKey: string;
  series: readonly TrendSeries[];
  locale: string;
  emptyTitle: string;
  emptyDescription: string;
  emptyIcon?: LucideIcon;
  summary?: string;
  columns?: readonly string[];
  rows?: ReadonlyArray<ReadonlyArray<string | number>>;
  tableCaption?: string;
  height?: number;
  formatXLabel?: (value: string) => string;
  formatXTooltipLabel?: (value: string) => string;
  defaultFormatValue?: (value: number) => string;
  leftAxisFormatter?: (value: number) => string;
  rightAxisDomain?: [number, number];
  rightAxisFormatter?: (value: number) => string;
  className?: string;
}

/** Responsive bar/line trend chart with legend, accessible summary and hidden data table. */
export function TrendChart({
  title,
  description,
  action,
  data,
  xKey,
  series,
  locale,
  emptyTitle,
  emptyDescription,
  emptyIcon,
  summary,
  columns,
  rows,
  tableCaption,
  height = 280,
  formatXLabel,
  formatXTooltipLabel,
  defaultFormatValue,
  leftAxisFormatter,
  rightAxisDomain,
  rightAxisFormatter,
  className,
}: TrendChartProps) {
  const reducedMotion = useReducedMotion();
  const hasRightAxis = series.some((entry) => entry.axis === "right");
  const resolveValueFormat = (entry: TrendSeries) =>
    entry.formatValue ?? defaultFormatValue ?? ((value: number) => formatNumber(value, locale));

  if (data.length === 0) {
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

  const legend = (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
      {series.map((entry, index) => {
        const color = entry.color ?? CHART_PALETTE[index % CHART_PALETTE.length];
        return (
          <li key={entry.key} className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span
              aria-hidden="true"
              className={
                entry.kind === "line"
                  ? "h-0.5 w-4 rounded-full"
                  : "size-2.5 rounded-sm"
              }
              style={{ backgroundColor: color }}
            />
            <span>{entry.label}</span>
          </li>
        );
      })}
    </ul>
  );

  return (
    <ChartFrame
      title={title}
      description={description}
      action={action}
      legend={legend}
      summary={summary}
      columns={columns}
      rows={rows}
      tableCaption={tableCaption ?? title}
      className={className}
    >
      <div className="w-full min-w-0" style={{ height }}>
        <ResponsiveContainer
          width="100%"
          height={height}
          minWidth={0}
          initialDimension={{ width: 640, height }}
        >
          <ComposedChart data={data} margin={{ top: 8, right: hasRightAxis ? 4 : 0, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_COLOR} vertical={false} />
            <XAxis
              dataKey={xKey}
              tickLine={false}
              axisLine={false}
              minTickGap={24}
              interval="preserveStartEnd"
              tick={{ fill: CHART_AXIS_COLOR, fontSize: 11 }}
              tickFormatter={(value) => {
                const text = String(value ?? "");
                return formatXLabel ? formatXLabel(text) : text;
              }}
            />
            <YAxis
              yAxisId="left"
              tickLine={false}
              axisLine={false}
              width={44}
              tick={{ fill: CHART_AXIS_COLOR, fontSize: 11 }}
              tickFormatter={(value) => {
                const numeric = typeof value === "number" ? value : Number(value);
                if (!Number.isFinite(numeric)) {
                  return "";
                }
                return leftAxisFormatter
                  ? leftAxisFormatter(numeric)
                  : formatNumber(numeric, locale, { maximumFractionDigits: 0 });
              }}
            />
            {hasRightAxis ? (
              <YAxis
                yAxisId="right"
                orientation="right"
                domain={rightAxisDomain}
                tickLine={false}
                axisLine={false}
                width={44}
                tick={{ fill: CHART_AXIS_COLOR, fontSize: 11 }}
                tickFormatter={(value) => {
                  const numeric = typeof value === "number" ? value : Number(value);
                  if (!Number.isFinite(numeric)) {
                    return "";
                  }
                  return rightAxisFormatter
                    ? rightAxisFormatter(numeric)
                    : formatNumber(numeric, locale, { maximumFractionDigits: 0 });
                }}
              />
            ) : null}
            {series.map((entry, index) => {
              const color = entry.color ?? CHART_PALETTE[index % CHART_PALETTE.length];
              const yAxisId = entry.axis === "right" ? "right" : "left";
              if (entry.kind === "bar") {
                return (
                  <Bar
                    key={entry.key}
                    dataKey={entry.key}
                    name={entry.label}
                    yAxisId={yAxisId}
                    fill={color}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={32}
                    isAnimationActive={!reducedMotion}
                    animationDuration={600}
                  />
                );
              }
              return (
                <Line
                  key={entry.key}
                  type="monotone"
                  dataKey={entry.key}
                  name={entry.label}
                  yAxisId={yAxisId}
                  stroke={color}
                  strokeWidth={2.25}
                  dot={{ r: 2.5, fill: color, strokeWidth: 0 }}
                  activeDot={{ r: 4 }}
                  connectNulls
                  isAnimationActive={!reducedMotion}
                  animationDuration={600}
                />
              );
            })}
            <ChartTooltip
              formatLabel={(label) =>
                formatXTooltipLabel ? formatXTooltipLabel(label) : formatXLabel ? formatXLabel(label) : label
              }
              formatValue={(value, name) => {
                const entry = series.find((item) => item.label === name);
                const formatter = entry ? resolveValueFormat(entry) : defaultFormatValue ?? ((v: number) => formatNumber(v, locale));
                if (typeof value === "number") {
                  return formatter(value);
                }
                if (typeof value === "string") {
                  const numeric = Number(value);
                  return value.trim() !== "" && Number.isFinite(numeric) ? formatter(numeric) : value;
                }
                return Array.isArray(value)
                  ? value.map((item) => (typeof item === "number" ? formatter(item) : String(item))).join(", ")
                  : String(value ?? "");
              }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </ChartFrame>
  );
}
