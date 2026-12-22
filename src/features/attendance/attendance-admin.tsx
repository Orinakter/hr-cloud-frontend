"use client";

import { useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarX2, Pencil, Plus, ShieldAlert, Trash2, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Link } from "@/i18n/navigation";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { FormField, fieldDescribedBy } from "@/components/shared/form-field";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { FeatureLockedCard } from "@/features/dashboard/feature-locked-card";
import {
  deleteAttendanceRecord,
  getAttendance,
} from "@/lib/api/attendance";
import { getDepartments } from "@/lib/api/departments";
import { getEmployees } from "@/lib/api/employees";
import { isFeatureUnavailableError, isForbiddenError } from "@/lib/api/errors";
import { getShifts } from "@/lib/api/shifts-holidays";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import {
  formatDateOnly,
  formatMinutes,
  formatTime,
} from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import type { AttendanceRecord } from "@/types/api";
import {
  ATTENDANCE_DATE_MODE_VALUES,
  ATTENDANCE_STATUS_BADGE,
  ATTENDANCE_STATUS_KEYS,
  ATTENDANCE_STATUS_VALUES,
  isAttendanceDateMode,
  isAttendanceStatus,
  type AttendanceDateMode,
} from "./attendance-config";
import {
  ATTENDANCE_DEPARTMENT_OPTIONS_QUERY,
  ATTENDANCE_EMPLOYEE_OPTIONS_QUERY,
  ATTENDANCE_SHIFT_OPTIONS_QUERY,
  EMPTY_ATTENDANCE_RECORD_FILTERS,
  EMPTY_ATTENDANCE_RECORD_FORM_VALUES,
  attendanceRecordFiltersToFormValues,
  buildAttendanceListQuery,
  defaultAttendanceSummaryFilters,
  hasAttendanceRecordFilters,
  normalizeAttendanceRecordFilters,
  type AttendanceRecordFilters,
  type AttendanceSummaryFilters,
} from "./attendance-admin-utils";
import { resolveAttendanceError } from "./attendance-errors";
import { AttendanceInsights } from "./attendance-insights";
import { AttendanceRecordFormSheet } from "./attendance-record-form-sheet";
import {
  createAttendanceRecordFilterSchema,
  type AttendanceRecordFilterValues,
} from "./attendance-schemas";
import { AttendanceSummarySection } from "./attendance-summary-section";

const ALL_VALUE = "__all__";

const DATE_MODE_KEYS: Record<AttendanceDateMode, string> = {
  all: "directory.dateMode.all",
  date: "directory.dateMode.date",
  range: "directory.dateMode.range",
};

function AttendanceAdminSkeleton({ label }: { label: string }) {
  const t = useTranslations("attendance");
  return (
    <div className="flex flex-col gap-6" role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <PageHeader
        eyebrow={t("admin.header.eyebrow")}
        title={t("admin.header.title")}
        description={t("admin.header.description")}
      />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-24 w-full rounded-xl" />
        ))}
      </div>
      <Card>
        <CardContent className="space-y-3 p-4">
          <Skeleton className="h-10 w-full max-w-sm" />
          <div className="grid gap-3 sm:grid-cols-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        </CardContent>
      </Card>
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
        <div className="space-y-3 p-4">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="flex items-center gap-3">
              <Skeleton className="h-4 flex-1" />
              <Skeleton className="hidden h-4 w-24 sm:block" />
              <Skeleton className="h-4 w-12" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function AttendanceAdminAccessState() {
  const t = useTranslations("attendance");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t("admin.header.eyebrow")}
        title={t("access.adminTitle")}
        description={t("access.adminDescription")}
      />
      <Card>
        <EmptyState
          icon={ShieldAlert}
          title={t("access.adminTitle")}
          description={t("access.adminDescription")}
          action={
            <Button asChild variant="outline">
              <Link href="/dashboard">{t("access.action")}</Link>
            </Button>
          }
        />
      </Card>
    </div>
  );
}

