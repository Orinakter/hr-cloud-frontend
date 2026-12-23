"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Briefcase, Eye, Pencil, Plus, Trash2, X } from "lucide-react";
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
import { getDepartments, getDesignations } from "@/lib/api/departments";
import {
  isFeatureUnavailableError,
  isForbiddenError,
} from "@/lib/api/errors";
import { deleteJobOpening, getJobOpenings, type JobOpeningListQuery } from "@/lib/api/recruitment";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { formatDateOnly, formatNumber } from "@/lib/utils/format";
import type { JobOpening, SortOrder } from "@/types/api";
import {
  DEPARTMENT_OPTIONS_QUERY,
  DESIGNATION_OPTIONS_QUERY,
  EMPLOYMENT_TYPE_FILTER_VALUES,
  EMPLOYMENT_TYPE_KEYS,
  JOB_OPENING_SORT_BY_VALUES,
  JOB_OPENING_SORT_KEYS,
  JOB_STATUS_BADGE,
  JOB_STATUS_FILTER_VALUES,
  JOB_STATUS_KEYS,
  isEmploymentTypeFilter,
  isJobOpeningSortBy,
  isJobStatusFilter,
  type EmploymentTypeFilter,
  type JobOpeningSortBy,
  type JobStatusFilter,
} from "../recruitment-config";
import { resolveRecruitmentError } from "../recruitment-errors";
import { RecruitmentJobDetailSheet } from "./job-opening-detail-sheet";
import { JobOpeningFormSheet } from "./job-opening-form-sheet";
import { RecruitmentJobsAccessState, RecruitmentJobsFeatureState, RecruitmentJobsSkeleton } from "./job-opening-states";
import {
  buildJobOpeningListQuery,
  formatJobOpeningSalary,
  getJobOpeningInvalidationKeys,
  hasJobOpeningFilters,
} from "./job-opening-utils";

const ALL_VALUE = "__all__";

