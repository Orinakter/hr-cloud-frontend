import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Skeleton } from "@/components/ui/skeleton";

type StatTone = "primary" | "teal" | "navy" | "success" | "warning" | "danger" | "info" | "violet";

const toneClasses: Record<StatTone, string> = {
  primary: "bg-primary-soft text-primary",
  teal: "bg-brand-teal/12 text-brand-teal-ink",
  navy: "bg-brand-navy/8 text-brand-navy dark:bg-white/8 dark:text-foreground",
  success: "bg-success-subtle text-success-strong",
  warning: "bg-warning-subtle text-warning-strong",
  danger: "bg-danger-subtle text-danger-strong",
  info: "bg-info-subtle text-info-strong",
  violet: "bg-chart-4/12 text-chart-4",
};

interface StatCardProps {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: LucideIcon;
  tone?: StatTone;
  isLoading?: boolean;
  badge?: ReactNode;
  className?: string;
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "primary",
  isLoading = false,
  badge,
  className,
}: StatCardProps) {
  return (
    <div
      className={cn(
        "rounded-xl border border-border bg-card p-5 text-card-foreground shadow-card",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        {Icon ? (
          <span
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-lg",
              toneClasses[tone],
            )}
          >
            <Icon className="size-4.5" aria-hidden="true" />
          </span>
        ) : null}
      </div>
      <div className="mt-2.5">
        {isLoading ? (
          <Skeleton className="h-8 w-28" />
        ) : (
          <p className="font-display text-2xl font-bold leading-none tracking-tight text-foreground tabular-nums">
            {value}
          </p>
        )}
      </div>
      {badge ? <div className="mt-3">{badge}</div> : null}
      {hint ? (
        isLoading ? (
          <Skeleton className="mt-3 h-3 w-32" />
        ) : (
          <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">{hint}</p>
        )
      ) : null}
    </div>
  );
}
