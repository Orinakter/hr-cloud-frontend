"use client";

import { useQuery } from "@tanstack/react-query";
import { MessageSquare, Pencil, ShieldAlert, Trash2 } from "lucide-react";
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
import { getFeedback } from "@/lib/api/performance";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { formatDate } from "@/lib/utils/format";
import type { Feedback } from "@/types/api";
import {
  FEEDBACK_TYPE_BADGE,
  FEEDBACK_TYPE_KEYS,
  REVIEW_STATUS_KEYS,
} from "./performance-config";
import { resolvePerformanceError } from "./performance-errors";

interface FeedbackDetailContentProps {
  feedbackId: string;
  canManage: boolean;
  onEdit?: (feedback: Feedback) => void;
  onDelete?: (feedback: Feedback) => void;
}

function FeedbackDetailContent({
  feedbackId,
  canManage,
  onEdit,
  onDelete,
}: FeedbackDetailContentProps) {
  const t = useTranslations("performance");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const { can } = useAuth();
  const { overview, hasFeature, isLoading: subscriptionLoading } = useSubscription();

  const canSelf = can(PERMISSIONS.PERFORMANCE_SELF);
  const featureAllowed = !overview || hasFeature("performance");
  const enabled = Boolean(feedbackId) && canSelf && !subscriptionLoading && featureAllowed;

  const feedbackQuery = useQuery({
    queryKey: queryKeys.performance.feedbackItem(feedbackId),
    queryFn: () => getFeedback(feedbackId),
    enabled,
    retry: false,
    staleTime: 15_000,
  });

  if (feedbackQuery.isLoading) {
    return (
      <>
        <SheetHeader>
          <SheetTitle>{t("feedbackDetail.title")}</SheetTitle>
          <SheetDescription>{t("feedbackDetail.description")}</SheetDescription>
        </SheetHeader>
        <SheetBody className="space-y-4 overflow-y-auto" role="status" aria-live="polite">
          <span className="sr-only">{t("feedbackDetail.loading")}</span>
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

  if (feedbackQuery.isError || !feedbackQuery.data) {
    const error = feedbackQuery.error;
    const notFound =
      isApiError(error) &&
      (error.code === "PERFORMANCE_FEEDBACK_NOT_FOUND" || error.status === 404);
    const featureUnavailable = isFeatureUnavailableError(error);
    const forbidden = isForbiddenError(error);

    return (
      <>
        <SheetHeader>
          <SheetTitle>{t("feedbackDetail.title")}</SheetTitle>
          <SheetDescription>{t("feedbackDetail.description")}</SheetDescription>
        </SheetHeader>
        <SheetBody className="overflow-y-auto">
          {notFound ? (
            <EmptyState
              icon={MessageSquare}
              title={t("feedbackDetail.notFoundTitle")}
              description={t("feedbackDetail.notFoundDescription")}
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
              title={t("feedbackDetail.errorTitle")}
              description={
                error ? resolvePerformanceError(error, t) : t("errors.generic")
              }
              onRetry={() => void feedbackQuery.refetch()}
              retryLabel={tCommon("retry")}
            />
          )}
        </SheetBody>
      </>
    );
  }

  const feedback = feedbackQuery.data;
  const reviewValue = feedback.review
    ? t("feedbackDetail.reviewValue", {
        cycle: feedback.review.cycleName,
        status: t(REVIEW_STATUS_KEYS[feedback.review.status]),
      })
    : t("feedbackDetail.reviewNotLinked");

  return (
    <>
      <SheetHeader>
        <SheetTitle>{t("feedbackDetail.title")}</SheetTitle>
        <SheetDescription>{t("feedbackDetail.description")}</SheetDescription>
      </SheetHeader>
      <SheetBody className="space-y-6 overflow-y-auto">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Badge variant={FEEDBACK_TYPE_BADGE[feedback.type]} size="lg">
            {t(FEEDBACK_TYPE_KEYS[feedback.type])}
          </Badge>
          {canManage ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onEdit?.(feedback)}
                disabled={!onEdit}
              >
                <Pencil aria-hidden="true" />
                {t("feedbackDetail.actions.edit")}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-danger-strong hover:bg-danger-subtle"
                onClick={() => onDelete?.(feedback)}
                disabled={!onDelete}
              >
                <Trash2 aria-hidden="true" />
                {t("feedbackDetail.actions.delete")}
              </Button>
            </div>
          ) : null}
        </div>

        <section aria-labelledby="feedback-details-title" className="space-y-4">
          <h2
            id="feedback-details-title"
            className="font-display text-base font-semibold tracking-tight text-foreground"
          >
            {t("feedbackDetail.detailsTitle")}
          </h2>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("feedbackDetail.fields.employee")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {feedback.employee.fullName}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("feedbackDetail.fields.employeeCode")}
              </dt>
              <dd className="mt-1 text-sm font-medium tabular-nums text-foreground">
                {feedback.employee.employeeCode}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("feedbackDetail.fields.department")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {feedback.employee.department?.name ?? t("placeholders.notSet")}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("feedbackDetail.fields.type")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {t(FEEDBACK_TYPE_KEYS[feedback.type])}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("feedbackDetail.fields.author")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {feedback.author.name}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("feedbackDetail.fields.review")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">{reviewValue}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("feedbackDetail.fields.createdAt")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {formatDate(feedback.createdAt, locale)}
              </dd>
            </div>
          </dl>
        </section>

        <section
          aria-labelledby="feedback-content-title"
          className="space-y-3 border-t border-border pt-5"
        >
          <h2
            id="feedback-content-title"
            className="font-display text-base font-semibold tracking-tight text-foreground"
          >
            {t("feedbackDetail.fields.content")}
          </h2>
          <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">
            {feedback.content}
          </p>
        </section>
      </SheetBody>
    </>
  );
}

interface FeedbackDetailSheetProps {
  feedbackId: string | null;
  onOpenChange: (open: boolean) => void;
  canManage?: boolean;
  onEdit?: (feedback: Feedback) => void;
  onDelete?: (feedback: Feedback) => void;
}

export function FeedbackDetailSheet({
  feedbackId,
  onOpenChange,
  canManage = false,
  onEdit,
  onDelete,
}: FeedbackDetailSheetProps) {
  return (
    <Sheet open={feedbackId !== null} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-hidden sm:max-w-2xl">
        {feedbackId ? (
          <FeedbackDetailContent
            key={feedbackId}
            feedbackId={feedbackId}
            canManage={canManage}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