function AttendanceAdminFeatureState() {
  const t = useTranslations("attendance");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t("admin.header.eyebrow")}
        title={t("admin.header.title")}
        description={t("admin.header.description")}
      />
      <FeatureLockedCard
        title={t("access.featureTitle")}
        description={t("access.featureDescription")}
        actionLabel={t("access.featureAction")}
        actionHref="/settings/subscription"
      />
    </div>
  );
}

function AttendanceAdminContent() {
  const t = useTranslations("attendance");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const canManage = can(PERMISSIONS.ATTENDANCE_MANAGE);
  const canReadDepartments = can(PERMISSIONS.DEPARTMENT_READ);
  const canReadEmployees = can(PERMISSIONS.EMPLOYEE_READ);
  const canReadShifts = can(PERMISSIONS.SHIFT_READ);

  const [summaryFilters, setSummaryFilters] = useState<AttendanceSummaryFilters>(() =>
    defaultAttendanceSummaryFilters(),
  );
  const [recordFilters, setRecordFilters] = useState<AttendanceRecordFilters>(
    EMPTY_ATTENDANCE_RECORD_FILTERS,
  );
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<AttendanceRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AttendanceRecord | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const departmentsQuery = useQuery({
    queryKey: queryKeys.departments.list(ATTENDANCE_DEPARTMENT_OPTIONS_QUERY),
    queryFn: () => getDepartments({ ...ATTENDANCE_DEPARTMENT_OPTIONS_QUERY }),
    enabled: canReadDepartments,
    retry: false,
    staleTime: 60_000,
  });

  const employeesQuery = useQuery({
    queryKey: queryKeys.employees.list(ATTENDANCE_EMPLOYEE_OPTIONS_QUERY),
    queryFn: () => getEmployees({ ...ATTENDANCE_EMPLOYEE_OPTIONS_QUERY }),
    enabled: canReadEmployees,
    retry: false,
    staleTime: 60_000,
  });

  const shiftsQuery = useQuery({
    queryKey: queryKeys.shifts.list(ATTENDANCE_SHIFT_OPTIONS_QUERY),
    queryFn: () => getShifts({ ...ATTENDANCE_SHIFT_OPTIONS_QUERY }),
    enabled: canReadShifts,
    retry: false,
    staleTime: 60_000,
  });

  const listParams = useMemo(
    () => buildAttendanceListQuery(page, recordFilters),
    [page, recordFilters],
  );

  const listQuery = useQuery({
    queryKey: queryKeys.attendance.list(listParams),
    queryFn: () => getAttendance(listParams),
    retry: false,
    staleTime: 30_000,
  });

  const filterSchema = useMemo(() => createAttendanceRecordFilterSchema(t), [t]);
  const {
    register,
    handleSubmit,
    control,
    reset,
    clearErrors,
    formState: { errors },
  } = useForm<AttendanceRecordFilterValues>({
    resolver: zodResolver(filterSchema),
    mode: "onSubmit",
    defaultValues: attendanceRecordFiltersToFormValues(recordFilters),
  });

  const dateMode = useWatch({ control, name: "dateMode" });
  const hasFilters = hasAttendanceRecordFilters(recordFilters);

  const onSubmit = handleSubmit((values) => {
    setRecordFilters(normalizeAttendanceRecordFilters(values));
    setPage(1);
    setDeleteError(null);
  });

  function clearRecordFilters() {
    reset(EMPTY_ATTENDANCE_RECORD_FORM_VALUES);
    setRecordFilters(EMPTY_ATTENDANCE_RECORD_FILTERS);
    setPage(1);
    setDeleteError(null);
  }

  const deleteMutation = useMutation({
    mutationFn: (record: AttendanceRecord) => deleteAttendanceRecord(record.id),
    onSuccess: async () => {
      setDeleteError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.attendance.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.analytics.attendanceAll }),
        queryClient.invalidateQueries({ queryKey: queryKeys.analytics.dashboard }),
      ]);
      toast.success(t("delete.deleted"));
      if (page > 1 && (listQuery.data?.data.length ?? 0) <= 1) {
        setPage(page - 1);
      }
    },
  });

  async function handleDelete() {
    if (!deleteTarget) {
      return;
    }
    setDeleteError(null);
    try {
      await deleteMutation.mutateAsync(deleteTarget);
    } catch (error) {
      const message = resolveAttendanceError(error, t);
      setDeleteError(message);
      toast.error(message);
      throw error;
    }
  }

  function openCreate() {
    setEditingRecord(null);
    setDeleteError(null);
    setFormOpen(true);
  }

  function openEdit(record: AttendanceRecord) {
    setEditingRecord(record);
    setDeleteError(null);
    setFormOpen(true);
  }

  function openDelete(record: AttendanceRecord) {
    setDeleteError(null);
    setDeleteTarget(record);
  }

  function handleFormOpenChange(open: boolean) {
    setFormOpen(open);
    if (!open) {
      setEditingRecord(null);
    }
  }

  if (listQuery.isError && isFeatureUnavailableError(listQuery.error)) {
    return <AttendanceAdminFeatureState />;
  }

  if (listQuery.isError && isForbiddenError(listQuery.error)) {
    return <AttendanceAdminAccessState />;
  }

  const rows = listQuery.data?.data ?? [];
  const meta = listQuery.data?.meta;
  const departments = departmentsQuery.data?.data ?? [];
  const employees = employeesQuery.data?.data ?? [];
  const shifts = shiftsQuery.data?.data ?? [];

  const optionsError =
    (canReadDepartments && departmentsQuery.isError) ||
    (canReadEmployees && employeesQuery.isError) ||
    (canReadShifts && shiftsQuery.isError);

  const columns: DataTableColumn<AttendanceRecord>[] = [
    {
      id: "employee",
      header: t("directory.columns.employee"),
      cell: (record) => (
        <div className="min-w-0 max-w-xs">
          <p className="truncate text-sm font-semibold text-foreground">
            {record.employee.fullName}
          </p>
          <p className="truncate text-xs text-muted-foreground tabular-nums">
            {record.employee.employeeCode} ·{" "}
            {record.employee.department?.name ?? t("directory.departmentFallback")}
          </p>
        </div>
      ),
    },
    {
      id: "date",
      header: t("directory.columns.date"),
      cell: (record) => (
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="whitespace-nowrap text-sm font-semibold text-foreground tabular-nums">
            {formatDateOnly(record.date, locale)}
          </span>
          {record.shift ? (
            <span className="whitespace-nowrap text-xs text-muted-foreground">
              {record.shift.name}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      id: "status",
      header: t("directory.columns.status"),
      cell: (record) => (
        <Badge variant={ATTENDANCE_STATUS_BADGE[record.status]}>
          {t(ATTENDANCE_STATUS_KEYS[record.status])}
        </Badge>
      ),
    },
    {
      id: "checkIn",
      header: t("directory.columns.checkIn"),
      hideOnMobile: true,
      cell: (record) => (
        <span
          className={cn(
            "whitespace-nowrap text-sm tabular-nums",
            record.checkInAt ? "text-foreground" : "text-muted-foreground",
          )}
        >
          {record.checkInAt
            ? formatTime(record.checkInAt, locale)
            : t("directory.notRecorded")}
        </span>
      ),
    },
    {
      id: "checkOut",
      header: t("directory.columns.checkOut"),
      hideOnMobile: true,
      cell: (record) => (
        <span
          className={cn(
            "whitespace-nowrap text-sm tabular-nums",
            record.checkOutAt ? "text-foreground" : "text-muted-foreground",
          )}
        >
          {record.checkOutAt
            ? formatTime(record.checkOutAt, locale)
            : t("directory.notRecorded")}
        </span>
      ),
    },
    {
      id: "worked",
      header: t("directory.columns.worked"),
      hideOnMobile: true,
      cell: (record) => (
        <span
          className={cn(
            "whitespace-nowrap text-sm tabular-nums",
            record.workedMinutes !== null ? "text-foreground" : "text-muted-foreground",
          )}
        >
          {record.workedMinutes !== null
            ? formatMinutes(record.workedMinutes)
            : t("directory.notAvailable")}
        </span>
      ),
    },
    {
      id: "late",
      header: t("directory.columns.late"),
      hideOnMobile: true,
      cell: (record) => (
        <span
          className={cn(
            "whitespace-nowrap text-sm tabular-nums",
            record.lateMinutes > 0
              ? "font-semibold text-warning-strong"
              : "text-muted-foreground",
          )}
        >
          {record.lateMinutes > 0
            ? formatMinutes(record.lateMinutes)
            : record.checkInAt
              ? t("directory.onTime")
              : t("directory.notAvailable")}
        </span>
      ),
    },
    {
      id: "actions",
      header: t("directory.columns.actions"),
      headerClassName: "text-right",
      className: "text-right",
      cell: (record) =>
        canManage ? (
          <div className="flex items-center justify-end gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => openEdit(record)}
              aria-label={t("directory.rowActions.edit", {
                name: record.employee.fullName,
                date: formatDateOnly(record.date, locale),
              })}
            >
              <Pencil aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-danger-strong hover:bg-danger-subtle"
              onClick={() => openDelete(record)}
              aria-label={t("directory.rowActions.delete", {
                name: record.employee.fullName,
                date: formatDateOnly(record.date, locale),
              })}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </div>
        ) : (
          <span className="text-sm text-muted-foreground" aria-hidden="true">
            -
          </span>
        ),
    },
  ];

  const emptyState = hasFilters ? (
    <EmptyState
      icon={CalendarX2}
      title={t("directory.noMatchesTitle")}
      description={t("directory.noMatchesDescription")}
      action={
        <Button variant="outline" onClick={clearRecordFilters}>
          <X aria-hidden="true" />
          {t("directory.clearFilters")}
        </Button>
      }
    />
  ) : (
    <EmptyState
      icon={CalendarX2}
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

  const dateModeError = errors.dateMode?.message;
  const dateError = errors.date?.message;
  const fromError = errors.from?.message;
  const toError = errors.to?.message;
  const statusError = errors.status?.message;
  const departmentError = errors.departmentId?.message;
  const employeeError = errors.employeeId?.message;
  const sortOrderError = errors.sortOrder?.message;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t("admin.header.eyebrow")}
        title={t("admin.header.title")}
        description={t("admin.header.description")}
        actions={
          canManage ? (
            <Button onClick={openCreate}>
              <Plus aria-hidden="true" />
              {t("directory.add")}
            </Button>
          ) : undefined
        }
      />

      <AttendanceSummarySection
        filters={summaryFilters}
        onApply={setSummaryFilters}
        departments={departments}
      />

      <AttendanceInsights filters={summaryFilters} />

      <section aria-labelledby="attendance-records-title" className="flex flex-col gap-4">
        <div>
          <h2
            id="attendance-records-title"
            className="font-display text-lg font-semibold tracking-tight text-foreground"
          >
            {t("directory.title")}
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {t("directory.description")}
          </p>
        </div>

        <Card>
          <CardContent className="p-4 sm:p-5">
            <form
              noValidate
              onSubmit={onSubmit}
              aria-label={t("directory.filtersLabel")}
              className="flex flex-col gap-4"
            >
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                <FormField
                  htmlFor="attendance-date-mode"
                  label={t("directory.dateModeLabel")}
                  error={dateModeError}
                >
                  <Controller
                    control={control}
                    name="dateMode"
                    render={({ field }) => (
                      <Select
                        value={field.value}
                        onValueChange={(value) => {
                          if (!isAttendanceDateMode(value)) {
                            return;
                          }
                          field.onChange(value);
                          clearErrors(["date", "from", "to"]);
                        }}
                      >
                        <SelectTrigger
                          id="attendance-date-mode"
                          aria-label={t("directory.dateModeLabel")}
                          aria-invalid={dateModeError ? true : undefined}
                          aria-describedby={fieldDescribedBy(
                            "attendance-date-mode",
                            dateModeError,
                          )}
                          onBlur={field.onBlur}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ATTENDANCE_DATE_MODE_VALUES.map((value) => (
                            <SelectItem key={value} value={value}>
                              {t(DATE_MODE_KEYS[value])}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </FormField>

                {dateMode === "date" ? (
                  <FormField
                    htmlFor="attendance-filter-date"
                    label={t("directory.dateLabel")}
                    error={dateError}
                  >
                    <Input
                      id="attendance-filter-date"
                      type="date"
                      aria-invalid={dateError ? true : undefined}
                      aria-describedby={fieldDescribedBy(
                        "attendance-filter-date",
                        dateError,
                      )}
                      {...register("date")}
                    />
                  </FormField>
                ) : null}

                {dateMode === "range" ? (
                  <>
                    <FormField
                      htmlFor="attendance-filter-from"
                      label={t("directory.fromLabel")}
                      error={fromError}
                    >
                      <Input
                        id="attendance-filter-from"
                        type="date"
                        aria-invalid={fromError ? true : undefined}
                        aria-describedby={fieldDescribedBy(
                          "attendance-filter-from",
                          fromError,
                        )}
                        {...register("from")}
                      />
                    </FormField>
                    <FormField
                      htmlFor="attendance-filter-to"
                      label={t("directory.toLabel")}
                      error={toError}
                    >
                      <Input
                        id="attendance-filter-to"
                        type="date"
                        aria-invalid={toError ? true : undefined}
                        aria-describedby={fieldDescribedBy(
                          "attendance-filter-to",
                          toError,
                        )}
                        {...register("to")}
                      />
                    </FormField>
                  </>
                ) : null}

                <FormField
                  htmlFor="attendance-filter-status"
                  label={t("directory.statusLabel")}
                  error={statusError}
                >
                  <Controller
                    control={control}
                    name="status"
                    render={({ field }) => (
                      <Select
                        value={field.value === "" ? ALL_VALUE : field.value}
                        onValueChange={(value) => {
                          if (value === ALL_VALUE) {
                            field.onChange("");
                            return;
                          }
                          if (isAttendanceStatus(value)) {
                            field.onChange(value);
                          }
                        }}
                      >
                        <SelectTrigger
                          id="attendance-filter-status"
                          aria-label={t("directory.statusLabel")}
                          aria-invalid={statusError ? true : undefined}
                          aria-describedby={fieldDescribedBy(
                            "attendance-filter-status",
                            statusError,
                          )}
                          onBlur={field.onBlur}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={ALL_VALUE}>
                            {t("directory.allStatuses")}
                          </SelectItem>
                          {ATTENDANCE_STATUS_VALUES.map((value) => (
                            <SelectItem key={value} value={value}>
                              {t(ATTENDANCE_STATUS_KEYS[value])}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </FormField>

                <FormField
                  htmlFor="attendance-filter-department"
                  label={t("directory.departmentLabel")}
                  error={departmentError}
                >
                  <Controller
                    control={control}
                    name="departmentId"
                    render={({ field }) => (
                      <Select
                        value={field.value === "" ? ALL_VALUE : field.value}
                        onValueChange={(value) => {
                          field.onChange(value === ALL_VALUE ? "" : value);
                        }}
                      >
                        <SelectTrigger
                          id="attendance-filter-department"
                          aria-label={t("directory.departmentLabel")}
                          aria-invalid={departmentError ? true : undefined}
                          aria-describedby={fieldDescribedBy(
                            "attendance-filter-department",
                            departmentError,
                          )}
                          onBlur={field.onBlur}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={ALL_VALUE}>
                            {t("directory.allDepartments")}
                          </SelectItem>
                          {departments.map((department) => (
                            <SelectItem key={department.id} value={department.id}>
                              {department.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </FormField>

                <FormField
                  htmlFor="attendance-filter-employee"
                  label={t("directory.employeeLabel")}
                  error={employeeError}
                >
                  <Controller
                    control={control}
                    name="employeeId"
                    render={({ field }) => (
                      <Select
                        value={field.value === "" ? ALL_VALUE : field.value}
                        onValueChange={(value) => {
                          field.onChange(value === ALL_VALUE ? "" : value);
                        }}
                      >
                        <SelectTrigger
                          id="attendance-filter-employee"
                          aria-label={t("directory.employeeLabel")}
                          aria-invalid={employeeError ? true : undefined}
                          aria-describedby={fieldDescribedBy(
                            "attendance-filter-employee",
                            employeeError,
                          )}
                          onBlur={field.onBlur}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={ALL_VALUE}>
                            {t("directory.allEmployees")}
                          </SelectItem>
                          {employees.map((employee) => (
                            <SelectItem key={employee.id} value={employee.id}>
                              {`${employee.fullName} (${employee.employeeCode})`}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </FormField>

                <FormField
                  htmlFor="attendance-filter-sort-order"
                  label={t("directory.sortOrderLabel")}
                  error={sortOrderError}
                >
                  <Controller
                    control={control}
                    name="sortOrder"
                    render={({ field }) => (
                      <Select
                        value={field.value}
                        onValueChange={(value) => {
                          if (value === "asc" || value === "desc") {
                            field.onChange(value);
                          }
                        }}
                      >
                        <SelectTrigger
                          id="attendance-filter-sort-order"
                          aria-label={t("directory.sortOrderLabel")}
                          aria-invalid={sortOrderError ? true : undefined}
                          aria-describedby={fieldDescribedBy(
                            "attendance-filter-sort-order",
                            sortOrderError,
                          )}
                          onBlur={field.onBlur}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="desc">
                            {t("directory.order.descending")}
                          </SelectItem>
                          <SelectItem value="asc">
                            {t("directory.order.ascending")}
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  />
                </FormField>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button type="submit" disabled={listQuery.isFetching}>
                  {t("directory.apply")}
                </Button>
                {hasFilters ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={clearRecordFilters}
                  >
                    <X aria-hidden="true" />
                    {t("directory.clearFilters")}
                  </Button>
                ) : null}
              </div>
            </form>
          </CardContent>
        </Card>

        {optionsError ? (
          <Alert tone="warning">
            <AlertDescription>{t("directory.optionsError")}</AlertDescription>
          </Alert>
        ) : null}

        {deleteError ? (
          <Alert tone="danger">
            <AlertTitle>{t("delete.conflictTitle")}</AlertTitle>
            <AlertDescription>{deleteError}</AlertDescription>
          </Alert>
        ) : null}

        <DataTable
          columns={columns}
          rows={rows}
          getRowKey={(record) => record.id}
          isLoading={listQuery.isLoading}
          caption={t("directory.caption")}
          errorState={
            listQuery.isError ? (
              <ErrorState
                title={t("directory.errorTitle")}
                description={
                  listQuery.error
                    ? resolveAttendanceError(listQuery.error, t)
                    : t("errors.generic")
                }
                onRetry={() => void listQuery.refetch()}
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
                disabled={listQuery.isFetching}
              />
            ) : undefined
          }
        />
      </section>

      {canManage ? (
        <AttendanceRecordFormSheet
          open={formOpen}
          onOpenChange={handleFormOpenChange}
          record={editingRecord}
          employees={employees}
          shifts={shifts}
          employeesLoading={employeesQuery.isLoading}
          employeesError={canReadEmployees && employeesQuery.isError}
          shiftsLoading={shiftsQuery.isLoading}
          shiftsError={canReadShifts && shiftsQuery.isError}
          canLoadShifts={canReadShifts}
          onSaved={() => {
            setDeleteError(null);
            if (!editingRecord) {
              setPage(1);
            }
          }}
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
          title={t("delete.title")}
          description={t("delete.description", {
            name: deleteTarget?.employee.fullName ?? "",
            date: deleteTarget ? formatDateOnly(deleteTarget.date, locale) : "",
          })}
          confirmLabel={t("delete.confirm")}
          cancelLabel={tCommon("cancel")}
          workingLabel={t("delete.working")}
          onConfirm={handleDelete}
        />
      ) : null}
    </div>
  );
}

export function AttendanceAdmin() {
  const t = useTranslations("attendance");
  const { can } = useAuth();
  const { overview, hasFeature, isLoading } = useSubscription();

  if (!can(PERMISSIONS.ATTENDANCE_READ) && !can(PERMISSIONS.ATTENDANCE_MANAGE)) {
    return <AttendanceAdminAccessState />;
  }

  if (isLoading && !overview) {
    return <AttendanceAdminSkeleton label={t("admin.loading")} />;
  }

  if (overview && !hasFeature("attendance")) {
    return <AttendanceAdminFeatureState />;
  }

  return <AttendanceAdminContent />;
}
