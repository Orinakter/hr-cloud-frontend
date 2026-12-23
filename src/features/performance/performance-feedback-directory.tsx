"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, MessageSquare, Pencil, Plus, Trash2, X } from "lucide-react";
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
import { Pagination } from "@/components/shared/pagination";
import { getDepartments } from "@/lib/api/departments";
import { getEmployees } from "@/lib/api/employees";
import { isFeatureUnavailableError, isForbiddenError } from "@/lib/api/errors";
import { deleteFeedback, getFeedbackList, type FeedbackListQuery } from "@/lib/api/performance";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { formatDate } from "@/lib/utils/format";
import type { Feedback, SortOrder } from "@/types/api";
import {
  FEEDBACK_SORT_BY_VALUES,
  FEEDBACK_SORT_KEYS,
  FEEDBACK_TYPE_BADGE,
  FEEDBACK_TYPE_FILTER_VALUES,
  FEEDBACK_TYPE_KEYS,
  isFeedbackSortBy,
  isFeedbackTypeFilter,
  REVIEW_DEPARTMENT_OPTIONS_QUERY,
  REVIEW_EMPLOYEE_OPTIONS_QUERY,
  type FeedbackSortBy,
  type FeedbackTypeFilter,
} from "./performance-config";
import { resolvePerformanceError } from "./performance-errors";
import {
  PerformanceAccessState,
  PerformanceFeatureState,
  PerformanceSkeleton,
} from "./performance-states";
import { FeedbackDetailSheet } from "./feedback-detail-sheet";
import { FeedbackFormSheet } from "./feedback-form-sheet";
import {
  buildFeedbackListQuery,
  getFeedbackInvalidationKeys,
  hasFeedbackFilters,
} from "./feedback-utils";

const ALL_VALUE = "__all__";

