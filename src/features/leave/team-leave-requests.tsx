"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, Eye, Filter, X, XCircle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { FormField } from "@/components/shared/form-field";
import { Pagination } from "@/components/shared/pagination";
import { getEmployees } from "@/lib/api/employees";
import { getLeaveRequests, getLeaveTypes } from "@/lib/api/leave";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { formatDate, formatDateOnly, formatNumber } from "@/lib/utils/format";
import type { LeaveRequest } from "@/types/api";
import {
  LEAVE_REQUEST_SORT_BY_VALUES,
  LEAVE_REQUEST_SORT_KEYS,
  LEAVE_STATUS_FILTER_VALUES,
  LEAVE_STATUS_KEYS,
  isLeaveRequestSortBy,
  isLeaveStatusFilter,
} from "./leave-config";
import { LeaveCancelDialog } from "./leave-cancel-dialog";
import { resolveLeaveError } from "./leave-errors";
import { LeaveRequestDetailSheet } from "./leave-request-detail-sheet";
import { LeaveStatusBadge } from "./leave-status-badge";
import {
  EMPTY_TEAM_LEAVE_REQUEST_FILTERS,
  LEAVE_EMPLOYEE_OPTIONS_QUERY,
  LEAVE_TYPE_OPTIONS_QUERY,
  buildTeamLeaveRequestsQuery,
  canUserCancelRequest,
  hasTeamLeaveRequestFilters,
  type TeamLeaveRequestFilters,
} from "./leave-utils";

const ALL_VALUE = "all";

function isTeamFilterDraftDirty(filters: TeamLeaveRequestFilters): boolean {
  return (
    hasTeamLeaveRequestFilters(filters) ||
    filters.sortBy !== EMPTY_TEAM_LEAVE_REQUEST_FILTERS.sortBy ||
    filters.sortOrder !== EMPTY_TEAM_LEAVE_REQUEST_FILTERS.sortOrder
  );
}

