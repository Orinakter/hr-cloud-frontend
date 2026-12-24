"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Pencil,
  Plus,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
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
import { isForbiddenError } from "@/lib/api/errors";
import { deactivateUser, getUsers, updateUser } from "@/lib/api/users";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS, ROLE_LABEL_KEYS } from "@/lib/auth/permissions";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { queryKeys } from "@/lib/queries/keys";
import { formatDate } from "@/lib/utils/format";
import type { SortOrder, UserRecord } from "@/types/api";
import {
  isUserRoleFilter,
  isUserSortBy,
  isUserStatusFilter,
  USER_ROLE_FILTER_VALUES,
  USER_SORT_BY_VALUES,
  USER_SORT_KEYS,
  USER_STATUS_FILTER_KEYS,
  USER_STATUS_FILTER_VALUES,
  type UserRoleFilter,
  type UserSortBy,
  type UserStatusFilter,
} from "@/features/settings/settings-config";
import { resolveSettingsError } from "@/features/settings/settings-errors";
import { buildUsersListQuery } from "@/features/settings/settings-utils";
import { UserFormSheet } from "./user-form-sheet";
import { UsersAccessState } from "./users-states";

export function UsersDirectory() {
  const t = useTranslations("settings");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { user: currentUser, can } = useAuth();
  const canManage = can(PERMISSIONS.USER_MANAGE);

  const [searchInput, setSearchInput] = useState("");
  const [roleFilter, setRoleFilter] = useState<UserRoleFilter>("all");
  const [statusFilter, setStatusFilter] = useState<UserStatusFilter>("all");
  const [sortBy, setSortBy] = useState<UserSortBy>("createdAt");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserRecord | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<UserRecord | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const committedSearch = searchInput.trim() === "" ? "" : debouncedSearch.trim();
  const hasFilters =
    searchInput.trim().length > 0 || roleFilter !== "all" || statusFilter !== "all";

  const queryParams = useMemo(
    () =>
      buildUsersListQuery({
        page,
        search: committedSearch,
        roleFilter,
        statusFilter,
        sortBy,
        sortOrder,
      }),
    [committedSearch, page, roleFilter, sortBy, sortOrder, statusFilter],
  );

  const usersQuery = useQuery({
    queryKey: queryKeys.users.list(queryParams),
    queryFn: () => getUsers(queryParams),
    retry: false,
    staleTime: 30_000,
  });

  const deactivateMutation = useMutation({
    mutationFn: (target: UserRecord) => deactivateUser(target.id),
    onSuccess: async () => {
      setActionError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.users.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.subscription }),
        queryClient.invalidateQueries({ queryKey: queryKeys.analytics.dashboard }),
      ]);
      toast.success(t("users.directory.deactivated"));
      if (page > 1 && (usersQuery.data?.data.length ?? 0) <= 1) {
        setPage(page - 1);
      }
    },
  });

  const reactivateMutation = useMutation({
    mutationFn: (target: UserRecord) =>
      updateUser(target.id, { isActive: true }),
    onSuccess: async () => {
      setActionError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.users.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.subscription }),
        queryClient.invalidateQueries({ queryKey: queryKeys.analytics.dashboard }),
      ]);
      toast.success(t("users.directory.reactivated"));
    },
  });

  async function handleDeactivate() {
    if (!deactivateTarget) {
      return;
    }
    setActionError(null);
    try {
      await deactivateMutation.mutateAsync(deactivateTarget);
    } catch (error) {
      const message = resolveSettingsError(error, t);
      setActionError(message);
      toast.error(message);
      throw error;
    }
  }

  async function handleReactivate(target: UserRecord) {
    setActionError(null);
    try {
      await reactivateMutation.mutateAsync(target);
    } catch (error) {
      const message = resolveSettingsError(error, t);
      setActionError(message);
      toast.error(message);
    }
  }

  function clearFilters() {
    setSearchInput("");
    setRoleFilter("all");
    setStatusFilter("all");
    setPage(1);
    setActionError(null);
  }

  function openCreate() {
    setEditingUser(null);
    setActionError(null);
    setFormOpen(true);
  }

  function openEdit(target: UserRecord) {
    setEditingUser(target);
    setActionError(null);
    setFormOpen(true);
  }

  function handleFormOpenChange(open: boolean) {
    setFormOpen(open);
    if (!open) {
      setEditingUser(null);
    }
  }

  if (usersQuery.isError && isForbiddenError(usersQuery.error)) {
    return <UsersAccessState />;
  }

  const rows = usersQuery.data?.data ?? [];
  const meta = usersQuery.data?.meta;

  const columns: DataTableColumn<UserRecord>[] = [
    {
      id: "user",
      header: t("users.directory.columns.user"),
      cell: (record) => (
        <div className="flex min-w-0 items-center gap-3">
          <Avatar src={record.avatarUrl} name={record.name} size="sm" />
          <div className="min-w-0 max-w-xs">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-sm font-semibold text-foreground">
                {record.name}
              </p>
              {record.id === currentUser?.id ? (
                <Badge variant="muted" size="sm">
                  {t("users.directory.you")}
                </Badge>
              ) : null}
            </div>
            <p className="truncate text-xs text-muted-foreground">{record.email}</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {record.emailVerified
                ? t("users.directory.verified")
                : t("users.directory.unverified")}
            </p>
          </div>
        </div>
      ),
    },
    {
      id: "role",
      header: t("users.directory.columns.role"),
      cell: (record) => (
        <Badge variant="outline">{tCommon(ROLE_LABEL_KEYS[record.role])}</Badge>
      ),
    },
    {
      id: "status",
      header: t("users.directory.columns.status"),
      cell: (record) => (
        <Badge variant={record.isActive ? "success" : "muted"}>
          {record.isActive
            ? t("users.directory.active")
            : t("users.directory.inactive")}
        </Badge>
      ),
    },
    {
      id: "created",
      header: t("users.directory.columns.created"),
      hideOnMobile: true,
      cell: (record) => (
        <span className="whitespace-nowrap text-sm text-muted-foreground">
          {formatDate(record.createdAt, locale, {
            year: "numeric",
            month: "short",
            day: "numeric",
          })}
        </span>
      ),
    },
    {
      id: "actions",
      header: t("users.directory.columns.actions"),
      headerClassName: "text-right",
      className: "text-right",
      cell: (record) => {
        if (!canManage) {
          return (
            <span className="text-sm text-muted-foreground" aria-hidden="true">
              -
            </span>
          );
        }
        const isSelf = record.id === currentUser?.id;
        const isReactivating =
          reactivateMutation.isPending &&
          reactivateMutation.variables?.id === record.id;
        return (
          <div className="flex items-center justify-end gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => openEdit(record)}
              aria-label={t("users.directory.rowActions.edit", {
                name: record.name,
              })}
            >
              <Pencil aria-hidden="true" />
            </Button>
            {!isSelf ? (
              record.isActive ? (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="text-danger-strong hover:bg-danger-subtle"
                  onClick={() => {
                    setActionError(null);
                    setDeactivateTarget(record);
                  }}
                  aria-label={t("users.directory.rowActions.deactivate", {
                    name: record.name,
                  })}
                >
                  <UserX aria-hidden="true" />
                </Button>
              ) : (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="text-success-strong hover:bg-success-subtle"
                  onClick={() => void handleReactivate(record)}
                  disabled={isReactivating}
                  aria-label={t("users.directory.rowActions.reactivate", {
                    name: record.name,
                  })}
                >
                  <UserCheck aria-hidden="true" />
                </Button>
              )
            ) : null}
          </div>
        );
      },
    },
  ];

  const emptyState = hasFilters ? (
    <EmptyState
      icon={Users}
      title={t("users.directory.noMatchesTitle")}
      description={t("users.directory.noMatchesDescription")}
      action={
        <Button variant="outline" onClick={clearFilters}>
          <X aria-hidden="true" />
          {t("users.directory.clearFilters")}
        </Button>
      }
    />
  ) : (
    <EmptyState
      icon={Users}
      title={t("users.directory.emptyTitle")}
      description={t("users.directory.emptyDescription")}
      action={
        canManage ? (
          <Button onClick={openCreate}>
            <UserPlus aria-hidden="true" />
            {t("users.directory.invite")}
          </Button>
        ) : undefined
      }
    />
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t("users.eyebrow")}
        title={t("users.title")}
        description={t("users.description")}
        actions={
          canManage ? (
            <Button onClick={openCreate}>
              <Plus aria-hidden="true" />
              {t("users.directory.invite")}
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
                setActionError(null);
              }}
              placeholder={t("users.directory.searchPlaceholder")}
              ariaLabel={t("users.directory.searchLabel")}
            />
            {hasFilters ? (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <X aria-hidden="true" />
                {t("users.directory.clearFilters")}
              </Button>
            ) : null}
          </div>
          <div
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
            role="group"
            aria-label={t("users.directory.filtersLabel")}
          >
            <FormField htmlFor="users-role-filter" label={t("users.directory.roleLabel")}>
              <Select
                value={roleFilter}
                onValueChange={(value) => {
                  if (isUserRoleFilter(value)) {
                    setRoleFilter(value);
                    setPage(1);
                    setActionError(null);
                  }
                }}
              >
                <SelectTrigger
                  id="users-role-filter"
                  aria-label={t("users.directory.roleLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {USER_ROLE_FILTER_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {value === "all"
                        ? t("users.directory.allRoles")
                        : tCommon(ROLE_LABEL_KEYS[value])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField htmlFor="users-status-filter" label={t("users.directory.statusLabel")}>
              <Select
                value={statusFilter}
                onValueChange={(value) => {
                  if (isUserStatusFilter(value)) {
                    setStatusFilter(value);
                    setPage(1);
                    setActionError(null);
                  }
                }}
              >
                <SelectTrigger
                  id="users-status-filter"
                  aria-label={t("users.directory.statusLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {USER_STATUS_FILTER_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(USER_STATUS_FILTER_KEYS[value])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField htmlFor="users-sort-by" label={t("users.directory.sortByLabel")}>
              <Select
                value={sortBy}
                onValueChange={(value) => {
                  if (isUserSortBy(value)) {
                    setSortBy(value);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger id="users-sort-by" aria-label={t("users.directory.sortByLabel")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {USER_SORT_BY_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(USER_SORT_KEYS[value])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField htmlFor="users-sort-order" label={t("users.directory.sortOrderLabel")}>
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
                  id="users-sort-order"
                  aria-label={t("users.directory.sortOrderLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="asc">{t("users.directory.order.ascending")}</SelectItem>
                  <SelectItem value="desc">{t("users.directory.order.descending")}</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
          </div>
        </CardContent>
      </Card>

      {actionError ? (
        <Alert tone="danger">
          <AlertTitle>{t("users.directory.actionErrorTitle")}</AlertTitle>
          <AlertDescription>{actionError}</AlertDescription>
        </Alert>
      ) : null}

      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(record) => record.id}
        isLoading={usersQuery.isLoading}
        caption={t("users.directory.caption")}
        errorState={
          usersQuery.isError ? (
            <ErrorState
              title={t("users.directory.errorTitle")}
              description={
                usersQuery.error
                  ? resolveSettingsError(usersQuery.error, t)
                  : t("errors.generic")
              }
              onRetry={() => void usersQuery.refetch()}
              retryLabel={tCommon("retry")}
            />
          ) : undefined
        }
        emptyState={emptyState}
        footer={
          meta ? (
            <Pagination meta={meta} onPageChange={setPage} disabled={usersQuery.isFetching} />
          ) : undefined
        }
      />

      {canManage ? (
        <UserFormSheet
          open={formOpen}
          onOpenChange={handleFormOpenChange}
          user={editingUser}
          currentUserId={currentUser?.id ?? ""}
          onSaved={() => {
            setActionError(null);
            if (!editingUser) {
              setPage(1);
            }
          }}
        />
      ) : null}

      {canManage ? (
        <ConfirmDialog
          open={deactivateTarget !== null}
          onOpenChange={(open) => {
            if (!open) {
              setDeactivateTarget(null);
            }
          }}
          title={t("users.directory.deactivateTitle", {
            name: deactivateTarget?.name ?? "",
          })}
          description={t("users.directory.deactivateDescription", {
            name: deactivateTarget?.name ?? "",
          })}
          confirmLabel={t("users.directory.deactivateConfirm")}
          cancelLabel={tCommon("cancel")}
          workingLabel={t("users.directory.deactivateWorking")}
          onConfirm={handleDeactivate}
        />
      ) : null}
    </div>
  );
}
