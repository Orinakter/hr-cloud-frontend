"use client";

import type { CSSProperties, ReactNode } from "react";
import { Tooltip, type TooltipValueType } from "recharts";
import {
  CHART_TOOLTIP_BACKGROUND,
  CHART_TOOLTIP_BORDER,
  CHART_GRID_COLOR,
} from "./chart-theme";

export const CHART_TOOLTIP_CONTENT_STYLE: CSSProperties = {
  backgroundColor: CHART_TOOLTIP_BACKGROUND,
  border: `1px solid ${CHART_TOOLTIP_BORDER}`,
  borderRadius: 10,
  boxShadow: "0 12px 30px rgb(15 23 42 / 0.12)",
  color: "var(--foreground)",
  fontSize: 12,
  padding: "8px 12px",
};

export const CHART_TOOLTIP_LABEL_STYLE: CSSProperties = {
  color: "var(--foreground)",
  fontWeight: 600,
  marginBottom: 4,
};

export const CHART_TOOLTIP_ITEM_STYLE: CSSProperties = {
  fontSize: 12,
};

interface ChartTooltipProps {
  /** Tooltip value formatter. Receives the raw Recharts value. */
  formatValue: (value: TooltipValueType, name: string) => ReactNode;
  formatLabel?: (label: string) => ReactNode;
  /** Set to `false` to hide the cursor highlight (for pie charts). */
  cursor?: boolean | { fill?: string; stroke?: string; strokeDasharray?: string; opacity?: number };
}

/** Styled Recharts tooltip using the chart design tokens. */
export function ChartTooltip({ formatValue, formatLabel, cursor }: ChartTooltipProps) {
  const resolvedCursor =
    cursor === undefined
      ? { fill: CHART_GRID_COLOR, opacity: 0.35 }
      : cursor;

  return (
    <Tooltip
      cursor={resolvedCursor}
      contentStyle={CHART_TOOLTIP_CONTENT_STYLE}
      labelStyle={CHART_TOOLTIP_LABEL_STYLE}
      itemStyle={CHART_TOOLTIP_ITEM_STYLE}
      wrapperStyle={{ outline: "none", zIndex: 2 }}
      isAnimationActive={false}
      formatter={(value, name) => [formatValue(value as TooltipValueType, String(name)), String(name)]}
      labelFormatter={
        formatLabel
          ? (label) => formatLabel(typeof label === "string" ? label : String(label ?? ""))
          : undefined
      }
    />
  );
}
