"use client";

import type { LucideIcon } from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import { EmptyState } from "@/components/shared/empty-state";
import { useReducedMotion } from "@/lib/hooks/use-reduced-motion";
import { formatNumber, formatRate } from "@/lib/utils/format";
import { ChartFrame } from "./chart-frame";
import { ChartTooltip } from "./chart-tooltip";
import { CHART_PALETTE } from "./chart-theme";

export interface DonutDatum {
  key: string;
  label: string;
  value: number;
  color?: string;
}

interface CategoryDonutChartProps {
  title: string;
  description?: string;
  items: readonly DonutDatum[];
  totalValue: string;
  totalLabel: string;
  summary: string;
  emptyTitle: string;
  emptyDescription: string;
  emptyIcon?: LucideIcon;
  labelHeader: string;
  valueHeader: string;
  locale: string;
  formatValue?: (value: number) => string;
  className?: string;
}

/** Category breakdown donut with legend, accessible summary and hidden data table. */
export function CategoryDonutChart({
  title,
  description,
  items,
  totalValue,
  totalLabel,
  summary,
  emptyTitle,
  emptyDescription,
  emptyIcon,
  labelHeader,
  valueHeader,
  locale,
  formatValue,
  className,
}: CategoryDonutChartProps) {
  const reducedMotion = useReducedMotion();
  const format = formatValue ?? ((value: number) => formatNumber(value, locale));
  const visible = items.filter((item) => item.value > 0);
  const total = visible.reduce((sum, item) => sum + item.value, 0);

  if (visible.length === 0) {
    return (
      <ChartFrame title={title} description={description} className={className}>
        <EmptyState
          compact
          icon={emptyIcon}
          title={emptyTitle}
          description={emptyDescription}
        />
      </ChartFrame>
    );
  }

  const chartData = visible.map((item, index) => ({
    name: item.label,
    value: item.value,
    fill: item.color ?? CHART_PALETTE[index % CHART_PALETTE.length],
  }));
  const rows = visible.map((item) => [item.label, format(item.value)] as const);

  const legend = (
    <ul className="grid gap-2 sm:grid-cols-2">
      {chartData.map((entry) => {
        const percent = total > 0 ? (entry.value / total) * 100 : 0;
        return (
          <li key={entry.name} className="flex min-w-0 items-center justify-between gap-2 text-xs">
            <span className="flex min-w-0 items-center gap-2">
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: entry.fill }}
              />
              <span className="truncate text-muted-foreground">{entry.name}</span>
            </span>
            <span className="shrink-0 font-semibold tabular-nums text-foreground">
              {format(entry.value)}
              <span className="ml-1 font-normal text-muted-foreground">
                ({formatRate(percent, locale)})
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );

  return (
    <ChartFrame
      title={title}
      description={description}
      legend={legend}
      summary={summary}
      columns={[labelHeader, valueHeader]}
      rows={rows}
      tableCaption={title}
      className={className}
    >
      <div className="relative mx-auto h-[220px] w-full max-w-[320px]">
        <ResponsiveContainer
          width="100%"
          height={220}
          minWidth={0}
          initialDimension={{ width: 320, height: 220 }}
        >
          <PieChart>
            <Pie
              data={chartData}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius="62%"
              outerRadius="88%"
              paddingAngle={2}
              stroke="var(--card)"
              strokeWidth={2}
              isAnimationActive={!reducedMotion}
              animationDuration={600}
            >
              {chartData.map((entry) => (
                <Cell key={entry.name} fill={entry.fill} />
              ))}
            </Pie>
            <ChartTooltip
              cursor={false}
              formatValue={(value, name) => {
                if (typeof value !== "number") {
                  return String(value ?? "");
                }
                const percent = total > 0 ? (value / total) * 100 : 0;
                return `${format(value)} (${formatRate(percent, locale)}) · ${name}`;
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"
        >
          <span className="font-display text-xl font-bold leading-none tracking-tight text-foreground tabular-nums">
            {totalValue}
          </span>
          <span className="mt-1 text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
            {totalLabel}
          </span>
        </div>
      </div>
    </ChartFrame>
  );
}