export function TeamLeaveRequestsSection() {
  const t = useTranslations("leave");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const { can, user } = useAuth();
  const canApply = can(PERMISSIONS.LEAVE_APPLY);
  const canRead = can(PERMISSIONS.LEAVE_READ);
  const canManage = can(PERMISSIONS.LEAVE_MANAGE);
  const canReadEmployees = can(PERMISSIONS.EMPLOYEE_READ);
  const canReadLeaveTypes = can(PERMISSIONS.LEAVE_TYPE_READ);

  const [draft, setDraft] = useState<TeamLeaveRequestFilters>(
    EMPTY_TEAM_LEAVE_REQUEST_FILTERS,
  );
  const [applied, setApplied] = useState<TeamLeaveRequestFilters>(
    EMPTY_TEAM_LEAVE_REQUEST_FILTERS,
  );
  const [filterError, setFilterError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<LeaveRequest | null>(null);

  const hasFilters = hasTeamLeaveRequestFilters(applied);
  const showClear = hasFilters || isTeamFilterDraftDirty(draft);

  const queryParams = useMemo(
    () => buildTeamLeaveRequestsQuery(page, applied),
    [applied, page],
  );

  const leaveTypesQuery = useQuery({
    queryKey: queryKeys.leave.types(LEAVE_TYPE_OPTIONS_QUERY),
    queryFn: () => getLeaveTypes({ ...LEAVE_TYPE_OPTIONS_QUERY }),
    enabled: canReadLeaveTypes,
    retry: false,
    staleTime: 60_000,
  });

  const employeesQuery = useQuery({
    queryKey: queryKeys.employees.list(LEAVE_EMPLOYEE_OPTIONS_QUERY),
    queryFn: () => getEmployees({ ...LEAVE_EMPLOYEE_OPTIONS_QUERY }),
    enabled: canReadEmployees,
    retry: false,
    staleTime: 60_000,
  });

  const requestsQuery = useQuery({
    queryKey: queryKeys.leave.requests(queryParams),
    queryFn: () => getLeaveRequests(queryParams),
    retry: false,
    staleTime: 30_000,
  });

  const leaveTypes = leaveTypesQuery.data?.data ?? [];
  const employees = employeesQuery.data?.data ?? [];
  const rows = requestsQuery.data?.data ?? [];
  const meta = requestsQuery.data?.meta;

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const from = draft.from.trim();
    const to = draft.to.trim();
    if (from && to && to < from) {
      setFilterError(t("filters.dateRangeInvalid"));
      return;
    }
    setFilterError(null);
    setApplied({
      status: draft.status,
      leaveTypeId: draft.leaveTypeId.trim(),
      employeeId: draft.employeeId.trim(),
      from,
      to,
      sortBy: draft.sortBy,
      sortOrder: draft.sortOrder,
    });
    setPage(1);
  }

  function clearFilters() {
    setDraft(EMPTY_TEAM_LEAVE_REQUEST_FILTERS);
    setApplied(EMPTY_TEAM_LEAVE_REQUEST_FILTERS);
    setFilterError(null);
    setPage(1);
  }

  const columns: DataTableColumn<LeaveRequest>[] = [
    {
      id: "employee",
      header: t("columns.employee"),
      cell: (request) => (
        <div className="min-w-0 max-w-xs">
          <p className="truncate text-sm font-semibold text-foreground">
            {request.employee.fullName}
          </p>
          <p className="truncate text-xs text-muted-foreground tabular-nums">
            {request.employee.employeeCode}
            {request.employee.department
              ? ` · ${request.employee.department.name}`
              : ""}
          </p>
        </div>
      ),
    },
    {
      id: "leaveType",
      header: t("columns.leaveType"),
      cell: (request) => (
        <div className="min-w-0 max-w-xs">
          <p className="truncate text-sm font-medium text-foreground">
            {request.leaveType.name}
          </p>
          <Badge variant="outline" className="mt-1 font-semibold">
            {request.leaveType.code}
          </Badge>
        </div>
      ),
    },
    {
      id: "dates",
      header: t("columns.dates"),
      cell: (request) => (
        <span className="whitespace-nowrap text-sm text-foreground tabular-nums">
          {t("columns.range", {
            start: formatDateOnly(request.startDate, locale),
            end: formatDateOnly(request.endDate, locale),
          })}
        </span>
      ),
    },
    {
      id: "days",
      header: t("columns.days"),
      cell: (request) => (
        <span className="whitespace-nowrap text-sm font-semibold text-foreground tabular-nums">
          {t("columns.daysValue", {
            days: formatNumber(request.totalDays, locale),
          })}
        </span>
      ),
    },
    {
      id: "status",
      header: t("columns.status"),
      cell: (request) => <LeaveStatusBadge status={request.status} />,
    },
    {
      id: "submitted",
      header: t("columns.submitted"),
      hideOnMobile: true,
      cell: (request) => (
        <span className="whitespace-nowrap text-sm text-muted-foreground tabular-nums">
          {formatDate(request.createdAt, locale)}
        </span>
      ),
    },
    {
      id: "actions",
      header: t("columns.actions"),
      headerClassName: "text-right",
      className: "text-right",
      cell: (request) => {
        const canCancel =
          canApply &&
          canUserCancelRequest(request, {
            employeeId: user?.employeeId ?? null,
            canApply,
            canManage,
          });
        if (!canRead && !canCancel) {
          return (
            <span className="text-sm text-muted-foreground" aria-hidden="true">
              -
            </span>
          );
        }
        return (
          <div className="flex items-center justify-end gap-1">
            {canRead ? (
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => setDetailId(request.id)}
                aria-label={t("rowActions.view", {
                  name: request.employee.fullName,
                })}
              >
                <Eye aria-hidden="true" />
              </Button>
            ) : null}
            {canCancel ? (
              <Button
                variant="ghost"
                size="icon-sm"
                className="text-danger-strong hover:bg-danger-subtle"
                onClick={() => setCancelTarget(request)}
                aria-label={t("rowActions.cancel", {
                  name: request.employee.fullName,
                })}
              >
                <XCircle aria-hidden="true" />
              </Button>
            ) : null}
          </div>
        );
      },
    },
  ];

  const emptyState = hasFilters ? (
    <EmptyState
      icon={CalendarDays}
      title={t("team.noMatchesTitle")}
      description={t("team.noMatchesDescription")}
      action={
        <Button variant="outline" onClick={clearFilters}>
          <X aria-hidden="true" />
          {t("filters.clear")}
        </Button>
      }
    />
  ) : (
    <EmptyState
      icon={CalendarDays}
      title={t("team.emptyTitle")}
      description={t("team.emptyDescription")}
    />
  );

  return (
    <section aria-labelledby="team-leave-title" className="flex flex-col gap-4">
      <div>
        <h2
          id="team-leave-title"
          className="font-display text-lg font-semibold tracking-tight text-foreground"
        >
          {t("team.title")}
        </h2>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          {t("team.description")}
        </p>
      </div>

      <Card>
        <CardContent className="p-4 sm:p-5">
          <form
            noValidate
            onSubmit={applyFilters}
            aria-label={t("filters.label")}
            className="flex flex-col gap-4"
          >
            <div
              className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
              role="group"
              aria-label={t("filters.label")}
            >
              <FormField htmlFor="team-leave-status" label={t("filters.statusLabel")}>
                <Select
                  value={draft.status}
                  onValueChange={(value) => {
                    if (isLeaveStatusFilter(value)) {
                      setDraft((previous) => ({ ...previous, status: value }));
                    }
                  }}
                >
                  <SelectTrigger id="team-leave-status" aria-label={t("filters.statusLabel")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {LEAVE_STATUS_FILTER_VALUES.map((value) => (
                      <SelectItem key={value} value={value}>
                        {value === "all"
                          ? t("filters.statusAll")
                          : t(LEAVE_STATUS_KEYS[value])}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField htmlFor="team-leave-type" label={t("filters.leaveTypeLabel")}>
                <Select
                  value={draft.leaveTypeId || ALL_VALUE}
                  onValueChange={(value) =>
                    setDraft((previous) => ({
                      ...previous,
                      leaveTypeId: value === ALL_VALUE ? "" : value,
                    }))
                  }
                >
                  <SelectTrigger id="team-leave-type" aria-label={t("filters.leaveTypeLabel")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_VALUE}>{t("filters.leaveTypeAll")}</SelectItem>
                    {leaveTypes.map((leaveType) => (
                      <SelectItem key={leaveType.id} value={leaveType.id}>
                        {leaveType.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              {canReadEmployees ? (
                <FormField htmlFor="team-leave-employee" label={t("filters.employeeLabel")}>
                  <Select
                    value={draft.employeeId || ALL_VALUE}
                    onValueChange={(value) =>
                      setDraft((previous) => ({
                        ...previous,
                        employeeId: value === ALL_VALUE ? "" : value,
                      }))
                    }
                  >
                    <SelectTrigger
                      id="team-leave-employee"
                      aria-label={t("filters.employeeLabel")}
                    >
                      <SelectValue placeholder={t("filters.employeePlaceholder")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL_VALUE}>{t("filters.employeeAll")}</SelectItem>
                      {employees.map((employee) => (
                        <SelectItem key={employee.id} value={employee.id}>
                          {employee.fullName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
              ) : null}

              <FormField htmlFor="team-leave-from" label={t("filters.fromLabel")}>
                <Input
                  id="team-leave-from"
                  type="date"
                  value={draft.from}
                  onChange={(event) => {
                    setFilterError(null);
                    setDraft((previous) => ({
                      ...previous,
                      from: event.target.value,
                    }));
                  }}
                />
              </FormField>

              <FormField htmlFor="team-leave-to" label={t("filters.toLabel")}>
                <Input
                  id="team-leave-to"
                  type="date"
                  min={draft.from || undefined}
                  value={draft.to}
                  onChange={(event) => {
                    setFilterError(null);
                    setDraft((previous) => ({
                      ...previous,
                      to: event.target.value,
                    }));
                  }}
                />
              </FormField>

              <FormField htmlFor="team-leave-sort-by" label={t("filters.sortByLabel")}>
                <Select
                  value={draft.sortBy}
                  onValueChange={(value) => {
                    if (isLeaveRequestSortBy(value)) {
                      setDraft((previous) => ({ ...previous, sortBy: value }));
                    }
                  }}
                >
                  <SelectTrigger id="team-leave-sort-by" aria-label={t("filters.sortByLabel")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {LEAVE_REQUEST_SORT_BY_VALUES.map((value) => (
                      <SelectItem key={value} value={value}>
                        {t(LEAVE_REQUEST_SORT_KEYS[value])}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField htmlFor="team-leave-sort-order" label={t("filters.sortOrderLabel")}>
                <Select
                  value={draft.sortOrder}
                  onValueChange={(value) => {
                    if (value === "asc" || value === "desc") {
                      setDraft((previous) => ({ ...previous, sortOrder: value }));
                    }
                  }}
                >
                  <SelectTrigger
                    id="team-leave-sort-order"
                    aria-label={t("filters.sortOrderLabel")}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="asc">{t("order.asc")}</SelectItem>
                    <SelectItem value="desc">{t("order.desc")}</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>
            </div>

            {filterError ? (
              <Alert tone="danger">
                <AlertDescription>{filterError}</AlertDescription>
              </Alert>
            ) : null}

            <div className="flex flex-wrap items-center justify-end gap-2">
              {showClear ? (
                <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
                  <X aria-hidden="true" />
                  {t("filters.clear")}
                </Button>
              ) : null}
              <Button type="submit" size="sm">
                <Filter aria-hidden="true" />
                {t("team.applyFilters")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(request) => request.id}
        isLoading={requestsQuery.isLoading}
        caption={t("team.caption")}
        errorState={
          requestsQuery.isError ? (
            <ErrorState
              title={t("errors.generic")}
              description={resolveLeaveError(requestsQuery.error, t, locale)}
              onRetry={() => void requestsQuery.refetch()}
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
              disabled={requestsQuery.isFetching}
            />
          ) : undefined
        }
      />

      {canRead ? (
        <LeaveRequestDetailSheet
          requestId={detailId}
          onOpenChange={(open) => {
            if (!open) {
              setDetailId(null);
            }
          }}
        />
      ) : null}

      <LeaveCancelDialog
        request={cancelTarget}
        onOpenChange={(open) => {
          if (!open) {
            setCancelTarget(null);
          }
        }}
        onCancelled={() => {
          if (page > 1 && rows.length <= 1) {
            setPage(page - 1);
          }
        }}
      />
    </section>
  );
}
