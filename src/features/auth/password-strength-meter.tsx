"use client";

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils/cn";
import { getPasswordStrength, type PasswordStrengthLevel } from "./password-strength";

const SEGMENT_STYLES: Record<PasswordStrengthLevel, string> = {
  weak: "bg-danger-strong",
  fair: "bg-warning-strong",
  good: "bg-info-strong",
  strong: "bg-success-strong",
};

const TEXT_STYLES: Record<PasswordStrengthLevel, string> = {
  weak: "text-danger-strong",
  fair: "text-warning-strong",
  good: "text-info-strong",
  strong: "text-success-strong",
};

interface PasswordStrengthMeterProps {
  password: string;
  className?: string;
}

/** Visual four-segment strength meter with an accessible progress value. */
export function PasswordStrengthMeter({ password, className }: PasswordStrengthMeterProps) {
  const t = useTranslations("auth.passwordStrength");
  const { score, level } = getPasswordStrength(password);

  if (!level) {
    return null;
  }

  return (
    <div className={cn("space-y-1.5", className)}>
      <div
        role="progressbar"
        aria-label={t("label")}
        aria-valuemin={0}
        aria-valuemax={4}
        aria-valuenow={score}
        className="flex gap-1"
      >
        {[1, 2, 3, 4].map((segment) => (
          <span
            key={segment}
            aria-hidden="true"
            className={cn(
              "h-1.5 flex-1 rounded-full transition-colors duration-200",
              segment <= score ? SEGMENT_STYLES[level] : "bg-surface-secondary",
            )}
          />
        ))}
      </div>
      <p className="flex items-center justify-between gap-2 text-xs">
        <span className="text-muted-foreground">{t("label")}</span>
        <span className={cn("font-semibold", TEXT_STYLES[level])}>{t(level)}</span>
      </p>
    </div>
  );
}
