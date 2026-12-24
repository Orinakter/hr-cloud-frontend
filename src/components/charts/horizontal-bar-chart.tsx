"use client";

import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Bar,
  BarChart as RechartsBarChart,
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

export type HorizontalBarDatum = Record<string, string | number | null>;

export interface HorizontalBarSeries {
  key: string;
  label: string;
  color?: string;
  formatValue?: (value: number) => string;
}

interface HorizontalBarChartProps {
  title: string;
  description?: string;
  action?: ReactNode;
  data: readonly HorizontalBarDatum[];
  categoryKey: string;
  series: readonly HorizontalBarSeries[];
  locale: string;
  emptyTitle: string;
  emptyDescription: string;
  emptyIcon?: LucideIcon;
  summary?: string;
  columns?: readonly string[];
  rows?: ReadonlyArray<ReadonlyArray<string | number>>;
  tableCaption?: string;
  height?: number;
  formatCategoryLabel?: (value: string) => string;
  formatCategoryTooltipLabel?: (value: string) => string;
  defaultFormatValue?: (value: number) => string;
  valueAxisFormatter?: (value: number) => string;
  categoryAxisWidth?: number;
  className?: string;
}

function truncateCategoryLabel(value: string, maxLength = 18): string {
  if (value.length <= maxLength) {
    return value;
  }
  return `${value.slice(0, maxLength - 1)}…`;
}

/** Responsive horizontal bar chart with grouped series, legend and hidden data table. */
export function HorizontalBarChart({
  title,
  description,
  action,
  data,
  categoryKey,
  series,
  locale,
  emptyTitle,
  emptyDescription,
  emptyIcon,
  summary,
  columns,
  rows,
  tableCaption,
  height,
  formatCategoryLabel,
  formatCategoryTooltipLabel,
  defaultFormatValue,
  valueAxisFormatter,
  categoryAxisWidth = 116,
  className,
}: HorizontalBarChartProps) {
  const reducedMotion = useReducedMotion();
  const resolveValueFormat = (entry: HorizontalBarSeries) =>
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
    kind: "bar" as const,
  }));
  const resolvedHeight =
    height ?? Math.max(240, data.length * (series.length > 1 ? 46 : 38) + 28);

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
      <div className="w-full min-w-0" style={{ height: resolvedHeight }}>
        <ResponsiveContainer
          width="100%"
          height={resolvedHeight}
          minWidth={0}
          initialDimension={{ width: 520, height: resolvedHeight }}
        >
          <RechartsBarChart
            data={data}
            layout="vertical"
            margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID_COLOR} horizontal={false} />
            <XAxis
              type="number"
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              tick={{ fill: CHART_AXIS_COLOR, fontSize: 11 }}
              tickFormatter={(value) =>
                formatChartAxisValue(value, (numeric) =>
                  valueAxisFormatter
                    ? valueAxisFormatter(numeric)
                    : formatNumber(numeric, locale, { maximumFractionDigits: 0 }),
                )
              }
            />
            <YAxis
              type="category"
              dataKey={categoryKey}
              width={categoryAxisWidth}
              tickLine={false}
              axisLine={false}
              tick={{ fill: CHART_AXIS_COLOR, fontSize: 11 }}
              tickFormatter={(value) => {
                const text = String(value ?? "");
                const formatted = formatCategoryLabel ? formatCategoryLabel(text) : text;
                return truncateCategoryLabel(formatted);
              }}
            />
            {series.map((entry, index) => {
              const color = entry.color ?? CHART_PALETTE[index % CHART_PALETTE.length];
              return (
                <Bar
                  key={entry.key}
                  dataKey={entry.key}
                  name={entry.label}
                  fill={color}
                  radius={[0, 4, 4, 0]}
                  maxBarSize={series.length > 1 ? 18 : 24}
                  isAnimationActive={!reducedMotion}
                  animationDuration={600}
                />
              );
            })}
            <ChartTooltip
              cursor={{ fill: "transparent" }}
              formatLabel={(label) =>
                formatCategoryTooltipLabel
                  ? formatCategoryTooltipLabel(label)
                  : formatCategoryLabel
                    ? formatCategoryLabel(label)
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
          </RechartsBarChart>
        </ResponsiveContainer>
      </div>
    </ChartFrame>
  );
}
