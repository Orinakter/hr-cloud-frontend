"use client";

import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { formatNumber, formatRate } from "@/lib/utils/format";
import { ChartFrame } from "./chart-frame";
import { CHART_PALETTE } from "./chart-theme";

export interface FunnelStage {
  key: string;
  label: string;
  value: number;
  color?: string;
}

interface FunnelChartProps {
  title: string;
  description?: string;
  action?: ReactNode;
  stages: readonly FunnelStage[];
  locale: string;
  emptyTitle: string;
  emptyDescription: string;
  emptyIcon?: LucideIcon;
  summary?: string;
  columns?: readonly string[];
  rows?: ReadonlyArray<ReadonlyArray<string | number>>;
  tableCaption?: string;
  formatValue?: (value: number) => string;
  showShare?: boolean;
  className?: string;
}

/** Accessible centered funnel visual with descending stage widths and share labels. */
export function FunnelChart({
  title,
  description,
  action,
  stages,
  locale,
  emptyTitle,
  emptyDescription,
  emptyIcon,
  summary,
  columns,
  rows,
  tableCaption,
  formatValue,
  showShare = true,
  className,
}: FunnelChartProps) {
  const format = formatValue ?? ((value: number) => formatNumber(value, locale));
  const total = stages.reduce((sum, stage) => sum + Math.max(0, stage.value), 0);

  if (stages.length === 0 || total === 0) {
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

  const maxValue = Math.max(...stages.map((stage) => stage.value), 1);

  return (
    <ChartFrame
      title={title}
      description={description}
      action={action}
      summary={summary}
      columns={columns}
      rows={rows}
      tableCaption={tableCaption ?? title}
      className={className}
    >
      <ol className="flex flex-col gap-3">
        {stages.map((stage, index) => {
          const color = stage.color ?? CHART_PALETTE[index % CHART_PALETTE.length];
          const width =
            stage.value > 0
              ? Math.max(8, Math.min(100, (stage.value / maxValue) * 100))
              : 0;
          const share = total > 0 ? (stage.value / total) * 100 : 0;
          return (
            <li key={stage.key} className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-medium text-foreground">
                  {stage.label}
                </span>
                <span className="shrink-0 tabular-nums text-muted-foreground">
                  {format(stage.value)}
                  {showShare ? ` · ${formatRate(share, locale, 0)}` : ""}
                </span>
              </div>
              <div className="flex h-8 w-full items-center justify-center rounded-md bg-surface-secondary/70">
                {width > 0 ? (
                  <div
                    className="h-full rounded-md motion-safe:transition-[width] motion-safe:duration-500"
                    style={{ width: `${width}%`, backgroundColor: color }}
                  />
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </ChartFrame>
  );
}
