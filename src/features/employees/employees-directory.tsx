"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, Pencil, Plus, ShieldAlert, Trash2, Users, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Link } from "@/i18n/navigation";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { FormField } from "@/components/shared/form-field";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { SearchInput } from "@/components/shared/search-input";
import { getDepartments } from "@/lib/api/departments";
import { deleteEmployee, getEmployees, type EmployeeListQuery } from "@/lib/api/employees";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { formatDateOnly } from "@/lib/utils/format";
import type { Employee, EmploymentStatus, EmploymentType, SortOrder } from "@/types/api";
import { FeatureLockedCard } from "@/features/dashboard/feature-locked-card";
import {
  DEPARTMENT_OPTIONS_QUERY,
  EMPLOYEE_PAGE_SIZE,
  EMPLOYEE_SORT_BY_VALUES,
  EMPLOYEE_SORT_KEYS,
  EMPLOYMENT_STATUSES,
  EMPLOYMENT_STATUS_BADGE,
  EMPLOYMENT_STATUS_KEYS,
  EMPLOYMENT_TYPES,
  EMPLOYMENT_TYPE_KEYS,
  isEmployeeSortBy,
  isEmploymentStatus,
  isEmploymentType,
  type EmployeeSortBy,
} from "./employee-config";
import { resolveEmployeeError } from "./employee-errors";
import { EmployeeFormSheet } from "./employee-form-sheet";
import { employeeDisplayName } from "./employee-utils";

const ALL_VALUE = "__all__";

function DirectorySkeleton({ label }: { label: string }) {
  const t = useTranslations("employees.directory");
  const tCommon = useTranslations("common");
  return (
    <div className="flex flex-col gap-6" role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <PageHeader title={t("title")} description={t("description")} eyebrow={t("eyebrow")} />
      <Card>
        <CardContent className="space-y-3 p-4">
          <Skeleton className="h-10 w-full max-w-sm" />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }, (_, index) => (
              <Skeleton key={index} className="h-10 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
        <div className="space-y-3 p-4">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="flex items-center gap-3">
              <Skeleton className="size-8 shrink-0 rounded-full" />
              <Skeleton className="h-4 flex-1" />
              <Skeleton className="hidden h-4 w-24 sm:block" />
            </div>
          ))}
        </div>
        <span className="sr-only">{tCommon("loading")}</span>
      </div>
    </div>
  );
}

function DirectoryAccessState() {
  const t = useTranslations("employees");
  const tCommon = useTranslations("common");
  const { can } = useAuth();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("access.title")} description={t("access.description")} />
      <Card>
        <EmptyState
          icon={ShieldAlert}
          title={t("access.title")}
          description={t("access.description")}
          action={
            <>
              {can(PERMISSIONS.EMPLOYEE_SELF) ? (
                <Button asChild>
                  <Link href="/employees/me">{t("access.selfAction")}</Link>
                </Button>
              ) : null}
              <Button asChild variant="outline">
                <Link href="/dashboard">{tCommon("goHome")}</Link>
              </Button>
            </>
          }
        />
      </Card>
    </div>
  );
}

