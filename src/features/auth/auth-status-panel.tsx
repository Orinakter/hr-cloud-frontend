import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

type StatusTone = "success" | "danger" | "warning" | "info";

const TONE_STYLES: Record<StatusTone, string> = {
  success: "bg-success-subtle text-success-strong",
  danger: "bg-danger-subtle text-danger-strong",
  warning: "bg-warning-subtle text-warning-strong",
  info: "bg-info-subtle text-info-strong",
};

interface AuthStatusPanelProps {
  tone: StatusTone;
  icon: ReactNode;
  title: string;
  description: string;
  children?: ReactNode;
  className?: string;
}

/** Full-card status state for auth flows (success, invalid link, loading, etc.). */
export function AuthStatusPanel({
  tone,
  icon,
  title,
  description,
  children,
  className,
}: AuthStatusPanelProps) {
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn(
        "rounded-xl border border-border bg-card p-6 text-center shadow-card sm:p-8",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "mx-auto flex size-12 items-center justify-center rounded-full",
          TONE_STYLES[tone],
        )}
      >
        {icon}
      </span>
      <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-foreground">
        {title}
      </h1>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
        {description}
      </p>
      {children ? (
        <div className="mt-6 flex flex-col items-stretch gap-2 sm:items-center">{children}</div>
      ) : null}
    </div>
  );
}
