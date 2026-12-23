"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, Eye, Plus, X, XCircle } from "lucide-react";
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
import { ErrorState } from "@/components/shared/error-state";
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { FormField } from "@/components/shared/form-field";
import { Pagination } from "@/components/shared/pagination";
import { getLeaveTypes, getMyLeaveRequests } from "@/lib/api/leave";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { formatDate, formatDateOnly, formatNumber } from "@/lib/utils/format";
import type { LeaveRequest, SortOrder } from "@/types/api";
import { ApplyLeaveSheet } from "./apply-leave-sheet";
import {
  LEAVE_REQUEST_SORT_BY_VALUES,
  LEAVE_REQUEST_SORT_KEYS,
  LEAVE_STATUS_FILTER_VALUES,
  LEAVE_STATUS_KEYS,
  isLeaveRequestSortBy,
  isLeaveStatusFilter,
  type LeaveRequestSortBy,
  type LeaveStatusFilter,
} from "./leave-config";
import { LeaveCancelDialog } from "./leave-cancel-dialog";
import { resolveLeaveError } from "./leave-errors";
import { LeaveRequestDetailSheet } from "./leave-request-detail-sheet";
import { LeaveStatusBadge } from "./leave-status-badge";
import {
  LEAVE_TYPE_OPTIONS_QUERY,
  buildMyLeaveRequestsQuery,
  canUserCancelRequest,
  hasMyLeaveRequestFilters,
} from "./leave-utils";
import { MyLeaveBalances } from "./my-leave-balances";

const ALL_VALUE = "all";