function DirectoryContent() {
  const t = useTranslations("employees");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const { overview, hasFeature } = useSubscription();
  const canManage = can(PERMISSIONS.EMPLOYEE_MANAGE);
  const canReadDepartments = can(PERMISSIONS.DEPARTMENT_READ);

  const [searchInput, setSearchInput] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [employmentStatus, setEmploymentStatus] = useState<EmploymentStatus | "">("");
  const [employmentType, setEmploymentType] = useState<EmploymentType | "">("");
  const [sortBy, setSortBy] = useState<EmployeeSortBy>("createdAt");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Employee | null>(null);

  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const committedSearch = searchInput.trim() === "" ? "" : debouncedSearch.trim();
  const hasFilters =
    searchInput.trim().length > 0 ||
    departmentId !== "" ||
    employmentStatus !== "" ||
    employmentType !== "";

  const departmentsEnabled =
    canReadDepartments && (!overview || hasFeature("core_hr"));
  const departmentsQuery = useQuery({
    queryKey: queryKeys.departments.list(DEPARTMENT_OPTIONS_QUERY),
    queryFn: () => getDepartments({ ...DEPARTMENT_OPTIONS_QUERY }),
    enabled: departmentsEnabled,
    retry: false,
    staleTime: 60_000,
  });

  const queryParams = useMemo<EmployeeListQuery>(
    () => ({
      page,
      limit: EMPLOYEE_PAGE_SIZE,
      ...(committedSearch ? { search: committedSearch } : {}),
      ...(departmentId ? { departmentId } : {}),
      ...(employmentStatus ? { employmentStatus } : {}),
      ...(employmentType ? { employmentType } : {}),
      sortBy,
      sortOrder,
    }),
    [committedSearch, departmentId, employmentStatus, employmentType, page, sortBy, sortOrder],
  );

  const employeesQuery = useQuery({
    queryKey: queryKeys.employees.list(queryParams),
    queryFn: () => getEmployees(queryParams),
    retry: false,
    staleTime: 30_000,
  });

  const deleteMutation = useMutation({
    mutationFn: (employee: Employee) => deleteEmployee(employee.id),
    onSuccess: async (_result, employee) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.employees.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.departments.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.subscription }),
        queryClient.invalidateQueries({ queryKey: queryKeys.analytics.dashboard }),
      ]);
      toast.success(t("detail.deleted", { name: employeeDisplayName(employee) }));
      if (page > 1 && (employeesQuery.data?.data.length ?? 0) <= 1) {
        setPage(page - 1);
      }
    },
  });

  async function handleDelete() {
    if (!deleteTarget) {
      return;
    }
    try {
      await deleteMutation.mutateAsync(deleteTarget);
    } catch (error) {
      toast.error(resolveEmployeeError(error, t));
      throw error;
    }
  }

  function clearFilters() {
    setSearchInput("");
    setDepartmentId("");
    setEmploymentStatus("");
    setEmploymentType("");
    setPage(1);
  }

  function openCreate() {
    setEditingEmployee(null);
    setFormOpen(true);
  }

  function openEdit(employee: Employee) {
    setEditingEmployee(employee);
    setFormOpen(true);
  }

  function handleFormOpenChange(open: boolean) {
    setFormOpen(open);
    if (!open) {
      setEditingEmployee(null);
    }
  }

  const rows = employeesQuery.data?.data ?? [];
  const meta = employeesQuery.data?.meta;
  const departmentOptions = departmentsQuery.data?.data ?? [];

  const columns: DataTableColumn<Employee>[] = [
    {
      id: "employee",
      header: t("directory.columns.employee"),
      cell: (employee) => (
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={employee.fullName} size="sm" />
          <div className="min-w-0">
            <Link
              href={`/employees/${employee.id}`}
              className="block truncate text-sm font-semibold text-foreground outline-none hover:text-primary focus-visible:underline"
            >
              {employee.fullName}
            </Link>
            <p className="truncate text-xs text-muted-foreground">
              {employee.email || employee.employeeCode}
            </p>
          </div>
        </div>
      ),
    },
    {
      id: "employeeCode",
      header: t("directory.columns.code"),
      hideOnMobile: true,
      cell: (employee) => (
        <span className="text-sm text-muted-foreground tabular-nums">{employee.employeeCode}</span>
      ),
    },
    {
      id: "department",
      header: t("directory.columns.department"),
      hideOnMobile: true,
      cell: (employee) => (
        <span className="text-sm text-foreground">
          {employee.department?.name ?? t("placeholders.notSet")}
        </span>
      ),
    },
    {
      id: "designation",
      header: t("directory.columns.designation"),
      hideOnMobile: true,
      cell: (employee) => (
        <span className="text-sm text-foreground">
          {employee.designation?.title ?? t("placeholders.notSet")}
        </span>
      ),
    },
    {
      id: "status",
      header: t("directory.columns.status"),
      cell: (employee) => (
        <Badge variant={EMPLOYMENT_STATUS_BADGE[employee.employmentStatus]}>
          {t(EMPLOYMENT_STATUS_KEYS[employee.employmentStatus])}
        </Badge>
      ),
    },
    {
      id: "employmentType",
      header: t("directory.columns.type"),
      hideOnMobile: true,
      cell: (employee) => (
        <span className="text-sm text-muted-foreground">
          {t(EMPLOYMENT_TYPE_KEYS[employee.employmentType])}
        </span>
      ),
    },
    {
      id: "dateOfJoining",
      header: t("directory.columns.joiningDate"),
      hideOnMobile: true,
      cell: (employee) => (
        <span className="whitespace-nowrap text-sm text-muted-foreground">
          {formatDateOnly(employee.dateOfJoining, locale)}
        </span>
      ),
    },
    {
      id: "actions",
      header: t("directory.columns.actions"),
      headerClassName: "text-right",
      className: "text-right",
      cell: (employee) => (
        <div className="flex items-center justify-end gap-1">
          <Button asChild variant="ghost" size="icon-sm">
            <Link
              href={`/employees/${employee.id}`}
              aria-label={t("directory.rowActions.view", { name: employee.fullName })}
            >
              <Eye aria-hidden="true" />
            </Link>
          </Button>
          {canManage ? (
            <>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => openEdit(employee)}
                aria-label={t("directory.rowActions.edit", { name: employee.fullName })}
              >
                <Pencil aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                className="text-danger-strong hover:bg-danger-subtle"
                onClick={() => setDeleteTarget(employee)}
                aria-label={t("directory.rowActions.delete", { name: employee.fullName })}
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
      icon={Users}
      title={t("directory.noMatchesTitle")}
      description={t("directory.noMatchesDescription")}
      action={
        <Button variant="outline" onClick={clearFilters}>
          <X aria-hidden="true" />
          {t("directory.clearFilters")}
        </Button>
      }
    />
  ) : (
    <EmptyState
      icon={Users}
      title={t("directory.emptyTitle")}
      description={t("directory.emptyDescription")}
      action={
        canManage ? (
          <Button onClick={openCreate}>
            <Plus aria-hidden="true" />
            {t("directory.add")}
          </Button>
        ) : undefined
      }
    />
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("directory.title")}
        description={t("directory.description")}
        eyebrow={t("directory.eyebrow")}
        actions={
          canManage ? (
            <Button onClick={openCreate}>
              <Plus aria-hidden="true" />
              {t("directory.add")}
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
              placeholder={t("directory.searchPlaceholder")}
              ariaLabel={t("directory.searchLabel")}
            />
            {hasFilters ? (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <X aria-hidden="true" />
                {t("directory.clearFilters")}
              </Button>
            ) : null}
          </div>
          <div
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
            role="group"
            aria-label={t("directory.filtersLabel")}
          >
            <FormField htmlFor="employees-filter-department" label={t("directory.departmentLabel")}>
              <Select
                value={departmentId || ALL_VALUE}
                onValueChange={(value) => {
                  setDepartmentId(value === ALL_VALUE ? "" : value);
                  setPage(1);
                }}
              >
                <SelectTrigger id="employees-filter-department">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_VALUE}>{t("directory.allDepartments")}</SelectItem>
                  {departmentOptions.map((department) => (
                    <SelectItem key={department.id} value={department.id}>
                      {department.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField htmlFor="employees-filter-status" label={t("directory.statusLabel")}>
              <Select
                value={employmentStatus || ALL_VALUE}
                onValueChange={(value) => {
                  setEmploymentStatus(isEmploymentStatus(value) ? value : "");
                  setPage(1);
                }}
              >
                <SelectTrigger id="employees-filter-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_VALUE}>{t("directory.allStatuses")}</SelectItem>
                  {EMPLOYMENT_STATUSES.map((status) => (
                    <SelectItem key={status} value={status}>
                      {t(EMPLOYMENT_STATUS_KEYS[status])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField htmlFor="employees-filter-type" label={t("directory.typeLabel")}>
              <Select
                value={employmentType || ALL_VALUE}
                onValueChange={(value) => {
                  setEmploymentType(isEmploymentType(value) ? value : "");
                  setPage(1);
                }}
              >
                <SelectTrigger id="employees-filter-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_VALUE}>{t("directory.allTypes")}</SelectItem>
                  {EMPLOYMENT_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>
                      {t(EMPLOYMENT_TYPE_KEYS[type])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField htmlFor="employees-filter-sort-by" label={t("directory.sortByLabel")}>
              <Select
                value={sortBy}
                onValueChange={(value) => {
                  if (isEmployeeSortBy(value)) {
                    setSortBy(value);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger id="employees-filter-sort-by">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {EMPLOYEE_SORT_BY_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(EMPLOYEE_SORT_KEYS[value])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField htmlFor="employees-filter-sort-order" label={t("directory.sortOrderLabel")}>
              <Select
                value={sortOrder}
                onValueChange={(value) => {
                  if (value === "asc" || value === "desc") {
                    setSortOrder(value);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger id="employees-filter-sort-order">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="asc">{t("directory.order.ascending")}</SelectItem>
                  <SelectItem value="desc">{t("directory.order.descending")}</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
          </div>
        </CardContent>
      </Card>

      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(employee) => employee.id}
        isLoading={employeesQuery.isLoading}
        caption={t("directory.caption")}
        errorState={
          employeesQuery.isError ? (
            <ErrorState
              title={t("directory.errorTitle")}
              description={
                employeesQuery.error
                  ? resolveEmployeeError(employeesQuery.error, t)
                  : t("errors.generic")
              }
              onRetry={() => void employeesQuery.refetch()}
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
              disabled={employeesQuery.isFetching}
            />
          ) : undefined
        }
      />

      {canManage ? (
        <EmployeeFormSheet
          open={formOpen}
          onOpenChange={handleFormOpenChange}
          employee={editingEmployee}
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
          title={t("detail.deleteTitle", {
            name: deleteTarget ? employeeDisplayName(deleteTarget) : "",
          })}
          description={t("detail.deleteDescription", {
            name: deleteTarget ? employeeDisplayName(deleteTarget) : "",
          })}
          confirmLabel={t("detail.delete")}
          cancelLabel={tCommon("cancel")}
          workingLabel={t("detail.deleteWorking")}
          onConfirm={handleDelete}
        />
      ) : null}
    </div>
  );
}

export function EmployeesDirectory() {
  const t = useTranslations("employees");
  const { can } = useAuth();
  const { overview, hasFeature, isLoading } = useSubscription();

  if (!can(PERMISSIONS.EMPLOYEE_READ)) {
    return <DirectoryAccessState />;
  }

  if (isLoading && !overview) {
    return <DirectorySkeleton label={t("directory.loading")} />;
  }

  if (overview && !hasFeature("core_hr")) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t("directory.title")} description={t("directory.description")} />
        <FeatureLockedCard
          title={t("access.featureTitle")}
          description={t("access.featureDescription")}
          actionLabel={t("access.featureAction")}
          actionHref="/settings/subscription"
        />
      </div>
    );
  }

  return <DirectoryContent />;
}
