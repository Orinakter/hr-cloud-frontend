"use client";

import { useQuery } from "@tanstack/react-query";
import { Pencil, ShieldAlert, Target, Trash2, TrendingUp } from "lucide-react";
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
import { getGoal } from "@/lib/api/performance";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { formatDate } from "@/lib/utils/format";
import type { Goal } from "@/types/api";
import {
  GOAL_STATUS_BADGE,
  GOAL_STATUS_KEYS,
} from "./performance-config";
import { resolvePerformanceError } from "./performance-errors";
import { formatGoalDueDate, formatGoalProgress } from "./goal-utils";

interface GoalDetailContentProps {
  goalId: string;
  canManage: boolean;
  canUpdateProgress: boolean;
  onEdit?: (goal: Goal) => void;
  onDelete?: (goal: Goal) => void;
  onUpdateProgress?: (goal: Goal) => void;
}

function GoalDetailContent({
  goalId,
  canManage,
  canUpdateProgress,
  onEdit,
  onDelete,
  onUpdateProgress,
}: GoalDetailContentProps) {
  const t = useTranslations("performance");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const { can } = useAuth();
  const { overview, hasFeature, isLoading: subscriptionLoading } = useSubscription();

  const canSelf = can(PERMISSIONS.PERFORMANCE_SELF);
  const featureAllowed = !overview || hasFeature("performance");
  const enabled = Boolean(goalId) && canSelf && !subscriptionLoading && featureAllowed;

  const goalQuery = useQuery({
    queryKey: queryKeys.performance.goal(goalId),
    queryFn: () => getGoal(goalId),
    enabled,
    retry: false,
    staleTime: 15_000,
  });

  if (goalQuery.isLoading) {
    return (
      <>
        <SheetHeader>
          <SheetTitle>{t("goalDetail.title")}</SheetTitle>
          <SheetDescription>{t("goalDetail.description")}</SheetDescription>
        </SheetHeader>
        <SheetBody className="space-y-4 overflow-y-auto" role="status" aria-live="polite">
          <span className="sr-only">{t("goalDetail.loading")}</span>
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

  if (goalQuery.isError || !goalQuery.data) {
    const error = goalQuery.error;
    const notFound =
      isApiError(error) &&
      (error.code === "PERFORMANCE_GOAL_NOT_FOUND" || error.status === 404);
    const featureUnavailable = isFeatureUnavailableError(error);
    const forbidden = isForbiddenError(error);

    return (
      <>
        <SheetHeader>
          <SheetTitle>{t("goalDetail.title")}</SheetTitle>
          <SheetDescription>{t("goalDetail.description")}</SheetDescription>
        </SheetHeader>
        <SheetBody className="overflow-y-auto">
          {notFound ? (
            <EmptyState
              icon={Target}
              title={t("goalDetail.notFoundTitle")}
              description={t("goalDetail.notFoundDescription")}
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
              title={t("goalDetail.errorTitle")}
              description={
                error ? resolvePerformanceError(error, t) : t("errors.generic")
              }
              onRetry={() => void goalQuery.refetch()}
              retryLabel={tCommon("retry")}
            />
          )}
        </SheetBody>
      </>
    );
  }

  const goal = goalQuery.data;
  const canUpdate = canUpdateProgress && goal.status !== "CANCELLED";

  return (
    <>
      <SheetHeader>
        <SheetTitle>{goal.title}</SheetTitle>
        <SheetDescription>{t("goalDetail.description")}</SheetDescription>
      </SheetHeader>
      <SheetBody className="space-y-6 overflow-y-auto">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={GOAL_STATUS_BADGE[goal.status]} size="lg">
              {t(GOAL_STATUS_KEYS[goal.status])}
            </Badge>
            <Badge variant="muted" size="lg">
              {formatGoalProgress(goal.progress, locale, t)}
            </Badge>
          </div>
          {canManage || canUpdate ? (
            <div className="flex flex-wrap items-center gap-2">
              {canUpdate ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onUpdateProgress?.(goal)}
                  disabled={!onUpdateProgress}
                >
                  <TrendingUp aria-hidden="true" />
                  {t("goalDetail.actions.updateProgress")}
                </Button>
              ) : null}
              {canManage ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onEdit?.(goal)}
                    disabled={!onEdit}
                  >
                    <Pencil aria-hidden="true" />
                    {t("goalDetail.actions.edit")}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="text-danger-strong hover:bg-danger-subtle"
                    onClick={() => onDelete?.(goal)}
                    disabled={!onDelete}
                  >
                    <Trash2 aria-hidden="true" />
                    {t("goalDetail.actions.delete")}
                  </Button>
                </>
              ) : null}
            </div>
          ) : null}
        </div>

        <section aria-labelledby="goal-details-title" className="space-y-4">
          <h2
            id="goal-details-title"
            className="font-display text-base font-semibold tracking-tight text-foreground"
          >
            {t("goalDetail.detailsTitle")}
          </h2>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("goalDetail.fields.employee")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {goal.employee.fullName}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("goalDetail.fields.employeeCode")}
              </dt>
              <dd className="mt-1 text-sm font-medium tabular-nums text-foreground">
                {goal.employee.employeeCode}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("goalDetail.fields.department")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {goal.employee.department?.name ?? t("placeholders.notSet")}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("goalDetail.fields.title")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">{goal.title}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("goalDetail.fields.dueDate")}
              </dt>
              <dd className="mt-1 text-sm font-medium tabular-nums text-foreground">
                {formatGoalDueDate(goal.dueDate, locale, t)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("goalDetail.fields.status")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {t(GOAL_STATUS_KEYS[goal.status])}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("goalDetail.fields.progress")}
              </dt>
              <dd className="mt-1 text-sm font-medium tabular-nums text-foreground">
                {formatGoalProgress(goal.progress, locale, t)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("goalDetail.fields.createdBy")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {goal.createdBy?.name ?? t("placeholders.notSet")}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("goalDetail.fields.createdAt")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {formatDate(goal.createdAt, locale)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("goalDetail.fields.updatedAt")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {formatDate(goal.updatedAt, locale)}
              </dd>
            </div>
          </dl>
        </section>

        <section
          aria-labelledby="goal-description-title"
          className="space-y-3 border-t border-border pt-5"
        >
          <h2
            id="goal-description-title"
            className="font-display text-base font-semibold tracking-tight text-foreground"
          >
            {t("goalDetail.fields.description")}
          </h2>
          <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">
            {goal.description ?? t("placeholders.notSpecified")}
          </p>
        </section>
      </SheetBody>
    </>
  );
}

interface GoalDetailSheetProps {
  goalId: string | null;
  onOpenChange: (open: boolean) => void;
  canManage?: boolean;
  canUpdateProgress?: boolean;
  onEdit?: (goal: Goal) => void;
  onDelete?: (goal: Goal) => void;
  onUpdateProgress?: (goal: Goal) => void;
}

export function GoalDetailSheet({
  goalId,
  onOpenChange,
  canManage = false,
  canUpdateProgress = false,
  onEdit,
  onDelete,
  onUpdateProgress,
}: GoalDetailSheetProps) {
  return (
    <Sheet open={goalId !== null} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-hidden sm:max-w-2xl">
        {goalId ? (
          <GoalDetailContent
            key={goalId}
            goalId={goalId}
            canManage={canManage}
            canUpdateProgress={canUpdateProgress}
            onEdit={onEdit}
            onDelete={onDelete}
            onUpdateProgress={onUpdateProgress}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
