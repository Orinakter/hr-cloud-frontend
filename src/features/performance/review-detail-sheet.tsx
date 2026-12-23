"use client";

import { useQuery } from "@tanstack/react-query";
import { CheckCheck, Pencil, Send, ShieldAlert, Target, Trash2 } from "lucide-react";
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
import { getReview } from "@/lib/api/performance";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { formatDate, formatDateOnly, formatNumber } from "@/lib/utils/format";
import type { PerformanceReview } from "@/types/api";
import {
  REVIEW_STATUS_BADGE,
  REVIEW_STATUS_KEYS,
} from "./performance-config";
import { resolvePerformanceError } from "./performance-errors";
import { formatReviewRating } from "./review-utils";

interface ReviewDetailContentProps {
  reviewId: string;
  canManage: boolean;
  onEdit?: (review: PerformanceReview) => void;
  onDelete?: (review: PerformanceReview) => void;
  onSubmit?: (review: PerformanceReview) => void;
  onComplete?: (review: PerformanceReview) => void;
}

function ReviewDetailContent({
  reviewId,
  canManage,
  onEdit,
  onDelete,
  onSubmit,
  onComplete,
}: ReviewDetailContentProps) {
  const t = useTranslations("performance");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const { can } = useAuth();
  const { overview, hasFeature, isLoading: subscriptionLoading } = useSubscription();

  const canSelf = can(PERMISSIONS.PERFORMANCE_SELF);
  const featureAllowed = !overview || hasFeature("performance");
  const enabled =
    Boolean(reviewId) && canSelf && !subscriptionLoading && featureAllowed;

  const reviewQuery = useQuery({
    queryKey: queryKeys.performance.review(reviewId),
    queryFn: () => getReview(reviewId),
    enabled,
    retry: false,
    staleTime: 15_000,
  });

  if (reviewQuery.isLoading) {
    return (
      <>
        <SheetHeader>
          <SheetTitle>{t("reviewDetail.title")}</SheetTitle>
          <SheetDescription>{t("reviewDetail.description")}</SheetDescription>
        </SheetHeader>
        <SheetBody className="space-y-4 overflow-y-auto" role="status" aria-live="polite">
          <span className="sr-only">{t("reviewDetail.loading")}</span>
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

  if (reviewQuery.isError || !reviewQuery.data) {
    const error = reviewQuery.error;
    const notFound =
      isApiError(error) &&
      (error.code === "PERFORMANCE_REVIEW_NOT_FOUND" || error.status === 404);
    const featureUnavailable = isFeatureUnavailableError(error);
    const forbidden = isForbiddenError(error);

    return (
      <>
        <SheetHeader>
          <SheetTitle>{t("reviewDetail.title")}</SheetTitle>
          <SheetDescription>{t("reviewDetail.description")}</SheetDescription>
        </SheetHeader>
        <SheetBody className="overflow-y-auto">
          {notFound ? (
            <EmptyState
              icon={Target}
              title={t("reviewDetail.notFoundTitle")}
              description={t("reviewDetail.notFoundDescription")}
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
              title={t("reviewDetail.errorTitle")}
              description={
                error ? resolvePerformanceError(error, t) : t("errors.generic")
              }
              onRetry={() => void reviewQuery.refetch()}
              retryLabel={tCommon("retry")}
            />
          )}
        </SheetBody>
      </>
    );
  }

  const review = reviewQuery.data;
  const isDraft = review.status === "DRAFT";
  const isSubmitted = review.status === "SUBMITTED";
  const period = t("reviews.periodRange", {
    start: formatDateOnly(review.periodStart, locale),
    end: formatDateOnly(review.periodEnd, locale),
  });

  return (
    <>
      <SheetHeader>
        <SheetTitle>{review.cycleName}</SheetTitle>
        <SheetDescription>{t("reviewDetail.description")}</SheetDescription>
      </SheetHeader>
      <SheetBody className="space-y-6 overflow-y-auto">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={REVIEW_STATUS_BADGE[review.status]} size="lg">
              {t(REVIEW_STATUS_KEYS[review.status])}
            </Badge>
            <Badge variant="muted" size="lg">
              {formatReviewRating(review.overallRating, locale, t)}
            </Badge>
          </div>
          {canManage ? (
            <div className="flex flex-wrap items-center gap-2">
              {isDraft ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onEdit?.(review)}
                    disabled={!onEdit}
                  >
                    <Pencil aria-hidden="true" />
                    {t("reviewDetail.actions.edit")}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onSubmit?.(review)}
                    disabled={!onSubmit}
                  >
                    <Send aria-hidden="true" />
                    {t("reviewDetail.actions.submit")}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="text-danger-strong hover:bg-danger-subtle"
                    onClick={() => onDelete?.(review)}
                    disabled={!onDelete}
                  >
                    <Trash2 aria-hidden="true" />
                    {t("reviewDetail.actions.delete")}
                  </Button>
                </>
              ) : null}
              {isSubmitted ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onComplete?.(review)}
                  disabled={!onComplete}
                >
                  <CheckCheck aria-hidden="true" />
                  {t("reviewDetail.actions.complete")}
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>

        <section aria-labelledby="review-details-title" className="space-y-4">
          <h2
            id="review-details-title"
            className="font-display text-base font-semibold tracking-tight text-foreground"
          >
            {t("reviewDetail.detailsTitle")}
          </h2>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("reviewDetail.fields.employee")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {review.employee.fullName}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("reviewDetail.fields.employeeCode")}
              </dt>
              <dd className="mt-1 text-sm font-medium tabular-nums text-foreground">
                {review.employee.employeeCode}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("reviewDetail.fields.department")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {review.employee.department?.name ?? t("placeholders.notSet")}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("reviewDetail.fields.reviewer")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {review.reviewer?.name ?? t("placeholders.notSet")}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("reviewDetail.fields.cycleName")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {review.cycleName}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("reviewDetail.fields.period")}
              </dt>
              <dd className="mt-1 text-sm font-medium tabular-nums text-foreground">
                {period}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("reviewDetail.fields.rating")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {formatReviewRating(review.overallRating, locale, t)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("reviewDetail.fields.status")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {t(REVIEW_STATUS_KEYS[review.status])}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("reviewDetail.fields.feedbackCount")}
              </dt>
              <dd className="mt-1 text-sm font-medium tabular-nums text-foreground">
                {t("reviews.feedbackCountValue", {
                  count: formatNumber(review.feedbackCount, locale),
                })}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("reviewDetail.fields.submittedAt")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {review.submittedAt
                  ? formatDate(review.submittedAt, locale)
                  : t("placeholders.notSet")}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("reviewDetail.fields.completedAt")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {review.completedAt
                  ? formatDate(review.completedAt, locale)
                  : t("placeholders.notSet")}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("reviewDetail.fields.createdAt")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {formatDate(review.createdAt, locale)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("reviewDetail.fields.updatedAt")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {formatDate(review.updatedAt, locale)}
              </dd>
            </div>
          </dl>
        </section>

        <section
          aria-labelledby="review-notes-title"
          className="space-y-4 border-t border-border pt-5"
        >
          <h2
            id="review-notes-title"
            className="font-display text-base font-semibold tracking-tight text-foreground"
          >
            {t("reviewDetail.notesTitle")}
          </h2>
          <div className="space-y-3">
            <div>
              <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("reviewDetail.fields.strengths")}
              </h3>
              <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-foreground">
                {review.strengths ?? t("placeholders.notSpecified")}
              </p>
            </div>
            <div>
              <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("reviewDetail.fields.areasForImprovement")}
              </h3>
              <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-foreground">
                {review.areasForImprovement ?? t("placeholders.notSpecified")}
              </p>
            </div>
            <div>
              <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("reviewDetail.fields.comments")}
              </h3>
              <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-foreground">
                {review.comments ?? t("placeholders.notSpecified")}
              </p>
            </div>
          </div>
        </section>
      </SheetBody>
    </>
  );
}

interface ReviewDetailSheetProps {
  reviewId: string | null;
  onOpenChange: (open: boolean) => void;
  canManage?: boolean;
  onEdit?: (review: PerformanceReview) => void;
  onDelete?: (review: PerformanceReview) => void;
  onSubmit?: (review: PerformanceReview) => void;
  onComplete?: (review: PerformanceReview) => void;
}

export function ReviewDetailSheet({
  reviewId,
  onOpenChange,
  canManage = false,
  onEdit,
  onDelete,
  onSubmit,
  onComplete,
}: ReviewDetailSheetProps) {
  return (
    <Sheet open={reviewId !== null} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-hidden sm:max-w-2xl">
        {reviewId ? (
          <ReviewDetailContent
            key={reviewId}
            reviewId={reviewId}
            canManage={canManage}
            onEdit={onEdit}
            onDelete={onDelete}
            onSubmit={onSubmit}
            onComplete={onComplete}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
