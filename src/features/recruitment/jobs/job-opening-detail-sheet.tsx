"use client";

import { useQuery } from "@tanstack/react-query";
import { Briefcase, Pencil, ShieldAlert } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { isApiError, isFeatureUnavailableError, isForbiddenError } from "@/lib/api/errors";
import { getJobFunnel, getJobOpening } from "@/lib/api/recruitment";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { formatDate, formatDateOnly, formatNumber } from "@/lib/utils/format";
import type { JobOpening } from "@/types/api";
import {
  EMPLOYMENT_TYPE_KEYS,
  JOB_STATUS_BADGE,
  JOB_STATUS_KEYS,
} from "../recruitment-config";
import { resolveRecruitmentError } from "../recruitment-errors";
import { formatJobOpeningSalary } from "./job-opening-utils";
import { RecruitmentFunnelChart } from "./recruitment-funnel-chart";

interface JobDetailContentProps {
  jobId: string;
  canManage: boolean;
  onEdit?: (job: JobOpening) => void;
}

function JobDetailContent({ jobId, canManage, onEdit }: JobDetailContentProps) {
  const t = useTranslations("recruitment");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const { can } = useAuth();
  const { overview, hasFeature, isLoading: subscriptionLoading } = useSubscription();

  const canRead = can(PERMISSIONS.RECRUITMENT_READ);
  const featureAllowed = !overview || hasFeature("recruitment");
  const enabled = Boolean(jobId) && canRead && !subscriptionLoading && featureAllowed;

  const jobQuery = useQuery({
    queryKey: queryKeys.recruitment.job(jobId),
    queryFn: () => getJobOpening(jobId),
    enabled,
    retry: false,
    staleTime: 15_000,
  });

  const funnelQuery = useQuery({
    queryKey: queryKeys.recruitment.funnel(jobId),
    queryFn: () => getJobFunnel(jobId),
    enabled,
    retry: false,
    staleTime: 15_000,
  });

  if (jobQuery.isLoading) {
    return (
      <>
        <SheetHeader>
          <SheetTitle>{t("detail.title")}</SheetTitle>
          <SheetDescription>{t("detail.description")}</SheetDescription>
        </SheetHeader>
        <SheetBody className="space-y-4 overflow-y-auto" role="status" aria-live="polite">
          <span className="sr-only">{t("detail.loading")}</span>
          <Skeleton className="h-7 w-28 rounded-full" />
          <div className="grid gap-3 sm:grid-cols-2">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-20 w-full rounded-lg" />
            ))}
          </div>
          <Skeleton className="h-40 w-full rounded-xl" />
          <Skeleton className="h-52 w-full rounded-xl" />
        </SheetBody>
      </>
    );
  }

  if (jobQuery.isError || !jobQuery.data) {
    const error = jobQuery.error;
    const notFound =
      isApiError(error) &&
      (error.code === "JOB_OPENING_NOT_FOUND" || error.status === 404);
    const featureUnavailable = isFeatureUnavailableError(error);
    const forbidden = isForbiddenError(error);

    return (
      <>
        <SheetHeader>
          <SheetTitle>{t("detail.title")}</SheetTitle>
          <SheetDescription>{t("detail.description")}</SheetDescription>
        </SheetHeader>
        <SheetBody className="overflow-y-auto">
          {notFound ? (
            <EmptyState
              icon={Briefcase}
              title={t("detail.notFoundTitle")}
              description={t("detail.notFoundDescription")}
            />
          ) : featureUnavailable ? (
            <EmptyState
              icon={ShieldAlert}
              title={t("access.featureTitle")}
              description={t("access.featureDescription")}
              action={
                <Button asChild variant="outline">
                  <Link href="/settings/subscription">{t("access.featureAction")}</Link>
                </Button>
              }
            />
          ) : forbidden ? (
            <EmptyState
              icon={ShieldAlert}
              title={t("access.title")}
              description={t("access.description")}
            />
          ) : (
            <ErrorState
              title={t("detail.errorTitle")}
              description={error ? resolveRecruitmentError(error, t) : t("errors.generic")}
              onRetry={() => void jobQuery.refetch()}
              retryLabel={tCommon("retry")}
            />
          )}
        </SheetBody>
      </>
    );
  }

  const job = jobQuery.data;
  const funnel = funnelQuery.data;
  const stats = [
    { label: t("detail.stats.vacancies"), value: formatNumber(job.vacancies, locale) },
    { label: t("detail.stats.applicants"), value: formatNumber(job.applicantCount, locale) },
    {
      label: t("detail.stats.hired"),
      value: funnel ? formatNumber(funnel.hiredCount, locale) : formatNumber(null, locale),
    },
    {
      label: t("detail.stats.openVacancies"),
      value: funnel
        ? formatNumber(funnel.openVacancies, locale)
        : formatNumber(null, locale),
    },
  ];

  return (
    <>
      <SheetHeader>
        <SheetTitle>{job.title}</SheetTitle>
        <SheetDescription>{t("detail.description")}</SheetDescription>
      </SheetHeader>
      <SheetBody className="space-y-6 overflow-y-auto">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={JOB_STATUS_BADGE[job.status]} size="lg">
              {t(JOB_STATUS_KEYS[job.status])}
            </Badge>
            <Badge variant="muted" size="lg">
              {t(EMPLOYMENT_TYPE_KEYS[job.employmentType])}
            </Badge>
          </div>
          {canManage && onEdit ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onEdit(job)}
              aria-label={t("jobs.rowActions.edit", { title: job.title })}
            >
              <Pencil aria-hidden="true" />
              {tCommon("edit")}
            </Button>
          ) : null}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="rounded-lg border border-border bg-surface-secondary/40 p-3"
            >
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {stat.label}
              </p>
              <p className="mt-1 font-display text-xl font-bold leading-none tracking-tight text-foreground tabular-nums">
                {stat.value}
              </p>
            </div>
          ))}
        </div>

        <section aria-labelledby="job-opening-details-title" className="space-y-4">
          <h2
            id="job-opening-details-title"
            className="font-display text-base font-semibold tracking-tight text-foreground"
          >
            {t("detail.detailsTitle")}
          </h2>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("detail.fields.department")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {job.department?.name ?? t("placeholders.notSet")}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("detail.fields.designation")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {job.designation?.title ?? t("placeholders.notSet")}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("detail.fields.location")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {job.location ?? t("placeholders.notSpecified")}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("detail.fields.employmentType")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {t(EMPLOYMENT_TYPE_KEYS[job.employmentType])}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("detail.fields.status")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {t(JOB_STATUS_KEYS[job.status])}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("detail.fields.salaryRange")}
              </dt>
              <dd className="mt-1 text-sm font-medium tabular-nums text-foreground">
                {formatJobOpeningSalary(job, locale, t)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("detail.fields.closingDate")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {job.closingDate
                  ? formatDateOnly(job.closingDate, locale)
                  : t("placeholders.notSet")}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("detail.fields.openedBy")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {job.openedBy?.name ?? t("placeholders.notSet")}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("detail.fields.createdAt")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {formatDate(job.createdAt, locale)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("detail.fields.updatedAt")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {formatDate(job.updatedAt, locale)}
              </dd>
            </div>
          </dl>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-base font-semibold tracking-tight text-foreground">
            {t("detail.fields.description")}
          </h2>
          <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
            {job.description}
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-base font-semibold tracking-tight text-foreground">
            {t("detail.fields.requirements")}
          </h2>
          <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
            {job.requirements ?? t("placeholders.notSpecified")}
          </p>
        </section>

        {funnelQuery.isLoading ? (
          <div
            className="space-y-3 rounded-xl border border-border bg-card p-5"
            role="status"
            aria-live="polite"
          >
            <span className="sr-only">{t("loading")}</span>
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-64" />
            <Skeleton className="h-48 w-full" />
          </div>
        ) : funnelQuery.isError || !funnel ? (
          <div className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
            <ErrorState
              compact
              title={t("detail.funnelErrorTitle")}
              description={
                funnelQuery.error
                  ? resolveRecruitmentError(funnelQuery.error, t)
                  : t("errors.generic")
              }
              onRetry={() => void funnelQuery.refetch()}
              retryLabel={tCommon("retry")}
            />
          </div>
        ) : (
          <RecruitmentFunnelChart funnel={funnel} locale={locale} />
        )}
      </SheetBody>
    </>
  );
}

interface RecruitmentJobDetailSheetProps {
  jobId: string | null;
  onOpenChange: (open: boolean) => void;
  onEdit?: (job: JobOpening) => void;
  canManage?: boolean;
}

export function RecruitmentJobDetailSheet({
  jobId,
  onOpenChange,
  onEdit,
  canManage = false,
}: RecruitmentJobDetailSheetProps) {
  return (
    <Sheet open={jobId !== null} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-hidden sm:max-w-2xl">
        {jobId ? (
          <JobDetailContent
            key={jobId}
            jobId={jobId}
            canManage={canManage}
            onEdit={onEdit}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
