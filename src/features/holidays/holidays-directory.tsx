"use client";

import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarOff, Pencil, Plus, ShieldAlert, Trash2, X } from "lucide-react";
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
import { SearchInput } from "@/components/shared/search-input";
import { FeatureLockedCard } from "@/features/dashboard/feature-locked-card";
import { getWeekdayLabel } from "@/features/onboarding/onboarding-config";
import { isFeatureUnavailableError, isForbiddenError } from "@/lib/api/errors";
import {
  deleteHoliday,
  getHolidays,
  type HolidayListQuery,
} from "@/lib/api/shifts-holidays";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { formatDate, formatDateOnly, parseDateValue } from "@/lib/utils/format";
import type { Holiday, SortOrder } from "@/types/api";
import {
  HOLIDAY_SORT_ORDER_KEYS,
  HOLIDAY_SORT_ORDER_VALUES,
  HOLIDAY_YEAR_MAX,
  HOLIDAY_YEAR_MIN,
} from "./holiday-config";
import { resolveHolidayError } from "./holiday-errors";
import { createHolidayFilterSchema, type HolidayFilterFormValues } from "./holiday-schemas";
import { HolidaysCalendar } from "./holidays-calendar";
import { HolidayFormSheet } from "./holiday-form-sheet";
import {
  buildHolidayListQuery,
  EMPTY_HOLIDAY_FILTER_FORM_VALUES,
  EMPTY_HOLIDAY_FILTERS,
  filtersToFormValues,
  formValuesToHolidayFilters,
  hasHolidayFilters,
  type HolidayFilters,
} from "./holiday-utils";

function HolidaysSkeleton({ label }: { label: string }) {
  const t = useTranslations("holidays");
  return (
    <div className="flex flex-col gap-6" role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <PageHeader
        title={t("header.title")}
        description={t("header.description")}
        eyebrow={t("header.eyebrow")}
      />
      <Card>
        <CardContent className="space-y-3 p-4">
          <Skeleton className="h-10 w-48" />
          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: 35 }, (_, index) => (
              <Skeleton key={index} className="h-14 w-full rounded-lg" />
            ))}
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="space-y-3 p-4">
          <Skeleton className="h-10 w-full max-w-sm" />
          <div className="grid gap-3 sm:grid-cols-3 lg:max-w-2xl">
            <Skeleton className="h-10 w-full" />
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

function HolidaysAccessState() {
  const t = useTranslations("holidays");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t("header.eyebrow")}
        title={t("access.title")}
        description={t("access.description")}
      />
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
    </div>
  );
}

function HolidaysFeatureState() {
  const t = useTranslations("holidays");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t("header.eyebrow")}
        title={t("header.title")}
        description={t("header.description")}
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

