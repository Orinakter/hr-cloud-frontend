import type { TooltipValueType } from "recharts";

/** Converts Recharts tooltip values into formatted text without losing raw labels. */
export function formatChartTooltipValue(
  value: TooltipValueType,
  formatter: (value: number) => string,
): string {
  if (typeof value === "number") {
    return formatter(value);
  }
  if (typeof value === "string") {
    const numeric = Number(value);
    return value.trim() !== "" && Number.isFinite(numeric)
      ? formatter(numeric)
      : value;
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => (typeof item === "number" ? formatter(item) : String(item)))
      .join(", ");
  }
  return String(value ?? "");
}

/** Safely formats a numeric or numeric-string axis tick value. */
export function formatChartAxisValue(
  value: number | string,
  formatter: (value: number) => string,
): string {
  const numeric = typeof value === "number" ? value : Number(value);
  return Number.isFinite(numeric) ? formatter(numeric) : "";
}
