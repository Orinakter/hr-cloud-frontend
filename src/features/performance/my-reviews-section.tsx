"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Eye, Star, Target, UserRound, X } from "lucide-react";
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
import { SearchInput } from "@/components/shared/search-input";
import { isApiError, isFeatureUnavailableError, isForbiddenError } from "@/lib/api/errors";
import { getMyReviews } from "@/lib/api/performance";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { formatDate, formatDateOnly, formatNumber } from "@/lib/utils/format";
import type { PerformanceReview } from "@/types/api";
import {
  getPerformanceYears,
  isMyReviewStatusFilter,
  isPerformanceYear,
  MY_REVIEW_STATUS_FILTER_VALUES,
  PERFORMANCE_ALL_YEARS,
  REVIEW_STATUS_BADGE,
  REVIEW_STATUS_KEYS,
} from "./performance-config";
import { resolvePerformanceError } from "./performance-errors";
import {
  PerformanceAccessState,
  PerformanceFeatureState,
  PerformanceSkeleton,
} from "./performance-states";
import { ReviewDetailSheet } from "./review-detail-sheet";
import {
  buildMyReviewListQuery,
  formatReviewRating,
  hasMyReviewFilters,
  type MyReviewStatusFilter,
} from "./review-utils";

export function MyReviewsSection() {
  const t = useTranslations("performance");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const { can, user } = useAuth();
  const { overview, hasFeature, isLoading } = useSubscription();

  const canSelf = can(PERMISSIONS.PERFORMANCE_SELF);
  const featureEnabled = !isLoading && (!overview || hasFeature("performance"));
  const profileMissing = Boolean(user) && !user?.employeeId;

  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState<MyReviewStatusFilter>("all");
  const [year, setYear] = useState<string>(PERFORMANCE_ALL_YEARS);
  const [page, setPage] = useState(1);
  const [detailReviewId, setDetailReviewId] = useState<string | null>(null);

  const years = useMemo(() => getPerformanceYears(), []);

  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const committedSearch = searchInput.trim() === "" ? "" : debouncedSearch.trim();

  const hasFilters = hasMyReviewFilters({
    cycleName: searchInput,
    status: statusFilter,
    year,
  });

  const queryParams = useMemo(
    () =>
      buildMyReviewListQuery({
        page,
        cycleName: committedSearch,
        status: statusFilter,
        year,
      }),
    [committedSearch, page, statusFilter, year],
  );

  const myReviewsQuery = useQuery({
    queryKey: queryKeys.performance.myReviews(queryParams),
    queryFn: () => getMyReviews(queryParams),
    enabled: canSelf && featureEnabled && !profileMissing,
    retry: false,
    staleTime: 30_000,
  });

  if (!canSelf) {
    return <PerformanceAccessState />;
  }

  if (isLoading && !overview) {
    return <PerformanceSkeleton />;
  }

  if (overview && !hasFeature("performance")) {
    return <PerformanceFeatureState />;
  }

  if (myReviewsQuery.isError && isFeatureUnavailableError(myReviewsQuery.error)) {
    return <PerformanceFeatureState />;
  }

  if (myReviewsQuery.isError && isForbiddenError(myReviewsQuery.error)) {
    return <PerformanceAccessState />;
  }

  const backendProfileRequired =
    myReviewsQuery.isError &&
    isApiError(myReviewsQuery.error) &&
    myReviewsQuery.error.code === "EMPLOYEE_PROFILE_REQUIRED";

  function clearFilters() {
    setSearchInput("");
    setStatusFilter("all");
    setYear(PERFORMANCE_ALL_YEARS);
    setPage(1);
  }

  const rows = myReviewsQuery.data?.data ?? [];
  const meta = myReviewsQuery.data?.meta;

  const columns: DataTableColumn<PerformanceReview>[] = [
    {
      id: "cycle",
      header: t("myReviews.columns.cycle"),
      cell: (review) => (
        <div className="min-w-0 space-y-0.5">
          <button
            type="button"
            onClick={() => setDetailReviewId(review.id)}
            className="max-w-[16rem] truncate text-left text-sm font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {review.cycleName}
          </button>
          <p className="truncate text-xs text-muted-foreground">
            {review.reviewer?.name ?? t("placeholders.notSet")}
          </p>
        </div>
      ),
    },
    {
      id: "period",
      header: t("myReviews.columns.period"),
      hideOnMobile: true,
      cell: (review) => (
        <span className="whitespace-nowrap text-sm tabular-nums text-muted-foreground">
          {t("reviews.periodRange", {
            start: formatDateOnly(review.periodStart, locale),
            end: formatDateOnly(review.periodEnd, locale),
          })}
        </span>
      ),
    },
    {
      id: "rating",
      header: t("myReviews.columns.rating"),
      hideOnMobile: true,
      cell: (review) => (
        <span className="inline-flex items-center gap-1 whitespace-nowrap text-sm tabular-nums text-foreground">
          {review.overallRating !== null ? (
            <Star className="size-3.5 fill-warning text-warning" aria-hidden="true" />
          ) : null}
          {formatReviewRating(review.overallRating, locale, t)}
        </span>
      ),
    },
    {
      id: "status",
      header: t("myReviews.columns.status"),
      cell: (review) => (
        <Badge variant={REVIEW_STATUS_BADGE[review.status]}>
          {t(REVIEW_STATUS_KEYS[review.status])}
        </Badge>
      ),
    },
    {
      id: "feedback",
      header: t("myReviews.columns.feedback"),
      hideOnMobile: true,
      cell: (review) => (
        <span className="text-sm tabular-nums text-muted-foreground">
          {t("reviews.feedbackCountValue", {
            count: formatNumber(review.feedbackCount, locale),
          })}
        </span>
      ),
    },
    {
      id: "updated",
      header: t("myReviews.columns.updated"),
      hideOnMobile: true,
      cell: (review) => (
        <span className="whitespace-nowrap text-sm text-muted-foreground">
          {formatDate(review.updatedAt, locale)}
        </span>
      ),
    },
    {
      id: "actions",
      header: t("myReviews.columns.actions"),
      headerClassName: "text-right",
      className: "text-right",
      cell: (review) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setDetailReviewId(review.id)}
            aria-label={t("myReviews.rowActions.view", {
              cycle: review.cycleName,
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
      icon={Target}
      title={t("myReviews.noMatchesTitle")}
      description={t("myReviews.noMatchesDescription")}
      action={
        <Button variant="outline" onClick={clearFilters}>
          <X aria-hidden="true" />
          {t("myReviews.clearFilters")}
        </Button>
      }
    />
  ) : (
    <EmptyState
      icon={Target}
      title={t("myReviews.emptyTitle")}
      description={t("myReviews.emptyDescription")}
    />
  );

  if (profileMissing || backendProfileRequired) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          eyebrow={t("myReviewsHeader.eyebrow")}
          title={t("myReviewsHeader.title")}
          description={t("myReviewsHeader.description")}
        />
        <Card>
          <EmptyState
            icon={UserRound}
            title={t("myReviews.profileRequiredTitle")}
            description={t("myReviews.profileRequiredDescription")}
          />
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t("myReviewsHeader.eyebrow")}
        title={t("myReviewsHeader.title")}
        description={t("myReviewsHeader.description")}
      />

      <Card>
        <CardContent className="flex flex-col gap-4 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <SearchInput
              value={searchInput}
              onChange={(value) => {
                setSearchInput(value);
                setPage(1);
              }}
              placeholder={t("myReviews.cyclePlaceholder")}
              ariaLabel={t("myReviews.cycleLabel")}
            />
            {hasFilters ? (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <X aria-hidden="true" />
                {t("myReviews.clearFilters")}
              </Button>
            ) : null}
          </div>

          <div
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
            role="group"
            aria-label={t("myReviews.filtersLabel")}
          >
            <FormField
              htmlFor="my-review-filter-status"
              label={t("myReviews.statusLabel")}
            >
              <Select
                value={statusFilter}
                onValueChange={(value) => {
                  if (isMyReviewStatusFilter(value)) {
                    setStatusFilter(value);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger
                  id="my-review-filter-status"
                  aria-label={t("myReviews.statusLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MY_REVIEW_STATUS_FILTER_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {value === "all"
                        ? t("myReviews.allStatuses")
                        : t(REVIEW_STATUS_KEYS[value])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField htmlFor="my-review-filter-year" label={t("myReviews.yearLabel")}>
              <Select
                value={year}
                onValueChange={(value) => {
                  if (isPerformanceYear(value)) {
                    setYear(value);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger
                  id="my-review-filter-year"
                  aria-label={t("myReviews.yearLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={PERFORMANCE_ALL_YEARS}>
                    {t("myReviews.allYears")}
                  </SelectItem>
                  {years.map((value) => (
                    <SelectItem key={value} value={String(value)}>
                      {formatNumber(value, locale, { useGrouping: false })}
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
        getRowKey={(review) => review.id}
        isLoading={myReviewsQuery.isLoading}
        caption={t("myReviews.caption")}
        errorState={
          myReviewsQuery.isError ? (
            <ErrorState
              title={t("myReviews.errorTitle")}
              description={
                myReviewsQuery.error
                  ? resolvePerformanceError(myReviewsQuery.error, t)
                  : t("errors.generic")
              }
              onRetry={() => void myReviewsQuery.refetch()}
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
              disabled={myReviewsQuery.isFetching}
            />
          ) : undefined
        }
      />

      <ReviewDetailSheet
        reviewId={detailReviewId}
        onOpenChange={(open) => {
          if (!open) {
            setDetailReviewId(null);
          }
        }}
      />
    </div>
  );
}
