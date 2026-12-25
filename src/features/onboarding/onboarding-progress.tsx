"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils/cn";
import { ONBOARDING_STEPS, type OnboardingStep } from "./onboarding-config";

interface OnboardingProgressProps {
  current: OnboardingStep;
  /** Highest step index the user has reached; earlier steps remain reachable. */
  maxReachedIndex: number;
  onNavigate?: (step: OnboardingStep, index: number) => void;
}

export function OnboardingProgress({ current, maxReachedIndex, onNavigate }: OnboardingProgressProps) {
  const t = useTranslations("onboarding.progress");
  const currentIndex = Math.max(0, ONBOARDING_STEPS.indexOf(current));
  const total = ONBOARDING_STEPS.length;
  const percent = Math.round((currentIndex / total) * 100);

  return (
    <div className="mb-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          {t("label")}
        </p>
        <p className="text-xs font-medium text-muted-foreground tabular-nums">
          {t("stepOf", { current: currentIndex + 1, total })}
        </p>
      </div>
      <Progress
        value={percent}
        tone="teal"
        className="mt-2 h-1.5"
        aria-label={t("label")}
      />
      <ol className="mt-4 grid grid-cols-3 gap-2">
        {ONBOARDING_STEPS.map((step, index) => {
          const complete = index < currentIndex;
          const active = index === currentIndex;
          const reachable = index <= maxReachedIndex && index !== currentIndex && Boolean(onNavigate);
          const label = t(step);

          const content = (
            <>
              <span
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition-colors",
                  complete
                    ? "border-brand-teal-strong bg-brand-teal-strong text-white"
                    : active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-surface text-muted-foreground",
                )}
                aria-hidden="true"
              >
                {complete ? <Check className="size-3.5" strokeWidth={3} /> : index + 1}
              </span>
              <span
                className={cn(
                  "truncate text-xs font-medium sm:text-sm",
                  active ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {label}
              </span>
            </>
          );

          return (
            <li key={step} className="min-w-0">
              {reachable ? (
                <button
                  type="button"
                  onClick={() => onNavigate?.(step, index)}
                  aria-current={active ? "step" : undefined}
                  className="flex w-full cursor-pointer items-center gap-2 rounded-lg p-1.5 text-left outline-none transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {content}
                </button>
              ) : (
                <div
                  aria-current={active ? "step" : undefined}
                  className="flex items-center gap-2 p-1.5"
                >
                  {content}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
