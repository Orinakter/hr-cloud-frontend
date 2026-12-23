"use client";

import { useQueries } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getApplicants } from "@/lib/api/recruitment";
import { queryKeys } from "@/lib/queries/keys";
import { formatNumber } from "@/lib/utils/format";
import type { HiringStage } from "@/types/api";
import {
  HIRING_STAGE_BADGE,
  HIRING_STAGE_KEYS,
  HIRING_STAGE_VALUES,
  type ApplicantStageFilter,
} from "../recruitment-config";
import { buildApplicantStageCountQuery } from "./applicant-utils";

const STAGE_TONE_CLASSES: Record<HiringStage, string> = {
  APPLIED: "border-t-info",
  SCREENING: "border-t-primary",
  INTERVIEW: "border-t-brand-teal",
  OFFER: "border-t-warning",
  HIRED: "border-t-success",
  REJECTED: "border-t-danger",
};

interface ApplicantPipelineProps {
  jobOpeningId: string;
  source: string;
  search: string;
  activeStage: ApplicantStageFilter;
  onStageSelect: (stage: ApplicantStageFilter) => void;
  enabled: boolean;
}

/** Interactive stage pipeline showing live applicant counts for the current filters. */
export function ApplicantPipeline({
  jobOpeningId,
  source,
  search,
  activeStage,
  onStageSelect,
  enabled,
}: ApplicantPipelineProps) {
  const t = useTranslations("recruitment");
  const locale = useLocale();

  const countQueries = useQueries({
    queries: HIRING_STAGE_VALUES.map((stage) => {
      const query = buildApplicantStageCountQuery({
        jobOpeningId,
        source,
        search,
        stage,
      });
      return {
        queryKey: queryKeys.recruitment.applicants(query),
        queryFn: () => getApplicants(query),
        enabled,
        retry: false,
        staleTime: 30_000,
      };
    }),
  });

  const hasError = countQueries.some((query) => query.isError);
  const isLoading = countQueries.some((query) => query.isLoading);

  async function retryCounts() {
    await Promise.all(
      countQueries.filter((query) => query.isError).map((query) => query.refetch()),
    );
  }

  return (
    <Card>
      <CardContent className="space-y-4 p-4 sm:p-5">
        <div className="min-w-0">
          <h2 className="font-display text-base font-semibold tracking-tight text-foreground">
            {t("applicants.pipeline.title")}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {t("applicants.pipeline.description")}
          </p>
        </div>

        {hasError ? (
          <div
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-warning/30 bg-warning-subtle px-3 py-2 text-sm text-warning-strong"
            role="status"
          >
            <span>{t("applicants.pipeline.errorTitle")}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void retryCounts()}
            >
              <RefreshCw aria-hidden="true" />
              {t("applicants.pipeline.retry")}
            </Button>
          </div>
        ) : null}

        <ul
          className="grid gap-2 sm:grid-cols-2 xl:grid-cols-6"
          aria-label={t("applicants.pipeline.title")}
        >
          {HIRING_STAGE_VALUES.map((stage, index) => {
            const query = countQueries[index];
            const count = query?.data?.meta.total;
            const stageLabel = t(HIRING_STAGE_KEYS[stage]);
            const isActive = activeStage === stage;
            const countLabel =
              typeof count === "number" ? formatNumber(count, locale) : "—";
            const accessibleLabel = isActive
              ? t("applicants.pipeline.clearStage", { stage: stageLabel })
              : t("applicants.pipeline.filterStage", {
                  stage: stageLabel,
                  count: countLabel,
                });

            return (
              <li key={stage} className="min-w-0">
                <button
                  type="button"
                  onClick={() => onStageSelect(isActive ? "all" : stage)}
                  aria-label={accessibleLabel}
                  aria-pressed={isActive}
                  className={[
                    "group flex h-full w-full flex-col gap-2 rounded-lg border border-border border-t-4 bg-surface-secondary/35 p-3 text-left transition-colors",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    "hover:border-border-strong hover:bg-surface-secondary/70",
                    STAGE_TONE_CLASSES[stage],
                    isActive ? "border-primary bg-primary-soft/60" : "",
                  ].join(" ")}
                >
                  <span className="flex items-center gap-2">
                    <span className="truncate text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {stageLabel}
                    </span>
                    <span
                      aria-hidden="true"
                      className={[
                        "ml-auto h-2 w-2 shrink-0 rounded-full",
                        HIRING_STAGE_BADGE[stage] === "danger"
                          ? "bg-danger"
                          : HIRING_STAGE_BADGE[stage] === "success"
                            ? "bg-success"
                            : HIRING_STAGE_BADGE[stage] === "warning"
                              ? "bg-warning"
                              : HIRING_STAGE_BADGE[stage] === "teal"
                                ? "bg-brand-teal"
                                : "bg-primary",
                      ].join(" ")}
                    />
                  </span>
                  {query?.isLoading ? (
                    <Skeleton className="h-7 w-12" />
                  ) : (
                    <span className="font-display text-2xl font-bold leading-none tracking-tight text-foreground tabular-nums">
                      {countLabel}
                    </span>
                  )}
                  <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    {t("applicants.pipeline.countLabel", { count: countLabel })}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {isLoading ? (
          <span className="sr-only" role="status" aria-live="polite">
            {t("applicants.pipeline.loading")}
          </span>
        ) : null}
      </CardContent>
    </Card>
  );
}