export function PerformanceFeedbackDirectory() {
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

  const [employeeId, setEmployeeId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [typeFilter, setTypeFilter] = useState<FeedbackTypeFilter>("all");
  const [sortBy, setSortBy] = useState<FeedbackSortBy>("createdAt");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  const [page, setPage] = useState(1);
  const [detailFeedbackId, setDetailFeedbackId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingFeedback, setEditingFeedback] = useState<Feedback | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Feedback | null>(null);
  const [actionError, setActionError] = useState<{
    title: string;
    message: string;
  } | null>(null);

  const hasFilters = hasFeedbackFilters({
    employeeId,
    departmentId,
    type: typeFilter,
  });

  const queryParams = useMemo<FeedbackListQuery>(
    () =>
      buildFeedbackListQuery({
        page,
        employeeId,
        departmentId,
        type: typeFilter,
        sortBy,
        sortOrder,
      }),
    [departmentId, employeeId, page, sortBy, sortOrder, typeFilter],
  );

  const feedbackQuery = useQuery({
    queryKey: queryKeys.performance.feedback(queryParams),
    queryFn: () => getFeedbackList(queryParams),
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
    mutationFn: (feedback: Feedback) => deleteFeedback(feedback.id),
    onSuccess: async (_result, feedback) => {
      setActionError(null);
      const keys = getFeedbackInvalidationKeys({ feedbackId: feedback.id });
      await Promise.all(
        keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
      toast.success(t("feedbackLifecycle.deleted"));
      if (detailFeedbackId === feedback.id) {
        setDetailFeedbackId(null);
      }
      if (page > 1 && (feedbackQuery.data?.data.length ?? 0) <= 1) {
        setPage(page - 1);
      }
    },
  });

  const header = {
    eyebrow: t("feedbackHeader.eyebrow"),
    title: t("feedbackHeader.title"),
    description: t("feedbackHeader.description"),
  };

  if (!canRead) {
    return (
      <PerformanceAccessState
        header={header}
        title={t("feedback.accessTitle")}
        description={t("feedback.accessDescription")}
      />
    );
  }

  if (isLoading && !overview) {
    return <PerformanceSkeleton header={header} loadingLabel={t("feedback.loading")} />;
  }

  if (overview && !hasFeature("performance")) {
    return <PerformanceFeatureState header={header} />;
  }

  if (feedbackQuery.isError && isFeatureUnavailableError(feedbackQuery.error)) {
    return <PerformanceFeatureState header={header} />;
  }

  if (feedbackQuery.isError && isForbiddenError(feedbackQuery.error)) {
    return (
      <PerformanceAccessState
        header={header}
        title={t("feedback.accessTitle")}
        description={t("feedback.accessDescription")}
      />
    );
  }

  function clearFilters() {
    setEmployeeId("");
    setDepartmentId("");
    setTypeFilter("all");
    setPage(1);
  }

  function openCreate() {
    setEditingFeedback(null);
    setActionError(null);
    setFormOpen(true);
  }

  function openEdit(feedback: Feedback) {
    setDetailFeedbackId(null);
    setActionError(null);
    setEditingFeedback(feedback);
    setFormOpen(true);
  }

  function openDelete(feedback: Feedback) {
    setDetailFeedbackId(null);
    setActionError(null);
    setDeleteTarget(feedback);
  }

  function handleFormOpenChange(open: boolean) {
    setFormOpen(open);
    if (!open) {
      setEditingFeedback(null);
    }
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
        title: t("feedbackLifecycle.deleteErrorTitle"),
        message,
      });
      toast.error(message);
      throw error;
    }
  }

  const rows = feedbackQuery.data?.data ?? [];
  const meta = feedbackQuery.data?.meta;
  const employeeOptions = employeesQuery.data?.data ?? [];
  const departmentOptions = departmentsQuery.data?.data ?? [];

  const columns: DataTableColumn<Feedback>[] = [
    {
      id: "employee",
      header: t("feedback.columns.employee"),
      cell: (feedback) => (
        <div className="min-w-0 space-y-0.5">
          <p className="max-w-[12rem] truncate text-sm font-semibold text-foreground">
            {feedback.employee.fullName}
          </p>
          <p className="truncate text-xs tabular-nums text-muted-foreground">
            {feedback.employee.employeeCode}
            {feedback.employee.department
              ? ` · ${feedback.employee.department.name}`
              : ""}
          </p>
        </div>
      ),
    },
    {
      id: "type",
      header: t("feedback.columns.type"),
      cell: (feedback) => (
        <Badge variant={FEEDBACK_TYPE_BADGE[feedback.type]}>
          {t(FEEDBACK_TYPE_KEYS[feedback.type])}
        </Badge>
      ),
    },
    {
      id: "content",
      header: t("feedback.columns.content"),
      cell: (feedback) => (
        <button
          type="button"
          onClick={() => setDetailFeedbackId(feedback.id)}
          className="line-clamp-2 max-w-[18rem] text-left text-sm text-foreground underline-offset-4 hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {feedback.content}
        </button>
      ),
    },
    {
      id: "review",
      header: t("feedback.columns.review"),
      hideOnMobile: true,
      cell: (feedback) => (
        <span className="max-w-[12rem] truncate text-sm text-muted-foreground">
          {feedback.review?.cycleName ?? t("feedbackDetail.reviewNotLinked")}
        </span>
      ),
    },
    {
      id: "author",
      header: t("feedback.columns.author"),
      hideOnMobile: true,
      cell: (feedback) => (
        <div className="min-w-0 space-y-0.5">
          <p className="max-w-[10rem] truncate text-sm font-medium text-foreground">
            {feedback.author.name}
          </p>
          <p className="max-w-[10rem] truncate text-xs text-muted-foreground">
            {feedback.author.email}
          </p>
        </div>
      ),
    },
    {
      id: "createdAt",
      header: t("feedback.columns.createdAt"),
      hideOnMobile: true,
      cell: (feedback) => (
        <span className="whitespace-nowrap text-sm text-muted-foreground">
          {formatDate(feedback.createdAt, locale)}
        </span>
      ),
    },
    {
      id: "actions",
      header: t("feedback.columns.actions"),
      headerClassName: "text-right",
      className: "text-right",
      cell: (feedback) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setDetailFeedbackId(feedback.id)}
            aria-label={t("feedback.rowActions.view", {
              name: feedback.employee.fullName,
            })}
          >
            <Eye aria-hidden="true" />
          </Button>
          {canManage ? (
            <>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => openEdit(feedback)}
                aria-label={t("feedback.rowActions.edit", {
                  name: feedback.employee.fullName,
                })}
              >
                <Pencil aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                className="text-danger-strong hover:bg-danger-subtle"
                onClick={() => openDelete(feedback)}
                aria-label={t("feedback.rowActions.delete", {
                  name: feedback.employee.fullName,
                })}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            </>
          ) : null}
        </div>
      ),
    },
  ];

  const emptyState = hasFilters ? (
    <EmptyState
      icon={MessageSquare}
      title={t("feedback.noMatchesTitle")}
      description={t("feedback.noMatchesDescription")}
      action={
        <Button variant="outline" onClick={clearFilters}>
          <X aria-hidden="true" />
          {t("feedback.clearFilters")}
        </Button>
      }
    />
  ) : (
    <EmptyState
      icon={MessageSquare}
      title={t("feedback.emptyTitle")}
      description={t("feedback.emptyDescription")}
      action={
        canManage ? (
          <Button onClick={openCreate}>
            <Plus aria-hidden="true" />
            {t("feedback.add")}
          </Button>
        ) : undefined
      }
    />
  );

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardContent className="flex flex-col gap-4 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {hasFilters ? (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <X aria-hidden="true" />
                {t("feedback.clearFilters")}
              </Button>
            ) : (
              <span />
            )}
            {canManage ? (
              <Button size="sm" onClick={openCreate}>
                <Plus aria-hidden="true" />
                {t("feedback.add")}
              </Button>
            ) : null}
          </div>

          <div
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
            role="group"
            aria-label={t("feedback.filtersLabel")}
          >
            {canReadEmployees ? (
              <FormField htmlFor="feedback-filter-employee" label={t("feedback.employeeLabel")}>
                <Select
                  value={employeeId || ALL_VALUE}
                  onValueChange={(value) => {
                    setEmployeeId(value === ALL_VALUE ? "" : value);
                    setPage(1);
                  }}
                >
                  <SelectTrigger
                    id="feedback-filter-employee"
                    aria-label={t("feedback.employeeLabel")}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_VALUE}>
                      {t("feedback.allEmployees")}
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
                htmlFor="feedback-filter-department"
                label={t("feedback.departmentLabel")}
              >
                <Select
                  value={departmentId || ALL_VALUE}
                  onValueChange={(value) => {
                    setDepartmentId(value === ALL_VALUE ? "" : value);
                    setPage(1);
                  }}
                >
                  <SelectTrigger
                    id="feedback-filter-department"
                    aria-label={t("feedback.departmentLabel")}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_VALUE}>
                      {t("feedback.allDepartments")}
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

            <FormField htmlFor="feedback-filter-type" label={t("feedback.typeLabel")}>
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
                  id="feedback-filter-type"
                  aria-label={t("feedback.typeLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FEEDBACK_TYPE_FILTER_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {value === "all"
                        ? t("feedback.allTypes")
                        : t(FEEDBACK_TYPE_KEYS[value])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField htmlFor="feedback-filter-sort-by" label={t("feedback.sortByLabel")}>
              <Select
                value={sortBy}
                onValueChange={(value) => {
                  if (isFeedbackSortBy(value)) {
                    setSortBy(value);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger
                  id="feedback-filter-sort-by"
                  aria-label={t("feedback.sortByLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FEEDBACK_SORT_BY_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(FEEDBACK_SORT_KEYS[value])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField
              htmlFor="feedback-filter-sort-order"
              label={t("feedback.sortOrderLabel")}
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
                  id="feedback-filter-sort-order"
                  aria-label={t("feedback.sortOrderLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="asc">{t("feedback.order.ascending")}</SelectItem>
                  <SelectItem value="desc">{t("feedback.order.descending")}</SelectItem>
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
        getRowKey={(feedback) => feedback.id}
        isLoading={feedbackQuery.isLoading}
        caption={t("feedback.caption")}
        errorState={
          feedbackQuery.isError ? (
            <ErrorState
              title={t("feedback.errorTitle")}
              description={
                feedbackQuery.error
                  ? resolvePerformanceError(feedbackQuery.error, t)
                  : t("errors.generic")
              }
              onRetry={() => void feedbackQuery.refetch()}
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
              disabled={feedbackQuery.isFetching}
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
        canManage={canManage}
        onEdit={canManage ? openEdit : undefined}
        onDelete={canManage ? openDelete : undefined}
      />

      {canManage ? (
        <FeedbackFormSheet
          open={formOpen}
          onOpenChange={handleFormOpenChange}
          feedback={editingFeedback}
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
          title={t("feedbackLifecycle.deleteTitle", {
            name: deleteTarget?.employee.fullName ?? "",
          })}
          description={t("feedbackLifecycle.deleteDescription", {
            name: deleteTarget?.employee.fullName ?? "",
          })}
          confirmLabel={t("feedbackLifecycle.deleteConfirm")}
          cancelLabel={tCommon("cancel")}
          workingLabel={t("feedbackLifecycle.deleteWorking")}
          onConfirm={handleDelete}
        />
      ) : null}
    </div>
  );
}
