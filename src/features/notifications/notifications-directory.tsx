"use client";

import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, BellOff, CheckCheck, Loader2, Trash2, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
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
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { FormField, fieldDescribedBy } from "@/components/shared/form-field";
import { Pagination } from "@/components/shared/pagination";
import { SearchInput } from "@/components/shared/search-input";
import { isForbiddenError } from "@/lib/api/errors";
import {
  deleteNotification,
  getNotifications,
  getUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/api/notifications";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { invalidateNotificationQueries } from "@/lib/notifications";
import { queryKeys } from "@/lib/queries/keys";
import { cn } from "@/lib/utils/cn";
import { formatDate, formatRelativeTime } from "@/lib/utils/format";
import type { Notification, NotificationListQuery, SortOrder } from "@/types/api";
import {
  isNotificationSortBy,
  isNotificationSortOrder,
  isNotificationUnreadFilter,
  NOTIFICATION_SEARCH_MAX_LENGTH,
  NOTIFICATION_SORT_BY_VALUES,
  NOTIFICATION_SORT_KEYS,
  NOTIFICATION_SORT_ORDER_KEYS,
  NOTIFICATION_SORT_ORDER_VALUES,
  NOTIFICATION_UNREAD_FILTER_KEYS,
  NOTIFICATION_UNREAD_FILTER_VALUES,
  type NotificationSortBy,
  type NotificationUnreadFilter,
} from "./notifications-config";
import { resolveNotificationError } from "./notifications-errors";
import { createNotificationFilterSchema, type NotificationFilterFormValues } from "./notifications-schemas";
import { NotificationsAccessState } from "./notifications-states";
import {
  buildNotificationListQuery,
  EMPTY_NOTIFICATION_FILTER_FORM_VALUES,
  EMPTY_NOTIFICATION_FILTERS,
  formValuesToNotificationFilters,
  hasNotificationFilters,
  notificationFiltersToFormValues,
  type NotificationFilters,
} from "./notifications-utils";

export function NotificationsDirectory() {
  const t = useTranslations("notifications");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();

  const [searchInput, setSearchInput] = useState("");
  const [unreadFilter, setUnreadFilter] =
    useState<NotificationUnreadFilter>("all");
  const [filters, setFilters] = useState<NotificationFilters>(
    EMPTY_NOTIFICATION_FILTERS,
  );
  const [sortBy, setSortBy] = useState<NotificationSortBy>("createdAt");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<Notification | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const committedSearch =
    searchInput.trim() === "" ? "" : debouncedSearch.trim();
  const hasFilters = hasNotificationFilters({
    search: searchInput,
    unreadFilter,
    filters,
  });

  const queryParams = useMemo<NotificationListQuery>(
    () =>
      buildNotificationListQuery({
        page,
        search: committedSearch,
        unreadFilter,
        filters,
        sortBy,
        sortOrder,
      }),
    [committedSearch, filters, page, sortBy, sortOrder, unreadFilter],
  );

  const notificationsQuery = useQuery({
    queryKey: queryKeys.notifications.list(queryParams),
    queryFn: () => getNotifications(queryParams),
    retry: false,
    staleTime: 30_000,
  });

  const unreadQuery = useQuery({
    queryKey: queryKeys.notifications.unreadCount,
    queryFn: getUnreadNotificationCount,
    staleTime: 30_000,
  });

  const filterSchema = useMemo(() => createNotificationFilterSchema(t), [t]);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<NotificationFilterFormValues>({
    resolver: zodResolver(filterSchema),
    mode: "onSubmit",
    defaultValues: EMPTY_NOTIFICATION_FILTER_FORM_VALUES,
  });

  const onSubmitFilters = handleSubmit((values) => {
    const nextFilters = formValuesToNotificationFilters(values);
    setFilters(nextFilters);
    reset(notificationFiltersToFormValues(nextFilters));
    setPage(1);
    setDeleteError(null);
  });

  const markAllMutation = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => {
      void invalidateNotificationQueries(queryClient);
      toast.success(t("actions.markedAllRead"));
    },
    onError: (error) => {
      toast.error(t("actions.markReadFailed"), {
        description: resolveNotificationError(error, t),
      });
    },
  });

  const markOneMutation = useMutation({
    mutationFn: (notification: Notification) =>
      markNotificationRead(notification.id),
    onSuccess: () => {
      void invalidateNotificationQueries(queryClient);
      toast.success(t("actions.markedRead"));
    },
    onError: (error) => {
      toast.error(t("actions.markReadFailed"), {
        description: resolveNotificationError(error, t),
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (notification: Notification) =>
      deleteNotification(notification.id),
    onSuccess: async () => {
      setDeleteError(null);
      await invalidateNotificationQueries(queryClient);
      toast.success(t("delete.deleted"));
      if (page > 1 && (notificationsQuery.data?.data.length ?? 0) <= 1) {
        setPage(page - 1);
      }
    },
  });

  if (notificationsQuery.isError && isForbiddenError(notificationsQuery.error)) {
    return <NotificationsAccessState />;
  }

  function clearFilters() {
    setSearchInput("");
    setUnreadFilter("all");
    setFilters(EMPTY_NOTIFICATION_FILTERS);
    reset(EMPTY_NOTIFICATION_FILTER_FORM_VALUES);
    setPage(1);
    setDeleteError(null);
  }

  function openDelete(notification: Notification) {
    setDeleteError(null);
    setDeleteTarget(notification);
  }

  async function handleDelete() {
    if (!deleteTarget) {
      return;
    }
    setDeleteError(null);
    try {
      await deleteMutation.mutateAsync(deleteTarget);
    } catch (error) {
      const message = resolveNotificationError(error, t);
      setDeleteError(message);
      toast.error(message);
      throw error;
    }
  }

  const rows = notificationsQuery.data?.data ?? [];
  const meta = notificationsQuery.data?.meta;
  const unreadCount = unreadQuery.data?.unreadCount ?? 0;
  const typeError = errors.type?.message;
  const fromError = errors.from?.message;
  const toError = errors.to?.message;

  const columns: DataTableColumn<Notification>[] = [
    {
      id: "notification",
      header: t("directory.columns.notification"),
      cell: (notification) => (
        <div className="flex min-w-0 items-start gap-2.5">
          <span
            aria-hidden="true"
            className={cn(
              "mt-1.5 size-2 shrink-0 rounded-full",
              notification.isRead ? "bg-border-strong" : "bg-primary",
            )}
          />
          <div className="min-w-0 space-y-1">
            <p
              className={cn(
                "max-w-[22rem] text-sm text-foreground",
                notification.isRead ? "font-medium" : "font-semibold",
              )}
            >
              {notification.title}
            </p>
            <p className="max-w-[28rem] text-sm leading-relaxed text-muted-foreground">
              {notification.message}
            </p>
            <p className="text-[11px] text-subtle-foreground">
              {formatRelativeTime(notification.createdAt, locale)}
            </p>
          </div>
        </div>
      ),
    },
    {
      id: "type",
      header: t("directory.columns.type"),
      hideOnMobile: true,
      cell: (notification) => (
        <Badge variant="info">{notification.type}</Badge>
      ),
    },
    {
      id: "status",
      header: t("directory.columns.status"),
      cell: (notification) => (
        <Badge variant={notification.isRead ? "muted" : "default"}>
          {notification.isRead
            ? t("directory.status.read")
            : t("directory.status.unread")}
        </Badge>
      ),
    },
    {
      id: "createdAt",
      header: t("directory.columns.created"),
      hideOnMobile: true,
      cell: (notification) => (
        <span className="whitespace-nowrap text-sm tabular-nums text-muted-foreground">
          {formatDate(notification.createdAt, locale)}
        </span>
      ),
    },
    {
      id: "readAt",
      header: t("directory.columns.readAt"),
      hideOnMobile: true,
      cell: (notification) => (
        <span className="whitespace-nowrap text-sm tabular-nums text-muted-foreground">
          {formatDate(notification.readAt, locale)}
        </span>
      ),
    },
    {
      id: "actions",
      header: t("directory.columns.actions"),
      headerClassName: "text-right",
      className: "text-right",
      cell: (notification) => {
        const isMarking =
          markOneMutation.isPending &&
          markOneMutation.variables?.id === notification.id;
        return (
          <div className="flex items-center justify-end gap-1">
            {!notification.isRead ? (
              <Button
                variant="ghost"
                size="icon-sm"
                disabled={markOneMutation.isPending}
                onClick={() => markOneMutation.mutate(notification)}
                aria-label={t("directory.rowActions.markRead", {
                  title: notification.title,
                })}
                title={t("directory.rowActions.markRead", {
                  title: notification.title,
                })}
                className="text-muted-foreground hover:text-primary"
              >
                {isMarking ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCheck aria-hidden="true" />
                )}
              </Button>
            ) : null}
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-danger-strong hover:bg-danger-subtle"
              onClick={() => openDelete(notification)}
              aria-label={t("directory.rowActions.delete", {
                title: notification.title,
              })}
              title={t("directory.rowActions.delete", {
                title: notification.title,
              })}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </div>
        );
      },
    },
  ];

  const emptyState = hasFilters ? (
    <EmptyState
      icon={BellOff}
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
      icon={Bell}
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
                setSearchInput(value.slice(0, NOTIFICATION_SEARCH_MAX_LENGTH));
                setPage(1);
                setDeleteError(null);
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
              <Button
                variant="outline"
                size="sm"
                disabled={unreadCount === 0 || markAllMutation.isPending}
                onClick={() => markAllMutation.mutate()}
              >
                {markAllMutation.isPending ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCheck aria-hidden="true" />
                )}
                {markAllMutation.isPending
                  ? t("actions.markingAll")
                  : t("actions.markAllRead")}
              </Button>
            </div>
          </div>

          <form onSubmit={onSubmitFilters} noValidate className="flex flex-col gap-4">
            <div
              className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
              role="group"
              aria-label={t("directory.filtersLabel")}
            >
              <FormField
                htmlFor="notifications-unread-filter"
                label={t("directory.unreadLabel")}
              >
                <Select
                  value={unreadFilter}
                  onValueChange={(value) => {
                    if (isNotificationUnreadFilter(value)) {
                      setUnreadFilter(value);
                      setPage(1);
                      setDeleteError(null);
                    }
                  }}
                >
                  <SelectTrigger
                    id="notifications-unread-filter"
                    aria-label={t("directory.unreadLabel")}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {NOTIFICATION_UNREAD_FILTER_VALUES.map((value) => (
                      <SelectItem key={value} value={value}>
                        {t(NOTIFICATION_UNREAD_FILTER_KEYS[value])}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField
                htmlFor="notifications-type-filter"
                label={t("directory.typeLabel")}
                error={typeError}
              >
                <Input
                  id="notifications-type-filter"
                  placeholder={t("directory.typePlaceholder")}
                  aria-invalid={Boolean(typeError)}
                  aria-describedby={fieldDescribedBy(
                    "notifications-type-filter",
                    typeError,
                  )}
                  {...register("type")}
                />
              </FormField>

              <FormField
                htmlFor="notifications-from-filter"
                label={t("directory.fromLabel")}
                error={fromError}
              >
                <Input
                  id="notifications-from-filter"
                  type="date"
                  aria-invalid={Boolean(fromError)}
                  aria-describedby={fieldDescribedBy(
                    "notifications-from-filter",
                    fromError,
                  )}
                  {...register("from")}
                />
              </FormField>

              <FormField
                htmlFor="notifications-to-filter"
                label={t("directory.toLabel")}
                error={toError}
              >
                <Input
                  id="notifications-to-filter"
                  type="date"
                  aria-invalid={Boolean(toError)}
                  aria-describedby={fieldDescribedBy(
                    "notifications-to-filter",
                    toError,
                  )}
                  {...register("to")}
                />
              </FormField>

              <div className="flex items-end">
                <Button type="submit" variant="outline" className="w-full sm:w-auto">
                  {t("directory.applyFilters")}
                </Button>
              </div>
            </div>

            <div
              className="grid gap-3 sm:grid-cols-2 lg:max-w-md"
              role="group"
              aria-label={t("directory.sortLabel")}
            >
              <FormField
                htmlFor="notifications-sort-by"
                label={t("directory.sortByLabel")}
              >
                <Select
                  value={sortBy}
                  onValueChange={(value) => {
                    if (isNotificationSortBy(value)) {
                      setSortBy(value);
                      setPage(1);
                    }
                  }}
                >
                  <SelectTrigger
                    id="notifications-sort-by"
                    aria-label={t("directory.sortByLabel")}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {NOTIFICATION_SORT_BY_VALUES.map((value) => (
                      <SelectItem key={value} value={value}>
                        {t(NOTIFICATION_SORT_KEYS[value])}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField
                htmlFor="notifications-sort-order"
                label={t("directory.sortOrderLabel")}
              >
                <Select
                  value={sortOrder}
                  onValueChange={(value) => {
                    if (isNotificationSortOrder(value)) {
                      setSortOrder(value);
                      setPage(1);
                    }
                  }}
                >
                  <SelectTrigger
                    id="notifications-sort-order"
                    aria-label={t("directory.sortOrderLabel")}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {NOTIFICATION_SORT_ORDER_VALUES.map((value) => (
                      <SelectItem key={value} value={value}>
                        {t(NOTIFICATION_SORT_ORDER_KEYS[value])}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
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
        getRowKey={(notification) => notification.id}
        isLoading={notificationsQuery.isLoading}
        caption={t("directory.caption")}
        errorState={
          notificationsQuery.isError ? (
            <ErrorState
              title={t("directory.errorTitle")}
              description={
                notificationsQuery.error
                  ? resolveNotificationError(notificationsQuery.error, t)
                  : t("errors.generic")
              }
              onRetry={() => void notificationsQuery.refetch()}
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
              disabled={notificationsQuery.isFetching}
            />
          ) : undefined
        }
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null);
          }
        }}
        title={t("delete.title", { title: deleteTarget?.title ?? "" })}
        description={t("delete.description", {
          title: deleteTarget?.title ?? "",
        })}
        confirmLabel={t("delete.confirm")}
        cancelLabel={tCommon("cancel")}
        workingLabel={t("delete.working")}
        tone="danger"
        onConfirm={handleDelete}
      />
    </div>
  );
}
