"use client";

import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { Eye, ScrollText, ShieldAlert, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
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
import { FormField, fieldDescribedBy } from "@/components/shared/form-field";
import { Pagination } from "@/components/shared/pagination";
import { SearchInput } from "@/components/shared/search-input";
import { FeatureLockedCard } from "@/features/dashboard/feature-locked-card";
import {
  isFeatureUnavailableError,
  isForbiddenError,
} from "@/lib/api/errors";
import {
  getAuditLogs,
  type AuditLogListQuery,
} from "@/lib/api/audit-logs";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { formatDate } from "@/lib/utils/format";
import type { AuditLog, SortOrder } from "@/types/api";
import {
  AUDIT_ACTION_MAX_LENGTH,
  AUDIT_ACTOR_USER_ID_MAX_LENGTH,
  AUDIT_ENTITY_ID_MAX_LENGTH,
  AUDIT_ENTITY_TYPE_MAX_LENGTH,
  AUDIT_SEARCH_MAX_LENGTH,
  AUDIT_SORT_BY_VALUES,
  AUDIT_SORT_KEYS,
  AUDIT_SORT_ORDER_KEYS,
  AUDIT_SORT_ORDER_VALUES,
  isAuditSortBy,
  isAuditSortOrder,
  type AuditSortBy,
} from "./audit-config";
import { AuditLogDetailSheet } from "./audit-log-detail-sheet";
import { resolveAuditLogError } from "./audit-errors";
import {
  createAuditLogFilterSchema,
  type AuditLogFilterFormValues,
} from "./audit-schemas";
import {
  auditLogFiltersToFormValues,
  buildAuditLogListQuery,
  EMPTY_AUDIT_LOG_FILTER_FORM_VALUES,
  EMPTY_AUDIT_LOG_FILTERS,
  formValuesToAuditLogFilters,
  hasAuditLogFilters,
  type AuditLogFilters,
} from "./audit-utils";

export function AuditLogsDirectory() {
  const t = useTranslations("auditLogs");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const {
    overview,
    hasFeature,
    isLoading: subscriptionLoading,
  } = useSubscription();
  const featureEnabled =
    !subscriptionLoading && (!overview || hasFeature("audit_logs"));

  const [searchInput, setSearchInput] = useState("");
  const [filters, setFilters] = useState<AuditLogFilters>(
    EMPTY_AUDIT_LOG_FILTERS,
  );
  const [sortBy, setSortBy] = useState<AuditSortBy>("createdAt");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  const [page, setPage] = useState(1);
  const [selectedAuditLogId, setSelectedAuditLogId] = useState<string | null>(
    null,
  );

  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const committedSearch =
    searchInput.trim() === "" ? "" : debouncedSearch.trim();
  const hasFilters = hasAuditLogFilters({
    search: searchInput,
    filters,
  });

  const queryParams = useMemo<AuditLogListQuery>(
    () =>
      buildAuditLogListQuery({
        page,
        search: committedSearch,
        filters,
        sortBy,
        sortOrder,
      }),
    [committedSearch, filters, page, sortBy, sortOrder],
  );

  const auditLogsQuery = useQuery({
    queryKey: queryKeys.auditLogs.list(queryParams),
    queryFn: () => getAuditLogs(queryParams),
    enabled: featureEnabled,
    retry: false,
    staleTime: 30_000,
  });

  const filterSchema = useMemo(() => createAuditLogFilterSchema(t), [t]);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AuditLogFilterFormValues>({
    resolver: zodResolver(filterSchema),
    mode: "onSubmit",
    defaultValues: EMPTY_AUDIT_LOG_FILTER_FORM_VALUES,
  });

  const onSubmitFilters = handleSubmit((values) => {
    const nextFilters = formValuesToAuditLogFilters(values);
    setFilters(nextFilters);
    reset(auditLogFiltersToFormValues(nextFilters));
    setPage(1);
  });

  if (
    auditLogsQuery.isError &&
    isFeatureUnavailableError(auditLogsQuery.error)
  ) {
    return (
      <FeatureLockedCard
        title={t("access.featureTitle")}
        description={t("access.featureDescription")}
        actionLabel={t("access.featureAction")}
        actionHref="/settings/subscription"
      />
    );
  }

  if (auditLogsQuery.isError && isForbiddenError(auditLogsQuery.error)) {
    return (
      <Card>
        <EmptyState
          icon={ShieldAlert}
          title={t("access.title")}
          description={t("access.description")}
          action={
            <Button asChild variant="outline">
              <Link href="/dashboard">{t("access.action")}</Link>
            </Button>
          }
        />
      </Card>
    );
  }

  function clearFilters() {
    setSearchInput("");
    setFilters(EMPTY_AUDIT_LOG_FILTERS);
    reset(EMPTY_AUDIT_LOG_FILTER_FORM_VALUES);
    setPage(1);
  }

  const rows = auditLogsQuery.data?.data ?? [];
  const meta = auditLogsQuery.data?.meta;
  const actionError = errors.action?.message;
  const entityTypeError = errors.entityType?.message;
  const entityIdError = errors.entityId?.message;
  const actorUserIdError = errors.actorUserId?.message;
  const fromError = errors.from?.message;
  const toError = errors.to?.message;

  const columns: DataTableColumn<AuditLog>[] = [
    {
      id: "createdAt",
      header: t("directory.columns.createdAt"),
      cell: (log) => (
        <span className="whitespace-nowrap text-sm tabular-nums text-muted-foreground">
          {formatDate(log.createdAt, locale)}
        </span>
      ),
    },
    {
      id: "action",
      header: t("directory.columns.action"),
      cell: (log) => (
        <Badge variant="info" className="max-w-[16rem] truncate font-mono">
          {log.action}
        </Badge>
      ),
    },
    {
      id: "entity",
      header: t("directory.columns.entity"),
      cell: (log) => (
        <div className="min-w-0 space-y-0.5">
          <p className="max-w-[14rem] truncate text-sm font-medium text-foreground">
            {log.entityType}
          </p>
          <p className="max-w-[14rem] truncate text-xs text-muted-foreground">
            {log.entityId ?? t("directory.noEntityId")}
          </p>
        </div>
      ),
    },
    {
      id: "actor",
      header: t("directory.columns.actor"),
      hideOnMobile: true,
      cell: (log) => (
        <div className="min-w-0 space-y-0.5">
          {log.actor ? (
            <>
              <p className="max-w-[14rem] truncate text-sm font-medium text-foreground">
                {log.actor.name}
              </p>
              <p className="max-w-[14rem] truncate text-xs text-muted-foreground">
                {log.actor.email}
              </p>
            </>
          ) : (
            <p className="max-w-[14rem] truncate text-sm text-muted-foreground">
              {log.actorUserId ?? t("directory.systemActor")}
            </p>
          )}
        </div>
      ),
    },
    {
      id: "ip",
      header: t("directory.columns.ip"),
      hideOnMobile: true,
      cell: (log) => (
        <span className="whitespace-nowrap text-sm tabular-nums text-muted-foreground">
          {log.ip ?? "—"}
        </span>
      ),
    },
    {
      id: "actions",
      header: t("directory.columns.actions"),
      headerClassName: "text-right",
      className: "text-right",
      cell: (log) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setSelectedAuditLogId(log.id)}
            aria-label={t("directory.rowActions.view", {
              action: log.action,
            })}
            title={t("directory.rowActions.view", { action: log.action })}
          >
            <Eye aria-hidden="true" />
          </Button>
        </div>
      ),
    },
  ];

  const emptyState = hasFilters ? (
    <EmptyState
      icon={ScrollText}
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
      icon={ScrollText}
      title={t("directory.emptyTitle")}
      description={t("directory.emptyDescription")}
    />
  );

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardContent className="flex flex-col gap-4 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <SearchInput
              value={searchInput}
              onChange={(value) => {
                setSearchInput(value.slice(0, AUDIT_SEARCH_MAX_LENGTH));
                setPage(1);
              }}
              placeholder={t("directory.searchPlaceholder")}
              ariaLabel={t("directory.searchLabel")}
            />
            <div className="flex flex-wrap items-center gap-2">
              {hasFilters ? (
                <Button variant="ghost" size="sm" onClick={clearFilters}>
                  <X aria-hidden="true" />
                  {t("directory.clearFilters")}
                </Button>
              ) : null}
            </div>
          </div>

          <form
            onSubmit={onSubmitFilters}
            noValidate
            className="flex flex-col gap-4"
          >
            <div
              className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
              role="group"
              aria-label={t("directory.filtersLabel")}
            >
              <FormField
                htmlFor="audit-action-filter"
                label={t("directory.actionLabel")}
                error={actionError}
              >
                <Input
                  id="audit-action-filter"
                  placeholder={t("directory.actionPlaceholder")}
                  maxLength={AUDIT_ACTION_MAX_LENGTH}
                  aria-invalid={Boolean(actionError)}
                  aria-describedby={fieldDescribedBy(
                    "audit-action-filter",
                    actionError,
                  )}
                  {...register("action")}
                />
              </FormField>

              <FormField
                htmlFor="audit-entity-type-filter"
                label={t("directory.entityTypeLabel")}
                error={entityTypeError}
              >
                <Input
                  id="audit-entity-type-filter"
                  placeholder={t("directory.entityTypePlaceholder")}
                  maxLength={AUDIT_ENTITY_TYPE_MAX_LENGTH}
                  aria-invalid={Boolean(entityTypeError)}
                  aria-describedby={fieldDescribedBy(
                    "audit-entity-type-filter",
                    entityTypeError,
                  )}
                  {...register("entityType")}
                />
              </FormField>

              <FormField
                htmlFor="audit-entity-id-filter"
                label={t("directory.entityIdLabel")}
                error={entityIdError}
              >
                <Input
                  id="audit-entity-id-filter"
                  placeholder={t("directory.entityIdPlaceholder")}
                  maxLength={AUDIT_ENTITY_ID_MAX_LENGTH}
                  aria-invalid={Boolean(entityIdError)}
                  aria-describedby={fieldDescribedBy(
                    "audit-entity-id-filter",
                    entityIdError,
                  )}
                  {...register("entityId")}
                />
              </FormField>

              <FormField
                htmlFor="audit-actor-filter"
                label={t("directory.actorLabel")}
                error={actorUserIdError}
              >
                <Input
                  id="audit-actor-filter"
                  placeholder={t("directory.actorPlaceholder")}
                  maxLength={AUDIT_ACTOR_USER_ID_MAX_LENGTH}
                  aria-invalid={Boolean(actorUserIdError)}
                  aria-describedby={fieldDescribedBy(
                    "audit-actor-filter",
                    actorUserIdError,
                  )}
                  {...register("actorUserId")}
                />
              </FormField>

              <FormField
                htmlFor="audit-from-filter"
                label={t("directory.fromLabel")}
                error={fromError}
              >
                <Input
                  id="audit-from-filter"
                  type="date"
                  aria-invalid={Boolean(fromError)}
                  aria-describedby={fieldDescribedBy(
                    "audit-from-filter",
                    fromError,
                  )}
                  {...register("from")}
                />
              </FormField>

              <FormField
                htmlFor="audit-to-filter"
                label={t("directory.toLabel")}
                error={toError}
              >
                <Input
                  id="audit-to-filter"
                  type="date"
                  aria-invalid={Boolean(toError)}
                  aria-describedby={fieldDescribedBy(
                    "audit-to-filter",
                    toError,
                  )}
                  {...register("to")}
                />
              </FormField>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" variant="outline">
                {t("directory.applyFilters")}
              </Button>
            </div>
          </form>

          <div
            className="grid gap-3 sm:grid-cols-2 lg:max-w-md"
            role="group"
            aria-label={t("directory.sortLabel")}
          >
            <FormField
              htmlFor="audit-sort-by"
              label={t("directory.sortByLabel")}
            >
              <Select
                value={sortBy}
                onValueChange={(value) => {
                  if (isAuditSortBy(value)) {
                    setSortBy(value);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger
                  id="audit-sort-by"
                  aria-label={t("directory.sortByLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {AUDIT_SORT_BY_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(AUDIT_SORT_KEYS[value])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField
              htmlFor="audit-sort-order"
              label={t("directory.sortOrderLabel")}
            >
              <Select
                value={sortOrder}
                onValueChange={(value) => {
                  if (isAuditSortOrder(value)) {
                    setSortOrder(value);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger
                  id="audit-sort-order"
                  aria-label={t("directory.sortOrderLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {AUDIT_SORT_ORDER_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(AUDIT_SORT_ORDER_KEYS[value])}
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
        getRowKey={(log) => log.id}
        isLoading={auditLogsQuery.isLoading}
        caption={t("directory.caption")}
        errorState={
          auditLogsQuery.isError ? (
            <ErrorState
              title={t("directory.errorTitle")}
              description={
                auditLogsQuery.error
                  ? resolveAuditLogError(auditLogsQuery.error, t)
                  : t("errors.generic")
              }
              onRetry={() => void auditLogsQuery.refetch()}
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
              disabled={auditLogsQuery.isFetching}
            />
          ) : undefined
        }
      />

      <AuditLogDetailSheet
        auditLogId={selectedAuditLogId}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedAuditLogId(null);
          }
        }}
      />
    </div>
  );
}
