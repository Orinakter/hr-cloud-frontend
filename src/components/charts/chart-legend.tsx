import { cn } from "@/lib/utils/cn";
import { CHART_PALETTE } from "./chart-theme";

export type ChartLegendKind = "line" | "bar" | "area" | "dot" | "square";

export interface ChartLegendItem {
  key: string;
  label: string;
  color?: string;
  kind?: ChartLegendKind;
}

interface ChartLegendProps {
  items: readonly ChartLegendItem[];
  className?: string;
}

/** Reusable chart legend with token-driven swatches and shape cues per series. */
export function ChartLegend({ items, className }: ChartLegendProps) {
  return (
    <ul
      className={cn("flex flex-wrap items-center gap-x-4 gap-y-1.5", className)}
    >
      {items.map((item, index) => {
        const color = item.color ?? CHART_PALETTE[index % CHART_PALETTE.length];
        const kind = item.kind ?? "bar";
        const swatchClass =
          kind === "line"
            ? "h-0.5 w-4 rounded-full"
            : kind === "dot"
              ? "size-2.5 rounded-full"
              : kind === "area"
                ? "h-2.5 w-4 rounded-sm opacity-70 ring-1 ring-current"
                : "size-2.5 rounded-sm";
        return (
          <li
            key={item.key}
            className="flex items-center gap-1.5 text-xs text-muted-foreground"
          >
            <span
              aria-hidden="true"
              className={swatchClass}
              style={{ backgroundColor: color, color }}
            />
            <span>{item.label}</span>
          </li>
        );
      })}
    </ul>
  );
}
