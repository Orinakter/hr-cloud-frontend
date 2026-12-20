/** Chart palette tokens in fixed order. Colors resolve from light/dark design tokens. */
export const CHART_COLORS = {
  primary: "var(--chart-1)",
  teal: "var(--chart-2)",
  indigo: "var(--chart-3)",
  violet: "var(--chart-4)",
  amber: "var(--chart-5)",
  pink: "var(--chart-6)",
  sky: "var(--chart-7)",
} as const;

export const CHART_PALETTE = [
  CHART_COLORS.primary,
  CHART_COLORS.teal,
  CHART_COLORS.indigo,
  CHART_COLORS.violet,
  CHART_COLORS.amber,
  CHART_COLORS.pink,
  CHART_COLORS.sky,
] as const;

export const CHART_GRID_COLOR = "var(--chart-grid)";
export const CHART_AXIS_COLOR = "var(--chart-axis)";
export const CHART_TOOLTIP_BACKGROUND = "var(--chart-tooltip-bg)";
export const CHART_TOOLTIP_BORDER = "var(--chart-tooltip-border)";
