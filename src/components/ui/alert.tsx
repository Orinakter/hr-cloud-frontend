import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

const alertVariants = cva(
  "relative flex w-full items-start gap-3 rounded-lg border px-4 py-3 text-sm [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0",
  {
    variants: {
      tone: {
        info: "border-info/25 bg-info-subtle text-info-strong [&>svg]:text-info-strong",
        success:
          "border-success/25 bg-success-subtle text-success-strong [&>svg]:text-success-strong",
        warning:
          "border-warning/30 bg-warning-subtle text-warning-strong [&>svg]:text-warning-strong",
        danger:
          "border-danger/25 bg-danger-subtle text-danger-strong [&>svg]:text-danger-strong",
        neutral: "border-border bg-surface-secondary text-foreground [&>svg]:text-muted-foreground",
      },
    },
    defaultVariants: {
      tone: "info",
    },
  },
);

export interface AlertProps
  extends HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof alertVariants> {}

export function Alert({ className, tone, ...props }: AlertProps) {
  return <div role="alert" className={cn(alertVariants({ tone }), className)} {...props} />;
}

export function AlertTitle({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("font-semibold leading-5", className)} {...props} />;
}

export function AlertDescription({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("text-sm leading-relaxed opacity-90", className)} {...props} />;
}
