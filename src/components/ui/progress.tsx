"use client";

import type { ComponentProps } from "react";
import { Progress as ProgressPrimitive } from "radix-ui";
import { cn } from "@/lib/utils/cn";

type ProgressTone = "default" | "success" | "warning" | "danger" | "teal";

const toneClasses: Record<ProgressTone, string> = {
  default: "bg-primary",
  success: "bg-success-strong",
  warning: "bg-warning-strong",
  danger: "bg-danger-strong",
  teal: "bg-brand-teal-ink",
};

interface ProgressProps extends ComponentProps<typeof ProgressPrimitive.Root> {
  tone?: ProgressTone;
  indicatorClassName?: string;
}

export function Progress({
  className,
  value = 0,
  max = 100,
  tone = "default",
  indicatorClassName,
  ...props
}: ProgressProps) {
  const safeMax = max > 0 ? max : 100;
  const clamped = Math.min(Math.max(value ?? 0, 0), safeMax);
  const percent = (clamped / safeMax) * 100;

  return (
    <ProgressPrimitive.Root
      value={clamped}
      max={safeMax}
      className={cn("relative h-2 w-full overflow-hidden rounded-full bg-surface-secondary", className)}
      {...props}
    >
      <ProgressPrimitive.Indicator
        className={cn(
          "h-full w-full flex-1 rounded-full transition-transform duration-300 ease-out",
          toneClasses[tone],
          indicatorClassName,
        )}
        style={{ transform: `translateX(-${100 - percent}%)` }}
      />
    </ProgressPrimitive.Root>
  );
}
