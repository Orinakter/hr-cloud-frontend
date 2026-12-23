"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCheck,
  Eye,
  Pencil,
  Plus,
  Send,
  Star,
  Target,
  Trash2,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { FormField } from "@/components/shared/form-field";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { SearchInput } from "@/components/shared/search-input";
import { getDepartments } from "@/lib/api/departments";
import { getEmployees } from "@/lib/api/employees";
import { isFeatureUnavailableError, isForbiddenError } from "@/lib/api/errors";
import {
  completeReview,
  deleteReview,
  getReviews,
  submitReview,
  type ReviewListQuery,
} from "@/lib/api/performance";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { formatDate, formatDateOnly, formatNumber } from "@/lib/utils/format";
import type { PerformanceReview, SortOrder } from "@/types/api";
import {
  getPerformanceYears,
  isPerformanceYear,
  isReviewSortBy,
  isReviewStatusFilter,
  PERFORMANCE_ALL_YEARS,
  REVIEW_DEPARTMENT_OPTIONS_QUERY,
  REVIEW_EMPLOYEE_OPTIONS_QUERY,
  REVIEW_SORT_BY_VALUES,
  REVIEW_SORT_KEYS,
  REVIEW_STATUS_BADGE,
  REVIEW_STATUS_FILTER_VALUES,
  REVIEW_STATUS_KEYS,
  type ReviewSortBy,
  type ReviewStatusFilter,
} from "./performance-config";
import { resolvePerformanceError } from "./performance-errors";
import {
  PerformanceAccessState,
  PerformanceFeatureState,
  PerformanceSkeleton,
} from "./performance-states";
import { ReviewDetailSheet } from "./review-detail-sheet";
import { ReviewFormSheet } from "./review-form-sheet";
import {
  buildReviewListQuery,
  formatReviewRating,
  getReviewInvalidationKeys,
  hasReviewFilters,
} from "./review-utils";

const ALL_VALUE = "__all__";

type LifecycleAction = "submit" | "complete";

interface LifecycleTarget {
  action: LifecycleAction;
  review: PerformanceReview;
}