function HolidaysContent() {
  const t = useTranslations("holidays");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const canManage = can(PERMISSIONS.HOLIDAY_MANAGE);

  const [searchInput, setSearchInput] = useState("");
  const [filters, setFilters] = useState<HolidayFilters>(EMPTY_HOLIDAY_FILTERS);
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editingHoliday, setEditingHoliday] = useState<Holiday | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Holiday | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const committedSearch = searchInput.trim() === "" ? "" : debouncedSearch.trim();
  const hasFilters = hasHolidayFilters(searchInput, filters);

  const queryParams = useMemo<HolidayListQuery>(
    () =>
      buildHolidayListQuery({
        page,
        search: committedSearch,
        filters,
        sortOrder,
      }),
    [committedSearch, filters, page, sortOrder],
  );

  const holidaysQuery = useQuery({
    queryKey: queryKeys.holidays.list(queryParams),
    queryFn: () => getHolidays(queryParams),
    retry: false,
    staleTime: 30_000,
  });

  const filterSchema = useMemo(() => createHolidayFilterSchema(t), [t]);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<HolidayFilterFormValues>({
    resolver: zodResolver(filterSchema),
    mode: "onSubmit",
    defaultValues: EMPTY_HOLIDAY_FILTER_FORM_VALUES,
  });

  const onSubmitFilters = handleSubmit((values) => {
    const nextFilters = formValuesToHolidayFilters(values);
    setFilters(nextFilters);
    reset(filtersToFormValues(nextFilters));
    setPage(1);
    setDeleteError(null);
  });

  const deleteMutation = useMutation({
    mutationFn: (holiday: Holiday) => deleteHoliday(holiday.id),
    onSuccess: async () => {
      setDeleteError(null);
      await queryClient.invalidateQueries({ queryKey: queryKeys.holidays.all });
      toast.success(t("delete.deleted"));
      if (page > 1 && (holidaysQuery.data?.data.length ?? 0) <= 1) {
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
      const message = resolveHolidayError(error, t);
      setDeleteError(message);
      toast.error(message);
      throw error;
    }
  }

  function clearFilters() {
    setSearchInput("");
    setFilters(EMPTY_HOLIDAY_FILTERS);
    reset(EMPTY_HOLIDAY_FILTER_FORM_VALUES);
    setPage(1);
    setDeleteError(null);
  }

  function openCreate() {
    setEditingHoliday(null);
    setDeleteError(null);
    setFormOpen(true);
  }

  function openEdit(holiday: Holiday) {
    setEditingHoliday(holiday);
    setDeleteError(null);
    setFormOpen(true);
  }

  function openDelete(holiday: Holiday) {
    setDeleteError(null);
    setDeleteTarget(holiday);
  }

  function handleFormOpenChange(open: boolean) {
    setFormOpen(open);
    if (!open) {
      setEditingHoliday(null);
    }
  }

  if (holidaysQuery.isError && isFeatureUnavailableError(holidaysQuery.error)) {
    return <HolidaysFeatureState />;
  }

  if (holidaysQuery.isError && isForbiddenError(holidaysQuery.error)) {
    return <HolidaysAccessState />;
  }

  const rows = holidaysQuery.data?.data ?? [];
  const meta = holidaysQuery.data?.meta;
  const yearError = errors.year?.message;
  const fromError = errors.from?.message;
  const toError = errors.to?.message;

  const columns: DataTableColumn<Holiday>[] = [
    {
      id: "date",
      header: t("directory.columns.date"),
      cell: (holiday) => {
        const parsed = parseDateValue(holiday.date);
        const weekday = Number.isNaN(parsed.getTime())
          ? ""
          : getWeekdayLabel(parsed.getDay(), locale, "long");
        return (
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="whitespace-nowrap text-sm font-semibold text-foreground tabular-nums">
              {formatDateOnly(holiday.date, locale)}
            </span>
            {weekday ? (
              <span className="text-xs text-muted-foreground">{weekday}</span>
            ) : null}
          </div>
        );
      },
    },
    {
      id: "name",
      header: t("directory.columns.holiday"),
      cell: (holiday) => (
        <div className="min-w-0 max-w-xs">
          <p className="truncate text-sm font-semibold text-foreground">{holiday.name}</p>
          <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
            {holiday.description ?? t("directory.noDescription")}
          </p>
        </div>
      ),
    },
    {
      id: "type",
      header: t("directory.columns.type"),
      cell: (holiday) => (
        <Badge variant={holiday.isOptional ? "warning" : "default"}>
          {holiday.isOptional
            ? t("directory.type.optional")
            : t("directory.type.public")}
        </Badge>
      ),
    },
    {
      id: "updated",
      header: t("directory.columns.updated"),
      hideOnMobile: true,
      cell: (holiday) => (
        <span className="whitespace-nowrap text-sm text-muted-foreground">
          {formatDate(holiday.updatedAt, locale, {
            year: "numeric",
            month: "short",
            day: "numeric",
          })}
        </span>
      ),
    },
    {
      id: "actions",
      header: t("directory.columns.actions"),
      headerClassName: "text-right",
      className: "text-right",
      cell: (holiday) =>
        canManage ? (
          <div className="flex items-center justify-end gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => openEdit(holiday)}
              aria-label={t("directory.rowActions.edit", { name: holiday.name })}
            >
              <Pencil aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-danger-strong hover:bg-danger-subtle"
              onClick={() => openDelete(holiday)}
              aria-label={t("directory.rowActions.delete", { name: holiday.name })}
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
      icon={CalendarOff}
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
      icon={CalendarOff}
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
        eyebrow={t("header.eyebrow")}
        title={t("header.title")}
        description={t("header.description")}
        actions={
          canManage ? (
            <Button onClick={openCreate}>
              <Plus aria-hidden="true" />
              {t("directory.add")}
            </Button>
          ) : undefined
        }
      />

      <HolidaysCalendar />

      <Card>
        <CardContent className="flex flex-col gap-4 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <SearchInput
              value={searchInput}
              onChange={(value) => {
                setSearchInput(value);
                setPage(1);
                setDeleteError(null);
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

          <form
            noValidate
            onSubmit={onSubmitFilters}
            aria-label={t("directory.filtersLabel")}
            className="flex flex-col gap-3"
          >
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <FormField
                htmlFor="holiday-filter-year"
                label={t("directory.yearLabel")}
                error={yearError}
              >
                <Input
                  id="holiday-filter-year"
                  type="number"
                  inputMode="numeric"
                  min={HOLIDAY_YEAR_MIN}
                  max={HOLIDAY_YEAR_MAX}
                  step={1}
                  placeholder={t("directory.yearPlaceholder")}
                  disabled={holidaysQuery.isFetching}
                  aria-invalid={yearError ? true : undefined}
                  aria-describedby={fieldDescribedBy("holiday-filter-year", yearError)}
                  {...register("year")}
                />
              </FormField>

              <FormField
                htmlFor="holiday-filter-from"
                label={t("directory.fromLabel")}
                error={fromError}
              >
                <Input
                  id="holiday-filter-from"
                  type="date"
                  disabled={holidaysQuery.isFetching}
                  aria-invalid={fromError ? true : undefined}
                  aria-describedby={fieldDescribedBy("holiday-filter-from", fromError)}
                  {...register("from")}
                />
              </FormField>

              <FormField
                htmlFor="holiday-filter-to"
                label={t("directory.toLabel")}
                error={toError}
              >
                <Input
                  id="holiday-filter-to"
                  type="date"
                  disabled={holidaysQuery.isFetching}
                  aria-invalid={toError ? true : undefined}
                  aria-describedby={fieldDescribedBy("holiday-filter-to", toError)}
                  {...register("to")}
                />
              </FormField>

              <FormField
                htmlFor="holidays-sort-order"
                label={t("directory.sortOrderLabel")}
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
                    id="holidays-sort-order"
                    aria-label={t("directory.sortOrderLabel")}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {HOLIDAY_SORT_ORDER_VALUES.map((value) => (
                      <SelectItem key={value} value={value}>
                        {t(HOLIDAY_SORT_ORDER_KEYS[value])}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" size="sm" disabled={holidaysQuery.isFetching}>
                {t("directory.applyFilters")}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={clearFilters}
                disabled={!hasFilters}
              >
                {t("directory.clearFilters")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {deleteError ? (
        <Alert tone="danger">
          <AlertTitle>{t("delete.errorTitle")}</AlertTitle>
          <AlertDescription>{deleteError}</AlertDescription>
        </Alert>
      ) : null}

      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(holiday) => holiday.id}
        isLoading={holidaysQuery.isLoading}
        caption={t("directory.caption")}
        errorState={
          holidaysQuery.isError ? (
            <ErrorState
              title={t("directory.errorTitle")}
              description={
                holidaysQuery.error
                  ? resolveHolidayError(holidaysQuery.error, t)
                  : t("errors.generic")
              }
              onRetry={() => void holidaysQuery.refetch()}
              retryLabel={tCommon("retry")}
            />
          ) : undefined
        }
        emptyState={emptyState}
        footer={
          meta ? (
            <Pagination meta={meta} onPageChange={setPage} disabled={holidaysQuery.isFetching} />
          ) : undefined
        }
      />

      {canManage ? (
        <HolidayFormSheet
          open={formOpen}
          onOpenChange={handleFormOpenChange}
          holiday={editingHoliday}
          onSaved={() => {
            setDeleteError(null);
            if (!editingHoliday) {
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
          title={t("delete.title", { name: deleteTarget?.name ?? "" })}
          description={t("delete.description", { name: deleteTarget?.name ?? "" })}
          confirmLabel={t("delete.confirm")}
          cancelLabel={tCommon("cancel")}
          workingLabel={t("delete.working")}
          onConfirm={handleDelete}
        />
      ) : null}
    </div>
  );
}

export function HolidaysDirectory() {
  const t = useTranslations("holidays");
  const { can } = useAuth();
  const { overview, hasFeature, isLoading } = useSubscription();

  if (!can(PERMISSIONS.HOLIDAY_READ)) {
    return <HolidaysAccessState />;
  }

  if (isLoading && !overview) {
    return <HolidaysSkeleton label={t("loading")} />;
  }

  if (overview && !hasFeature("attendance")) {
    return <HolidaysFeatureState />;
  }

  return <HolidaysContent />;
}
