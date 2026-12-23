"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Eye, MessageSquare, UserRound } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { FormField } from "@/components/shared/form-field";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { isApiError, isFeatureUnavailableError, isForbiddenError } from "@/lib/api/errors";
import { getMyFeedback } from "@/lib/api/performance";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { formatDate } from "@/lib/utils/format";
import type { Feedback } from "@/types/api";
import {
  FEEDBACK_TYPE_BADGE,
  FEEDBACK_TYPE_FILTER_VALUES,
  FEEDBACK_TYPE_KEYS,
  isFeedbackTypeFilter,
  type FeedbackTypeFilter,
} from "./performance-config";
import { resolvePerformanceError } from "./performance-errors";
import {
  PerformanceFeatureState,
  PerformanceSkeleton,
} from "./performance-states";
import { FeedbackDetailSheet } from "./feedback-detail-sheet";
import {
  buildMyFeedbackListQuery,
  hasMyFeedbackFilters,
} from "./feedback-utils";

export function MyFeedbackSection() {
  const t = useTranslations("performance");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const { can, user } = useAuth();
  const { overview, hasFeature, isLoading } = useSubscription();

  const canSelf = can(PERMISSIONS.PERFORMANCE_SELF);
  const featureEnabled = !isLoading && (!overview || hasFeature("performance"));
  const profileMissing = Boolean(user) && !user?.employeeId;

  const [typeFilter, setTypeFilter] = useState<FeedbackTypeFilter>("all");
  const [page, setPage] = useState(1);
  const [detailFeedbackId, setDetailFeedbackId] = useState<string | null>(null);

  const hasFilters = hasMyFeedbackFilters({ type: typeFilter });

  const queryParams = useMemo(
    () =>
      buildMyFeedbackListQuery({
        page,
        type: typeFilter,
      }),
    [page, typeFilter],
  );

  const myFeedbackQuery = useQuery({
    queryKey: queryKeys.performance.myFeedback(queryParams),
    queryFn: () => getMyFeedback(queryParams),
    enabled: canSelf && featureEnabled && !profileMissing,
    retry: false,
    staleTime: 30_000,
  });

  const header = {
    eyebrow: t("myFeedbackHeader.eyebrow"),
    title: t("myFeedbackHeader.title"),
    description: t("myFeedbackHeader.description"),
  };

  if (!canSelf) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          eyebrow={header.eyebrow}
          title={header.title}
          description={header.description}
        />
      </div>
    );
  }

  if (isLoading && !overview) {
    return (
      <PerformanceSkeleton header={header} loadingLabel={t("myFeedback.loading")} />
    );
  }

  if (overview && !hasFeature("performance")) {
    return <PerformanceFeatureState header={header} />;
  }

  if (myFeedbackQuery.isError && isFeatureUnavailableError(myFeedbackQuery.error)) {
    return <PerformanceFeatureState header={header} />;
  }

  if (myFeedbackQuery.isError && isForbiddenError(myFeedbackQuery.error)) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          eyebrow={header.eyebrow}
          title={header.title}
          description={header.description}
        />
      </div>
    );
  }

  const backendProfileRequired =
    myFeedbackQuery.isError &&
    isApiError(myFeedbackQuery.error) &&
    myFeedbackQuery.error.code === "EMPLOYEE_PROFILE_REQUIRED";

  const rows = myFeedbackQuery.data?.data ?? [];
  const meta = myFeedbackQuery.data?.meta;

  const columns: DataTableColumn<Feedback>[] = [
    {
      id: "type",
      header: t("myFeedback.columns.type"),
      cell: (feedback) => (
        <Badge variant={FEEDBACK_TYPE_BADGE[feedback.type]}>
          {t(FEEDBACK_TYPE_KEYS[feedback.type])}
        </Badge>
      ),
    },
    {
      id: "content",
      header: t("myFeedback.columns.content"),
      cell: (feedback) => (
        <button
          type="button"
          onClick={() => setDetailFeedbackId(feedback.id)}
          className="line-clamp-2 max-w-[20rem] text-left text-sm text-foreground underline-offset-4 hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {feedback.content}
        </button>
      ),
    },
    {
      id: "review",
      header: t("myFeedback.columns.review"),
      hideOnMobile: true,
      cell: (feedback) => (
        <span className="max-w-[12rem] truncate text-sm text-muted-foreground">
          {feedback.review?.cycleName ?? t("feedbackDetail.reviewNotLinked")}
        </span>
      ),
    },
    {
      id: "author",
      header: t("myFeedback.columns.author"),
      hideOnMobile: true,
      cell: (feedback) => (
        <span className="max-w-[10rem] truncate text-sm font-medium text-foreground">
          {feedback.author.name}
        </span>
      ),
    },
    {
      id: "createdAt",
      header: t("myFeedback.columns.createdAt"),
      hideOnMobile: true,
      cell: (feedback) => (
        <span className="whitespace-nowrap text-sm text-muted-foreground">
          {formatDate(feedback.createdAt, locale)}
        </span>
      ),
    },
    {
      id: "actions",
      header: t("myFeedback.columns.actions"),
      headerClassName: "text-right",
      className: "text-right",
      cell: (feedback) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setDetailFeedbackId(feedback.id)}
            aria-label={t("myFeedback.rowActions.view", {
              author: feedback.author.name,
            })}
          >
            <Eye aria-hidden="true" />
          </Button>
        </div>
      ),
    },
  ];

  const emptyState = hasFilters ? (
    <EmptyState
      icon={MessageSquare}
      title={t("myFeedback.noMatchesTitle")}
      description={t("myFeedback.noMatchesDescription")}
      action={
        <Button variant="outline" onClick={() => setTypeFilter("all")}>
          {t("myFeedback.clearFilters")}
        </Button>
      }
    />
  ) : (
    <EmptyState
      icon={MessageSquare}
      title={t("myFeedback.emptyTitle")}
      description={t("myFeedback.emptyDescription")}
    />
  );

  if (profileMissing || backendProfileRequired) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          eyebrow={header.eyebrow}
          title={header.title}
          description={header.description}
        />
        <Card>
          <EmptyState
            icon={UserRound}
            title={t("myFeedback.profileRequiredTitle")}
            description={t("myFeedback.profileRequiredDescription")}
          />
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={header.eyebrow}
        title={header.title}
        description={header.description}
      />

      <Card>
        <CardContent className="flex flex-col gap-4 p-4 sm:p-5">
          <div
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
            role="group"
            aria-label={t("myFeedback.filtersLabel")}
          >
            <FormField htmlFor="my-feedback-filter-type" label={t("myFeedback.typeLabel")}>
              <Select
                value={typeFilter}
                onValueChange={(value) => {
                  if (isFeedbackTypeFilter(value)) {
                    setTypeFilter(value);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger
                  id="my-feedback-filter-type"
                  aria-label={t("myFeedback.typeLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FEEDBACK_TYPE_FILTER_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {value === "all"
                        ? t("myFeedback.allTypes")
                        : t(FEEDBACK_TYPE_KEYS[value])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          </div>
        </CardContent>
      </Card>

      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(feedback) => feedback.id}
        isLoading={myFeedbackQuery.isLoading}
        caption={t("myFeedback.caption")}
        errorState={
          myFeedbackQuery.isError ? (
            <ErrorState
              title={t("myFeedback.errorTitle")}
              description={
                myFeedbackQuery.error
                  ? resolvePerformanceError(myFeedbackQuery.error, t)
                  : t("errors.generic")
              }
              onRetry={() => void myFeedbackQuery.refetch()}
              retryLabel={tCommon("retry")}
            />
          ) : undefined
        }
        emptyState={emptyState}
        footer={
          meta ? (
            <Pagination
              meta={meta}
              onPageChange={setPage}
              disabled={myFeedbackQuery.isFetching}
            />
          ) : undefined
        }
      />

      <FeedbackDetailSheet
        feedbackId={detailFeedbackId}
        onOpenChange={(open) => {
          if (!open) {
            setDetailFeedbackId(null);
          }
        }}
      />
    </div>
  );
}