export function MyLeaveSection() {
  const t = useTranslations("leave");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const { can, user } = useAuth();
  const canSelf = can(PERMISSIONS.LEAVE_SELF);
  const canApply = can(PERMISSIONS.LEAVE_APPLY);
  const canRead = can(PERMISSIONS.LEAVE_READ);
  const canManage = can(PERMISSIONS.LEAVE_MANAGE);

  const [statusFilter, setStatusFilter] = useState<LeaveStatusFilter>("all");
  const [leaveTypeFilter, setLeaveTypeFilter] = useState<string>(ALL_VALUE);
  const [sortBy, setSortBy] = useState<LeaveRequestSortBy>("createdAt");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  const [page, setPage] = useState(1);
  const [applyOpen, setApplyOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<LeaveRequest | null>(null);

  const leaveTypeId = leaveTypeFilter === ALL_VALUE ? "" : leaveTypeFilter;

  const filters = useMemo(
    () => ({
      status: statusFilter,
      leaveTypeId,
      sortBy,
      sortOrder,
    }),
    [leaveTypeId, sortBy, sortOrder, statusFilter],
  );
  const hasFilters = hasMyLeaveRequestFilters(filters);

  const queryParams = useMemo(
    () => buildMyLeaveRequestsQuery(page, filters),
    [filters, page],
  );

  const leaveTypesQuery = useQuery({
    queryKey: queryKeys.leave.types(LEAVE_TYPE_OPTIONS_QUERY),
    queryFn: () => getLeaveTypes({ ...LEAVE_TYPE_OPTIONS_QUERY }),
    enabled: canSelf,
    retry: false,
    staleTime: 60_000,
  });

  const requestsQuery = useQuery({
    queryKey: queryKeys.leave.myRequests(queryParams),
    queryFn: () => getMyLeaveRequests(queryParams),
    enabled: canSelf,
    retry: false,
    staleTime: 30_000,
  });

  const leaveTypes = leaveTypesQuery.data?.data ?? [];
  const rows = requestsQuery.data?.data ?? [];
  const meta = requestsQuery.data?.meta;

  function clearFilters() {
    setStatusFilter("all");
    setLeaveTypeFilter(ALL_VALUE);
    setSortBy("createdAt");
    setSortOrder("desc");
    setPage(1);
  }

  const columns: DataTableColumn<LeaveRequest>[] = [
    {
      id: "leaveType",
      header: t("columns.leaveType"),
      cell: (request) => (
        <div className="min-w-0 max-w-xs">
          <p className="truncate text-sm font-semibold text-foreground">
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
      title={t("my.noMatchesTitle")}
      description={t("my.noMatchesDescription")}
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
      title={t("my.emptyTitle")}
      description={t("my.emptyDescription")}
      action={
        canApply ? (
          <Button onClick={() => setApplyOpen(true)}>
            <Plus aria-hidden="true" />
            {t("my.apply")}
          </Button>
        ) : undefined
      }
    />
  );

  return (
    <section aria-labelledby="my-leave-title" className="flex flex-col gap-6">
      <div>
        <h2
          id="my-leave-title"
          className="font-display text-lg font-semibold tracking-tight text-foreground"
        >
          {t("my.title")}
        </h2>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          {t("my.description")}
        </p>
      </div>

      {canSelf ? <MyLeaveBalances /> : null}

      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h3
              id="my-leave-requests-title"
              className="font-display text-base font-semibold tracking-tight text-foreground"
            >
              {t("my.listTitle")}
            </h3>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              {t("my.listDescription")}
            </p>
          </div>
          {canApply ? (
            <Button onClick={() => setApplyOpen(true)}>
              <Plus aria-hidden="true" />
              {t("my.apply")}
            </Button>
          ) : null}
        </div>

        {canSelf ? (
          <>
            <Card>
              <CardContent className="p-4 sm:p-5">
                <div className="flex flex-col gap-4">
                  <div
                    className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
                    role="group"
                    aria-label={t("filters.label")}
                  >
                    <FormField
                      htmlFor="my-leave-status-filter"
                      label={t("filters.statusLabel")}
                    >
                      <Select
                        value={statusFilter}
                        onValueChange={(value) => {
                          if (isLeaveStatusFilter(value)) {
                            setStatusFilter(value);
                            setPage(1);
                          }
                        }}
                      >
                        <SelectTrigger
                          id="my-leave-status-filter"
                          aria-label={t("filters.statusLabel")}
                        >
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

                    <FormField
                      htmlFor="my-leave-type-filter"
                      label={t("filters.leaveTypeLabel")}
                    >
                      <Select
                        value={leaveTypeFilter}
                        onValueChange={(value) => {
                          setLeaveTypeFilter(value);
                          setPage(1);
                        }}
                      >
                        <SelectTrigger
                          id="my-leave-type-filter"
                          aria-label={t("filters.leaveTypeLabel")}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={ALL_VALUE}>
                            {t("filters.leaveTypeAll")}
                          </SelectItem>
                          {leaveTypes.map((leaveType) => (
                            <SelectItem key={leaveType.id} value={leaveType.id}>
                              {leaveType.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormField>

                    <FormField htmlFor="my-leave-sort-by" label={t("filters.sortByLabel")}>
                      <Select
                        value={sortBy}
                        onValueChange={(value) => {
                          if (isLeaveRequestSortBy(value)) {
                            setSortBy(value);
                            setPage(1);
                          }
                        }}
                      >
                        <SelectTrigger
                          id="my-leave-sort-by"
                          aria-label={t("filters.sortByLabel")}
                        >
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

                    <FormField
                      htmlFor="my-leave-sort-order"
                      label={t("filters.sortOrderLabel")}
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
                          id="my-leave-sort-order"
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
                  {hasFilters ? (
                    <div className="flex justify-end">
                      <Button variant="ghost" size="sm" onClick={clearFilters}>
                        <X aria-hidden="true" />
                        {t("filters.clear")}
                      </Button>
                    </div>
                  ) : null}
                </div>
              </CardContent>
            </Card>

            <DataTable
              columns={columns}
              rows={rows}
              getRowKey={(request) => request.id}
              isLoading={requestsQuery.isLoading}
              caption={t("my.caption")}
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
          </>
        ) : null}
      </div>

      <ApplyLeaveSheet
        open={applyOpen}
        onOpenChange={setApplyOpen}
        onApplied={() => setPage(1)}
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