export function RecruitmentJobsDirectory() {
  const t = useTranslations("recruitment");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const { overview, hasFeature, isLoading } = useSubscription();

  const canRead = can(PERMISSIONS.RECRUITMENT_READ);
  const canManage = can(PERMISSIONS.RECRUITMENT_MANAGE);
  const featureEnabled = !isLoading && (!overview || hasFeature("recruitment"));
  const hasCoreHr = !overview || hasFeature("core_hr");
  const canLoadDepartments =
    canRead && featureEnabled && hasCoreHr && can(PERMISSIONS.DEPARTMENT_READ);
  const canLoadDesignations =
    canRead && featureEnabled && hasCoreHr && can(PERMISSIONS.DESIGNATION_READ);

  const [searchInput, setSearchInput] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [designationId, setDesignationId] = useState("");
  const [statusFilter, setStatusFilter] = useState<JobStatusFilter>("all");
  const [employmentTypeFilter, setEmploymentTypeFilter] =
    useState<EmploymentTypeFilter>("all");
  const [sortBy, setSortBy] = useState<JobOpeningSortBy>("createdAt");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<JobOpening | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<JobOpening | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [detailJobId, setDetailJobId] = useState<string | null>(null);

  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const committedSearch = searchInput.trim() === "" ? "" : debouncedSearch.trim();
  const hasFilters = hasJobOpeningFilters({
    search: searchInput,
    departmentId,
    designationId,
    statusFilter,
    employmentTypeFilter,
  });

  const queryParams = useMemo<JobOpeningListQuery>(
    () =>
      buildJobOpeningListQuery({
        page,
        search: committedSearch,
        departmentId,
        designationId,
        statusFilter,
        employmentTypeFilter,
        sortBy,
        sortOrder,
      }),
    [
      committedSearch,
      departmentId,
      designationId,
      employmentTypeFilter,
      page,
      sortBy,
      sortOrder,
      statusFilter,
    ],
  );

  const jobsQuery = useQuery({
    queryKey: queryKeys.recruitment.jobs(queryParams),
    queryFn: () => getJobOpenings(queryParams),
    enabled: canRead && featureEnabled,
    retry: false,
    staleTime: 30_000,
  });

  const departmentsQuery = useQuery({
    queryKey: queryKeys.departments.list(DEPARTMENT_OPTIONS_QUERY),
    queryFn: () => getDepartments({ ...DEPARTMENT_OPTIONS_QUERY }),
    enabled: canLoadDepartments,
    retry: false,
    staleTime: 60_000,
  });

  const designationsQuery = useQuery({
    queryKey: queryKeys.designations.list(DESIGNATION_OPTIONS_QUERY),
    queryFn: () => getDesignations({ ...DESIGNATION_OPTIONS_QUERY }),
    enabled: canLoadDesignations,
    retry: false,
    staleTime: 60_000,
  });

  const deleteMutation = useMutation({
    mutationFn: (job: JobOpening) => deleteJobOpening(job.id),
    onSuccess: async (_result, job) => {
      setDeleteError(null);
      await Promise.all(
        getJobOpeningInvalidationKeys().map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      );
      toast.success(t("delete.deleted"));
      if (detailJobId === job.id) {
        setDetailJobId(null);
      }
      if (page > 1 && (jobsQuery.data?.data.length ?? 0) <= 1) {
        setPage(page - 1);
      }
    },
  });

  if (!canRead) {
    return <RecruitmentJobsAccessState />;
  }

  if (isLoading && !overview) {
    return <RecruitmentJobsSkeleton />;
  }

  if (overview && !hasFeature("recruitment")) {
    return <RecruitmentJobsFeatureState />;
  }

  if (jobsQuery.isError && isFeatureUnavailableError(jobsQuery.error)) {
    return <RecruitmentJobsFeatureState />;
  }

  if (jobsQuery.isError && isForbiddenError(jobsQuery.error)) {
    return <RecruitmentJobsAccessState />;
  }

  function clearFilters() {
    setSearchInput("");
    setDepartmentId("");
    setDesignationId("");
    setStatusFilter("all");
    setEmploymentTypeFilter("all");
    setPage(1);
  }

  function openCreate() {
    setEditingJob(null);
    setDeleteError(null);
    setFormOpen(true);
  }

  function openEdit(job: JobOpening) {
    setDetailJobId(null);
    setDeleteError(null);
    setEditingJob(job);
    setFormOpen(true);
  }

  function openDelete(job: JobOpening) {
    setDeleteError(null);
    setDeleteTarget(job);
  }

  function handleFormOpenChange(open: boolean) {
    setFormOpen(open);
    if (!open) {
      setEditingJob(null);
    }
  }

  function handleEditFromDetail(job: JobOpening) {
    setDetailJobId(null);
    openEdit(job);
  }

  async function handleDelete() {
    if (!deleteTarget) {
      return;
    }
    setDeleteError(null);
    try {
      await deleteMutation.mutateAsync(deleteTarget);
    } catch (error) {
      const message = resolveRecruitmentError(error, t);
      setDeleteError(message);
      toast.error(message);
      throw error;
    }
  }

  const rows = jobsQuery.data?.data ?? [];
  const meta = jobsQuery.data?.meta;
  const departmentOptions = departmentsQuery.data?.data ?? [];
  const designationOptions = designationsQuery.data?.data ?? [];

  const columns: DataTableColumn<JobOpening>[] = [
    {
      id: "title",
      header: t("jobs.columns.title"),
      cell: (job) => (
        <button
          type="button"
          onClick={() => setDetailJobId(job.id)}
          className="max-w-[16rem] truncate text-left text-sm font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {job.title}
        </button>
      ),
    },
    {
      id: "department",
      header: t("jobs.columns.department"),
      hideOnMobile: true,
      cell: (job) => (
        <span className="text-sm text-muted-foreground">
          {job.department?.name ?? t("placeholders.notSet")}
        </span>
      ),
    },
    {
      id: "employmentType",
      header: t("jobs.columns.employmentType"),
      hideOnMobile: true,
      cell: (job) => (
        <span className="text-sm text-muted-foreground">
          {t(EMPLOYMENT_TYPE_KEYS[job.employmentType])}
        </span>
      ),
    },
    {
      id: "status",
      header: t("jobs.columns.status"),
      cell: (job) => (
        <Badge variant={JOB_STATUS_BADGE[job.status]}>
          {t(JOB_STATUS_KEYS[job.status])}
        </Badge>
      ),
    },
    {
      id: "vacancies",
      header: t("jobs.columns.vacancies"),
      cell: (job) => (
        <span className="whitespace-nowrap text-sm tabular-nums text-foreground">
          {formatNumber(job.vacancies, locale)}
        </span>
      ),
    },
    {
      id: "applicants",
      header: t("jobs.columns.applicants"),
      hideOnMobile: true,
      cell: (job) => (
        <span className="whitespace-nowrap text-sm tabular-nums text-muted-foreground">
          {formatNumber(job.applicantCount, locale)}
        </span>
      ),
    },
    {
      id: "closingDate",
      header: t("jobs.columns.closingDate"),
      hideOnMobile: true,
      cell: (job) => (
        <span className="whitespace-nowrap text-sm text-muted-foreground">
          {job.closingDate
            ? formatDateOnly(job.closingDate, locale)
            : t("placeholders.notSet")}
        </span>
      ),
    },
    {
      id: "salary",
      header: t("jobs.columns.salary"),
      hideOnMobile: true,
      cell: (job) => (
        <span className="whitespace-nowrap text-sm tabular-nums text-foreground">
          {formatJobOpeningSalary(job, locale, t)}
        </span>
      ),
    },
    {
      id: "actions",
      header: t("jobs.columns.actions"),
      headerClassName: "text-right",
      className: "text-right",
      cell: (job) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setDetailJobId(job.id)}
            aria-label={t("jobs.rowActions.view", { title: job.title })}
          >
            <Eye aria-hidden="true" />
          </Button>
          {canManage ? (
            <>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => openEdit(job)}
                aria-label={t("jobs.rowActions.edit", { title: job.title })}
              >
                <Pencil aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                className="text-danger-strong hover:bg-danger-subtle"
                onClick={() => openDelete(job)}
                aria-label={t("jobs.rowActions.delete", { title: job.title })}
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
      icon={Briefcase}
      title={t("jobs.noMatchesTitle")}
      description={t("jobs.noMatchesDescription")}
      action={
        <Button variant="outline" onClick={clearFilters}>
          <X aria-hidden="true" />
          {t("jobs.clearFilters")}
        </Button>
      }
    />
  ) : (
    <EmptyState
      icon={Briefcase}
      title={t("jobs.emptyTitle")}
      description={t("jobs.emptyDescription")}
      action={
        canManage ? (
          <Button onClick={openCreate}>
            <Plus aria-hidden="true" />
            {t("jobs.add")}
          </Button>
        ) : undefined
      }
    />
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t("header.eyebrow")}
        title={t("header.title")}
        description={t("header.description")}
        actions={
          canManage ? (
            <Button onClick={openCreate}>
              <Plus aria-hidden="true" />
              {t("jobs.add")}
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
              placeholder={t("jobs.searchPlaceholder")}
              ariaLabel={t("jobs.searchLabel")}
            />
            {hasFilters ? (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <X aria-hidden="true" />
                {t("jobs.clearFilters")}
              </Button>
            ) : null}
          </div>

          <div
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"
            role="group"
            aria-label={t("jobs.filtersLabel")}
          >
            <FormField htmlFor="recruitment-filter-department" label={t("jobs.departmentLabel")}>
              <Select
                value={departmentId || ALL_VALUE}
                onValueChange={(value) => {
                  setDepartmentId(value === ALL_VALUE ? "" : value);
                  setPage(1);
                }}
                disabled={!canLoadDepartments}
              >
                <SelectTrigger
                  id="recruitment-filter-department"
                  aria-label={t("jobs.departmentLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_VALUE}>{t("jobs.allDepartments")}</SelectItem>
                  {departmentOptions.map((department) => (
                    <SelectItem key={department.id} value={department.id}>
                      {department.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField htmlFor="recruitment-filter-designation" label={t("jobs.designationLabel")}>
              <Select
                value={designationId || ALL_VALUE}
                onValueChange={(value) => {
                  setDesignationId(value === ALL_VALUE ? "" : value);
                  setPage(1);
                }}
                disabled={!canLoadDesignations}
              >
                <SelectTrigger
                  id="recruitment-filter-designation"
                  aria-label={t("jobs.designationLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_VALUE}>{t("jobs.allDesignations")}</SelectItem>
                  {designationOptions.map((designation) => (
                    <SelectItem key={designation.id} value={designation.id}>
                      {designation.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField htmlFor="recruitment-filter-status" label={t("jobs.statusLabel")}>
              <Select
                value={statusFilter}
                onValueChange={(value) => {
                  if (isJobStatusFilter(value)) {
                    setStatusFilter(value);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger
                  id="recruitment-filter-status"
                  aria-label={t("jobs.statusLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {JOB_STATUS_FILTER_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {value === "all" ? t("jobs.allStatuses") : t(JOB_STATUS_KEYS[value])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField
              htmlFor="recruitment-filter-employment-type"
              label={t("jobs.employmentTypeLabel")}
            >
              <Select
                value={employmentTypeFilter}
                onValueChange={(value) => {
                  if (isEmploymentTypeFilter(value)) {
                    setEmploymentTypeFilter(value);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger
                  id="recruitment-filter-employment-type"
                  aria-label={t("jobs.employmentTypeLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {EMPLOYMENT_TYPE_FILTER_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {value === "all"
                        ? t("jobs.allEmploymentTypes")
                        : t(EMPLOYMENT_TYPE_KEYS[value])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField htmlFor="recruitment-filter-sort-by" label={t("jobs.sortByLabel")}>
              <Select
                value={sortBy}
                onValueChange={(value) => {
                  if (isJobOpeningSortBy(value)) {
                    setSortBy(value);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger
                  id="recruitment-filter-sort-by"
                  aria-label={t("jobs.sortByLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {JOB_OPENING_SORT_BY_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(JOB_OPENING_SORT_KEYS[value])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField htmlFor="recruitment-filter-sort-order" label={t("jobs.sortOrderLabel")}>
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
                  id="recruitment-filter-sort-order"
                  aria-label={t("jobs.sortOrderLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="asc">{t("jobs.order.ascending")}</SelectItem>
                  <SelectItem value="desc">{t("jobs.order.descending")}</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
          </div>
        </CardContent>
      </Card>

      {deleteError ? (
        <Alert tone="danger">
          <AlertTitle>{t("delete.conflictTitle")}</AlertTitle>
          <AlertDescription>{deleteError}</AlertDescription>
        </Alert>
      ) : null}

      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(job) => job.id}
        isLoading={jobsQuery.isLoading}
        caption={t("jobs.caption")}
        errorState={
          jobsQuery.isError ? (
            <ErrorState
              title={t("jobs.errorTitle")}
              description={
                jobsQuery.error
                  ? resolveRecruitmentError(jobsQuery.error, t)
                  : t("errors.generic")
              }
              onRetry={() => void jobsQuery.refetch()}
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
              disabled={jobsQuery.isFetching}
            />
          ) : undefined
        }
      />

      <RecruitmentJobDetailSheet
        jobId={detailJobId}
        onOpenChange={(open) => {
          if (!open) {
            setDetailJobId(null);
          }
        }}
        onEdit={canManage ? handleEditFromDetail : undefined}
        canManage={canManage}
      />

      {canManage ? (
        <JobOpeningFormSheet
          open={formOpen}
          onOpenChange={handleFormOpenChange}
          job={editingJob}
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
          title={t("delete.title", { title: deleteTarget?.title ?? "" })}
          description={t("delete.description", { title: deleteTarget?.title ?? "" })}
          confirmLabel={t("delete.confirm")}
          cancelLabel={tCommon("cancel")}
          workingLabel={t("delete.working")}
          onConfirm={handleDelete}
        />
      ) : null}
    </div>
  );
}
