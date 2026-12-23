"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRightLeft, Pencil, ShieldAlert, UserRound } from "lucide-react";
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
import { getApplicant } from "@/lib/api/recruitment";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { formatDate } from "@/lib/utils/format";
import type { Applicant } from "@/types/api";
import {
  getAllowedApplicantStageTransitions,
  HIRING_STAGE_BADGE,
  HIRING_STAGE_KEYS,
} from "../recruitment-config";
import { resolveRecruitmentError } from "../recruitment-errors";
import { formatApplicantRating } from "./applicant-utils";

interface ApplicantDetailContentProps {
  applicantId: string;
  canManage: boolean;
  onEdit?: (applicant: Applicant) => void;
  onStage?: (applicant: Applicant) => void;
}

function ApplicantDetailContent({
  applicantId,
  canManage,
  onEdit,
  onStage,
}: ApplicantDetailContentProps) {
  const t = useTranslations("recruitment");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const { can } = useAuth();
  const { overview, hasFeature, isLoading: subscriptionLoading } = useSubscription();

  const canRead = can(PERMISSIONS.RECRUITMENT_READ);
  const featureAllowed = !overview || hasFeature("recruitment");
  const enabled = Boolean(applicantId) && canRead && !subscriptionLoading && featureAllowed;

  const applicantQuery = useQuery({
    queryKey: queryKeys.recruitment.applicant(applicantId),
    queryFn: () => getApplicant(applicantId),
    enabled,
    retry: false,
    staleTime: 15_000,
  });

  if (applicantQuery.isLoading) {
    return (
      <>
        <SheetHeader>
          <SheetTitle>{t("applicantDetail.title")}</SheetTitle>
          <SheetDescription>{t("applicantDetail.description")}</SheetDescription>
        </SheetHeader>
        <SheetBody className="space-y-4 overflow-y-auto" role="status" aria-live="polite">
          <span className="sr-only">{t("applicantDetail.loading")}</span>
          <Skeleton className="h-7 w-28 rounded-full" />
          <div className="grid gap-3 sm:grid-cols-2">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-20 w-full rounded-lg" />
            ))}
          </div>
          <Skeleton className="h-40 w-full rounded-xl" />
        </SheetBody>
      </>
    );
  }

  if (applicantQuery.isError || !applicantQuery.data) {
    const error = applicantQuery.error;
    const notFound =
      isApiError(error) &&
      (error.code === "APPLICANT_NOT_FOUND" || error.status === 404);
    const featureUnavailable = isFeatureUnavailableError(error);
    const forbidden = isForbiddenError(error);

    return (
      <>
        <SheetHeader>
          <SheetTitle>{t("applicantDetail.title")}</SheetTitle>
          <SheetDescription>{t("applicantDetail.description")}</SheetDescription>
        </SheetHeader>
        <SheetBody className="overflow-y-auto">
          {notFound ? (
            <EmptyState
              icon={UserRound}
              title={t("applicantDetail.notFoundTitle")}
              description={t("applicantDetail.notFoundDescription")}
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
              description={t("applicantAccessDescription")}
            />
          ) : (
            <ErrorState
              title={t("applicantDetail.errorTitle")}
              description={error ? resolveRecruitmentError(error, t) : t("errors.generic")}
              onRetry={() => void applicantQuery.refetch()}
              retryLabel={tCommon("retry")}
            />
          )}
        </SheetBody>
      </>
    );
  }

  const applicant = applicantQuery.data;
  const hasTransitions =
    getAllowedApplicantStageTransitions(applicant.stage).length > 0;

  return (
    <>
      <SheetHeader>
        <SheetTitle>{applicant.fullName}</SheetTitle>
        <SheetDescription>{t("applicantDetail.description")}</SheetDescription>
      </SheetHeader>
      <SheetBody className="space-y-6 overflow-y-auto">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={HIRING_STAGE_BADGE[applicant.stage]} size="lg">
              {t(HIRING_STAGE_KEYS[applicant.stage])}
            </Badge>
            {applicant.source ? (
              <Badge variant="muted" size="lg">
                {applicant.source}
              </Badge>
            ) : null}
          </div>
          {canManage ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onStage?.(applicant)}
                disabled={!hasTransitions || !onStage}
                aria-label={t("applicants.rowActions.stage", {
                  name: applicant.fullName,
                })}
              >
                <ArrowRightLeft aria-hidden="true" />
                {t("applicantStage.submit")}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onEdit?.(applicant)}
                disabled={!onEdit}
                aria-label={t("applicants.rowActions.edit", {
                  name: applicant.fullName,
                })}
              >
                <Pencil aria-hidden="true" />
                {tCommon("edit")}
              </Button>
            </div>
          ) : null}
        </div>

        {canManage && !hasTransitions ? (
          <p className="rounded-lg border border-border bg-surface-secondary/40 px-3 py-2 text-sm text-muted-foreground">
            {t("applicantStage.terminalDescription", {
              stage: t(HIRING_STAGE_KEYS[applicant.stage]),
            })}
          </p>
        ) : null}

        <section aria-labelledby="applicant-details-title" className="space-y-4">
          <h2
            id="applicant-details-title"
            className="font-display text-base font-semibold tracking-tight text-foreground"
          >
            {t("applicantDetail.detailsTitle")}
          </h2>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("applicantDetail.fields.jobOpening")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {applicant.jobOpening.title}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("applicantDetail.fields.department")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {applicant.jobOpening.department?.name ?? t("placeholders.notSet")}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("applicantDetail.fields.email")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                <a
                  href={`mailto:${applicant.email}`}
                  className="underline-offset-4 hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {applicant.email}
                </a>
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("applicantDetail.fields.phone")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {applicant.phone ? (
                  <a
                    href={`tel:${applicant.phone}`}
                    className="underline-offset-4 hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {applicant.phone}
                  </a>
                ) : (
                  t("placeholders.notSpecified")
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("applicantDetail.fields.source")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {applicant.source ?? t("placeholders.notSpecified")}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("applicantDetail.fields.rating")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {formatApplicantRating(applicant.rating, locale, t)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("applicantDetail.fields.appliedAt")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {formatDate(applicant.appliedAt, locale)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("applicantDetail.fields.hiredAt")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {applicant.hiredAt
                  ? formatDate(applicant.hiredAt, locale)
                  : t("placeholders.notSet")}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("applicantDetail.fields.createdAt")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {formatDate(applicant.createdAt, locale)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("applicantDetail.fields.updatedAt")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {formatDate(applicant.updatedAt, locale)}
              </dd>
            </div>
          </dl>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-base font-semibold tracking-tight text-foreground">
            {t("applicantDetail.notesTitle")}
          </h2>
          <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
            {applicant.notes ?? t("placeholders.notSpecified")}
          </p>
        </section>
      </SheetBody>
    </>
  );
}

interface ApplicantDetailSheetProps {
  applicantId: string | null;
  onOpenChange: (open: boolean) => void;
  onEdit?: (applicant: Applicant) => void;
  onStage?: (applicant: Applicant) => void;
  canManage?: boolean;
}

export function ApplicantDetailSheet({
  applicantId,
  onOpenChange,
  onEdit,
  onStage,
  canManage = false,
}: ApplicantDetailSheetProps) {
  return (
    <Sheet open={applicantId !== null} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-hidden sm:max-w-2xl">
        {applicantId ? (
          <ApplicantDetailContent
            key={applicantId}
            applicantId={applicantId}
            canManage={canManage}
            onEdit={onEdit}
            onStage={onStage}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