export function PerformanceReviewsDirectory() {
  const t = useTranslations("performance");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const { overview, hasFeature, isLoading } = useSubscription();

  const canRead = can(PERMISSIONS.PERFORMANCE_READ);
  const canManage = can(PERMISSIONS.PERFORMANCE_MANAGE);
  const canReadEmployees = can(PERMISSIONS.EMPLOYEE_READ);
  const canReadDepartments = can(PERMISSIONS.DEPARTMENT_READ);
  const featureEnabled = !isLoading && (!overview || hasFeature("performance"));

  const [searchInput, setSearchInput] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [statusFilter, setStatusFilter] = useState<ReviewStatusFilter>("all");
  const [year, setYear] = useState<string>(PERFORMANCE_ALL_YEARS);
  const [sortBy, setSortBy] = useState<ReviewSortBy>("createdAt");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  const [page, setPage] = useState(1);
  const [detailReviewId, setDetailReviewId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingReview, setEditingReview] = useState<PerformanceReview | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PerformanceReview | null>(null);
  const [lifecycleTarget, setLifecycleTarget] = useState<LifecycleTarget | null>(null);
  const [actionError, setActionError] = useState<{
    title: string;
    message: string;
  } | null>(null);

  const years = useMemo(() => getPerformanceYears(), []);

  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const committedSearch = searchInput.trim() === "" ? "" : debouncedSearch.trim();

  const hasFilters = hasReviewFilters({
    employeeId,
    departmentId,
    cycleName: searchInput,
    status: statusFilter,
    year,
  });

  const queryParams = useMemo<ReviewListQuery>(
    () =>
      buildReviewListQuery({
        page,
        employeeId,
        departmentId,
        cycleName: committedSearch,
        status: statusFilter,
        year,
        sortBy,
        sortOrder,
      }),
    [
      committedSearch,
      departmentId,
      employeeId,
      page,
      sortBy,
      sortOrder,
      statusFilter,
      year,
    ],
  );

  const reviewsQuery = useQuery({
    queryKey: queryKeys.performance.reviews(queryParams),
    queryFn: () => getReviews(queryParams),
    enabled: canRead && featureEnabled,
    retry: false,
    staleTime: 30_000,
  });

  const employeesQuery = useQuery({
    queryKey: queryKeys.employees.list(REVIEW_EMPLOYEE_OPTIONS_QUERY),
    queryFn: () => getEmployees({ ...REVIEW_EMPLOYEE_OPTIONS_QUERY }),
    enabled: canRead && featureEnabled && canReadEmployees,
    retry: false,
    staleTime: 60_000,
  });

  const departmentsQuery = useQuery({
    queryKey: queryKeys.departments.list(REVIEW_DEPARTMENT_OPTIONS_QUERY),
    queryFn: () => getDepartments({ ...REVIEW_DEPARTMENT_OPTIONS_QUERY }),
    enabled: canRead && featureEnabled && canReadDepartments,
    retry: false,
    staleTime: 60_000,
  });

  const deleteMutation = useMutation({
    mutationFn: (review: PerformanceReview) => deleteReview(review.id),
    onSuccess: async (_result, review) => {
      setActionError(null);
      const keys = getReviewInvalidationKeys({ reviewId: review.id });
      await Promise.all(
        keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
      toast.success(t("reviewLifecycle.deleted"));
      if (detailReviewId === review.id) {
        setDetailReviewId(null);
      }
      if (page > 1 && (reviewsQuery.data?.data.length ?? 0) <= 1) {
        setPage(page - 1);
      }
    },
  });

  const lifecycleMutation = useMutation({
    mutationFn: (target: LifecycleTarget) =>
      target.action === "submit"
        ? submitReview(target.review.id)
        : completeReview(target.review.id),
    onSuccess: async (saved, target) => {
      setActionError(null);
      const keys = getReviewInvalidationKeys({ reviewId: saved.id });
      await Promise.all(
        keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
      toast.success(
        target.action === "submit"
          ? t("reviewLifecycle.submitted")
          : t("reviewLifecycle.completed"),
      );
    },
  });

  if (!canRead) {
    return <PerformanceAccessState />;
  }

  if (isLoading && !overview) {
    return <PerformanceSkeleton />;
  }

  if (overview && !hasFeature("performance")) {
    return <PerformanceFeatureState />;
  }

  if (reviewsQuery.isError && isFeatureUnavailableError(reviewsQuery.error)) {
    return <PerformanceFeatureState />;
  }

  if (reviewsQuery.isError && isForbiddenError(reviewsQuery.error)) {
    return <PerformanceAccessState />;
  }

  function clearFilters() {
    setSearchInput("");
    setEmployeeId("");
    setDepartmentId("");
    setStatusFilter("all");
    setYear(PERFORMANCE_ALL_YEARS);
    setPage(1);
  }

  function openCreate() {
    setEditingReview(null);
    setActionError(null);
    setFormOpen(true);
  }

  function openEdit(review: PerformanceReview) {
    setDetailReviewId(null);
    setActionError(null);
    setEditingReview(review);
    setFormOpen(true);
  }

  function openDelete(review: PerformanceReview) {
    setDetailReviewId(null);
    setActionError(null);
    setDeleteTarget(review);
  }

  function openLifecycle(review: PerformanceReview, action: LifecycleAction) {
    setDetailReviewId(null);
    setActionError(null);
    setLifecycleTarget({ action, review });
  }

  function handleFormOpenChange(open: boolean) {
    setFormOpen(open);
    if (!open) {
      setEditingReview(null);
    }
  }

  function handleEditFromDetail(review: PerformanceReview) {
    openEdit(review);
  }

  function handleDeleteFromDetail(review: PerformanceReview) {
    openDelete(review);
  }

  function handleSubmitFromDetail(review: PerformanceReview) {
    openLifecycle(review, "submit");
  }

  function handleCompleteFromDetail(review: PerformanceReview) {
    openLifecycle(review, "complete");
  }

  async function handleDelete() {
    if (!deleteTarget) {
      return;
    }
    setActionError(null);
    try {
      await deleteMutation.mutateAsync(deleteTarget);
    } catch (error) {
      const message = resolvePerformanceError(error, t);
      setActionError({
        title: t("reviewLifecycle.deleteErrorTitle"),
        message,
      });
      toast.error(message);
      throw error;
    }
  }

  async function handleLifecycleConfirm() {
    const target = lifecycleTarget;
    if (!target) {
      return;
    }
    setActionError(null);
    try {
      await lifecycleMutation.mutateAsync(target);
    } catch (error) {
      const message = resolvePerformanceError(error, t);
      setActionError({
        title:
          target.action === "submit"
            ? t("reviewLifecycle.submitErrorTitle")
            : t("reviewLifecycle.completeErrorTitle"),
        message,
      });
      toast.error(message);
      throw error;
    }
  }

  const rows = reviewsQuery.data?.data ?? [];
  const meta = reviewsQuery.data?.meta;
  const employeeOptions = employeesQuery.data?.data ?? [];
  const departmentOptions = departmentsQuery.data?.data ?? [];

  const columns: DataTableColumn<PerformanceReview>[] = [
    {
      id: "employee",
      header: t("reviews.columns.employee"),
      cell: (review) => (
        <div className="min-w-0 space-y-0.5">
          <button
            type="button"
            onClick={() => setDetailReviewId(review.id)}
            className="max-w-[15rem] truncate text-left text-sm font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {review.employee.fullName}
          </button>
          <p className="truncate text-xs tabular-nums text-muted-foreground">
            {review.employee.employeeCode}
            {review.employee.department
              ? ` · ${review.employee.department.name}`
              : ""}
          </p>
        </div>
      ),
    },
    {
      id: "cycle",
      header: t("reviews.columns.cycle"),
      cell: (review) => (
        <div className="min-w-0 space-y-0.5">
          <p className="max-w-[15rem] truncate text-sm font-medium text-foreground">
            {review.cycleName}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {review.reviewer?.name ?? t("placeholders.notSet")}
          </p>
        </div>
      ),
    },
    {
      id: "period",
      header: t("reviews.columns.period"),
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
      header: t("reviews.columns.rating"),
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
      header: t("reviews.columns.status"),
      cell: (review) => (
        <Badge variant={REVIEW_STATUS_BADGE[review.status]}>
          {t(REVIEW_STATUS_KEYS[review.status])}
        </Badge>
      ),
    },
    {
      id: "feedback",
      header: t("reviews.columns.feedback"),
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
      header: t("reviews.columns.updated"),
      hideOnMobile: true,
      cell: (review) => (
        <span className="whitespace-nowrap text-sm text-muted-foreground">
          {formatDate(review.updatedAt, locale)}
        </span>
      ),
    },
    {
      id: "actions",
      header: t("reviews.columns.actions"),
      headerClassName: "text-right",
      className: "text-right",
      cell: (review) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setDetailReviewId(review.id)}
            aria-label={t("reviews.rowActions.view", {
              name: review.employee.fullName,
            })}
          >
            <Eye aria-hidden="true" />
          </Button>
          {canManage && review.status === "DRAFT" ? (
            <>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => openEdit(review)}
                aria-label={t("reviews.rowActions.edit", {
                  name: review.employee.fullName,
                })}
              >
                <Pencil aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => openLifecycle(review, "submit")}
                aria-label={t("reviews.rowActions.submit", {
                  name: review.employee.fullName,
                })}
              >
                <Send aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                className="text-danger-strong hover:bg-danger-subtle"
                onClick={() => openDelete(review)}
                aria-label={t("reviews.rowActions.delete", {
                  name: review.employee.fullName,
                })}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            </>
          ) : null}
          {canManage && review.status === "SUBMITTED" ? (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => openLifecycle(review, "complete")}
              aria-label={t("reviews.rowActions.complete", {
                name: review.employee.fullName,
              })}
            >
              <CheckCheck aria-hidden="true" />
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  const emptyState = hasFilters ? (
    <EmptyState
      icon={Target}
      title={t("reviews.noMatchesTitle")}
      description={t("reviews.noMatchesDescription")}
      action={
        <Button variant="outline" onClick={clearFilters}>
          <X aria-hidden="true" />
          {t("reviews.clearFilters")}
        </Button>
      }
    />
  ) : (
    <EmptyState
      icon={Target}
      title={t("reviews.emptyTitle")}
      description={t("reviews.emptyDescription")}
      action={
        canManage ? (
          <Button onClick={openCreate}>
            <Plus aria-hidden="true" />
            {t("reviews.add")}
          </Button>
        ) : undefined
      }
    />
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t("reviewsHeader.eyebrow")}
        title={t("reviewsHeader.title")}
        description={t("reviewsHeader.description")}
        actions={
          canManage ? (
            <Button onClick={openCreate}>
              <Plus aria-hidden="true" />
              {t("reviews.add")}
            </Button>
          ) : undefined
        }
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
              placeholder={t("reviews.searchPlaceholder")}
              ariaLabel={t("reviews.searchLabel")}
            />
            {hasFilters ? (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <X aria-hidden="true" />
                {t("reviews.clearFilters")}
              </Button>
            ) : null}
          </div>

          <div
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"
            role="group"
            aria-label={t("reviews.filtersLabel")}
          >
            {canReadEmployees ? (
              <FormField
                htmlFor="review-filter-employee"
                label={t("reviews.employeeLabel")}
              >
                <Select
                  value={employeeId || ALL_VALUE}
                  onValueChange={(value) => {
                    setEmployeeId(value === ALL_VALUE ? "" : value);
                    setPage(1);
                  }}
                >
                  <SelectTrigger
                    id="review-filter-employee"
                    aria-label={t("reviews.employeeLabel")}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_VALUE}>
                      {t("reviews.allEmployees")}
                    </SelectItem>
                    {employeeOptions.map((employee) => (
                      <SelectItem key={employee.id} value={employee.id}>
                        {employee.fullName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
            ) : null}

            {canReadDepartments ? (
              <FormField
                htmlFor="review-filter-department"
                label={t("reviews.departmentLabel")}
              >
                <Select
                  value={departmentId || ALL_VALUE}
                  onValueChange={(value) => {
                    setDepartmentId(value === ALL_VALUE ? "" : value);
                    setPage(1);
                  }}
                >
                  <SelectTrigger
                    id="review-filter-department"
                    aria-label={t("reviews.departmentLabel")}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_VALUE}>
                      {t("reviews.allDepartments")}
                    </SelectItem>
                    {departmentOptions.map((department) => (
                      <SelectItem key={department.id} value={department.id}>
                        {department.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
            ) : null}

            <FormField htmlFor="review-filter-status" label={t("reviews.statusLabel")}>
              <Select
                value={statusFilter}
                onValueChange={(value) => {
                  if (isReviewStatusFilter(value)) {
                    setStatusFilter(value);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger
                  id="review-filter-status"
                  aria-label={t("reviews.statusLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REVIEW_STATUS_FILTER_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {value === "all"
                        ? t("reviews.allStatuses")
                        : t(REVIEW_STATUS_KEYS[value])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField htmlFor="review-filter-year" label={t("reviews.yearLabel")}>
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
                  id="review-filter-year"
                  aria-label={t("reviews.yearLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={PERFORMANCE_ALL_YEARS}>
                    {t("reviews.allYears")}
                  </SelectItem>
                  {years.map((value) => (
                    <SelectItem key={value} value={String(value)}>
                      {formatNumber(value, locale, { useGrouping: false })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField htmlFor="review-filter-sort-by" label={t("reviews.sortByLabel")}>
              <Select
                value={sortBy}
                onValueChange={(value) => {
                  if (isReviewSortBy(value)) {
                    setSortBy(value);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger
                  id="review-filter-sort-by"
                  aria-label={t("reviews.sortByLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REVIEW_SORT_BY_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(REVIEW_SORT_KEYS[value])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField
              htmlFor="review-filter-sort-order"
              label={t("reviews.sortOrderLabel")}
            >
              <Select
                value={sortOrder}
                onValueChange={(value) => {
                  if (value === "asc" || value === "desc") {
                    setSortOrder(value);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger
                  id="review-filter-sort-order"
                  aria-label={t("reviews.sortOrderLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="asc">{t("reviews.order.ascending")}</SelectItem>
                  <SelectItem value="desc">
                    {t("reviews.order.descending")}
                  </SelectItem>
                </SelectContent>
              </Select>
            </FormField>
          </div>
        </CardContent>
      </Card>

      {actionError ? (
        <Alert tone="danger">
          <AlertTitle>{actionError.title}</AlertTitle>
          <AlertDescription>{actionError.message}</AlertDescription>
        </Alert>
      ) : null}

      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(review) => review.id}
        isLoading={reviewsQuery.isLoading}
        caption={t("reviews.caption")}
        errorState={
          reviewsQuery.isError ? (
            <ErrorState
              title={t("reviews.errorTitle")}
              description={
                reviewsQuery.error
                  ? resolvePerformanceError(reviewsQuery.error, t)
                  : t("errors.generic")
              }
              onRetry={() => void reviewsQuery.refetch()}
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
              disabled={reviewsQuery.isFetching}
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
        canManage={canManage}
        onEdit={canManage ? handleEditFromDetail : undefined}
        onDelete={canManage ? handleDeleteFromDetail : undefined}
        onSubmit={canManage ? handleSubmitFromDetail : undefined}
        onComplete={canManage ? handleCompleteFromDetail : undefined}
      />

      {canManage ? (
        <ReviewFormSheet
          open={formOpen}
          onOpenChange={handleFormOpenChange}
          review={editingReview}
          onSaved={() => setPage(1)}
        />
      ) : null}

      {canManage ? (
        <ConfirmDialog
          open={deleteTarget !== null}
          onOpenChange={(open) => {
            if (!open) {
              setDeleteTarget(null);
            }
          }}
          title={t("reviewLifecycle.deleteTitle", {
            name: deleteTarget?.employee.fullName ?? "",
          })}
          description={t("reviewLifecycle.deleteDescription", {
            name: deleteTarget?.employee.fullName ?? "",
          })}
          confirmLabel={t("reviewLifecycle.deleteConfirm")}
          cancelLabel={tCommon("cancel")}
          workingLabel={t("reviewLifecycle.deleteWorking")}
          onConfirm={handleDelete}
        />
      ) : null}

      {canManage ? (
        <ConfirmDialog
          open={lifecycleTarget !== null}
          onOpenChange={(open) => {
            if (!open) {
              setLifecycleTarget(null);
            }
          }}
          title={
            lifecycleTarget?.action === "submit"
              ? t("reviewLifecycle.submitTitle", {
                  name: lifecycleTarget.review.employee.fullName,
                })
              : t("reviewLifecycle.completeTitle", {
                  name: lifecycleTarget?.review.employee.fullName ?? "",
                })
          }
          description={
            lifecycleTarget?.action === "submit"
              ? t("reviewLifecycle.submitDescription", {
                  name: lifecycleTarget.review.employee.fullName,
                })
              : t("reviewLifecycle.completeDescription", {
                  name: lifecycleTarget?.review.employee.fullName ?? "",
                })
          }
          confirmLabel={
            lifecycleTarget?.action === "submit"
              ? t("reviewLifecycle.submitConfirm")
              : t("reviewLifecycle.completeConfirm")
          }
          cancelLabel={tCommon("cancel")}
          workingLabel={
            lifecycleTarget?.action === "submit"
              ? t("reviewLifecycle.submitWorking")
              : t("reviewLifecycle.completeWorking")
          }
          tone="default"
          onConfirm={handleLifecycleConfirm}
        />
      ) : null}
    </div>
  );
}
