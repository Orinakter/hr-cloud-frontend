"use client";

import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Area,
  AreaChart as RechartsAreaChart,
  CartesianGrid,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState } from "@/components/shared/empty-state";
import { useReducedMotion } from "@/lib/hooks/use-reduced-motion";
import { formatNumber } from "@/lib/utils/format";
import { ChartFrame } from "./chart-frame";
import { ChartLegend } from "./chart-legend";
import { ChartTooltip } from "./chart-tooltip";
import { CHART_AXIS_COLOR, CHART_GRID_COLOR, CHART_PALETTE } from "./chart-theme";
import { formatChartAxisValue, formatChartTooltipValue } from "./chart-utils";

export type AreaTrendDatum = Record<string, string | number | null>;

export interface AreaTrendSeries {
  key: string;
  label: string;
  color?: string;
  formatValue?: (value: number) => string;
}

interface AreaTrendChartProps {
  title: string;
  description?: string;
  action?: ReactNode;
  data: readonly AreaTrendDatum[];
  xKey: string;
  series: readonly AreaTrendSeries[];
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
  className?: string;
}

/** Responsive multi-series area chart with legend, summary and hidden data table. */
export function AreaTrendChart({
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
  className,
}: AreaTrendChartProps) {
  const reducedMotion = useReducedMotion();
  const resolveValueFormat = (entry: AreaTrendSeries) =>
    entry.formatValue ??
    defaultFormatValue ??
    ((value: number) => formatNumber(value, locale));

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

  const legendItems = series.map((entry, index) => ({
    key: entry.key,
    label: entry.label,
    color: entry.color ?? CHART_PALETTE[index % CHART_PALETTE.length],
    kind: "area" as const,
  }));

  return (
    <ChartFrame
      title={title}
      description={description}
      action={action}
      legend={<ChartLegend items={legendItems} />}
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
          <RechartsAreaChart
            data={data}
            margin={{ top: 8, right: 4, left: -12, bottom: 0 }}
          >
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
              tickLine={false}
              axisLine={false}
              width={44}
              tick={{ fill: CHART_AXIS_COLOR, fontSize: 11 }}
              tickFormatter={(value) =>
                formatChartAxisValue(value, (numeric) =>
                  leftAxisFormatter
                    ? leftAxisFormatter(numeric)
                    : formatNumber(numeric, locale, { maximumFractionDigits: 0 }),
                )
              }
            />
            {series.map((entry, index) => {
              const color = entry.color ?? CHART_PALETTE[index % CHART_PALETTE.length];
              return (
                <Area
                  key={entry.key}
                  type="monotone"
                  dataKey={entry.key}
                  name={entry.label}
                  stroke={color}
                  strokeWidth={2.25}
                  fill={color}
                  fillOpacity={0.16}
                  dot={false}
                  activeDot={{ r: 4 }}
                  connectNulls
                  isAnimationActive={!reducedMotion}
                  animationDuration={600}
                />
              );
            })}
            <ChartTooltip
              formatLabel={(label) =>
                formatXTooltipLabel
                  ? formatXTooltipLabel(label)
                  : formatXLabel
                    ? formatXLabel(label)
                    : label
              }
              formatValue={(value, name) => {
                const entry = series.find((item) => item.label === name);
                const formatter = entry
                  ? resolveValueFormat(entry)
                  : (defaultFormatValue ?? ((v: number) => formatNumber(v, locale)));
                return formatChartTooltipValue(value, formatter);
              }}
            />
          </RechartsAreaChart>
        </ResponsiveContainer>
      </div>
    </ChartFrame>
  );
}
