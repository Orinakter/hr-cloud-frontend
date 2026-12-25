"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  History,
  Pencil,
  Plus,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Link, useRouter } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { deleteEmployee, getEmployee, getEmployeeHistory } from "@/lib/api/employees";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { FeatureLockedCard } from "@/features/dashboard/feature-locked-card";
import { HISTORY_PAGE_SIZE } from "./employee-config";
import { resolveEmployeeError } from "./employee-errors";
import { EmployeeFormSheet } from "./employee-form-sheet";
import { AddHistorySheet, HistoryTimeline } from "./employee-history";
import { EmployeeProfile } from "./employee-profile";
import { employeeDisplayName } from "./employee-utils";

function DetailSkeleton({ label }: { label: string }) {
  return (
    <div className="flex flex-col gap-6" role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <div className="flex items-center gap-2">
        <Skeleton className="h-8 w-24" />
      </div>
      <Card>
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
          <Skeleton className="size-14 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-4 w-32" />
          </div>
          <Skeleton className="h-6 w-20 rounded-full" />
        </CardContent>
      </Card>
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-64 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    </div>
  );
}

function DetailAccessState() {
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

function DetailContent({ employeeId }: { employeeId: string }) {
  const t = useTranslations("employees");
  const tCommon = useTranslations("common");
  const queryClient = useQueryClient();
  const router = useRouter();
  const { can } = useAuth();
  const { hasFeature } = useSubscription();

  const canManage = can(PERMISSIONS.EMPLOYEE_MANAGE) && hasFeature("core_hr");
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyPage, setHistoryPage] = useState(1);

  const employeeQuery = useQuery({
    queryKey: queryKeys.employees.detail(employeeId),
    queryFn: () => getEmployee(employeeId),
    retry: false,
  });

  const historyQuery = useQuery({
    queryKey: queryKeys.employees.history(employeeId, {
      page: historyPage,
      limit: HISTORY_PAGE_SIZE,
      sortOrder: "desc",
    }),
    queryFn: () =>
      getEmployeeHistory(employeeId, {
        page: historyPage,
        limit: HISTORY_PAGE_SIZE,
        sortOrder: "desc",
      }),
    enabled: employeeQuery.isSuccess,
    retry: false,
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteEmployee(employeeId),
  });

  const employeeNamePlaceholder = employeeQuery.data
    ? employeeDisplayName(employeeQuery.data)
    : "";

  async function handleDelete() {
    try {
      await deleteMutation.mutateAsync();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.employees.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.departments.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.subscription }),
        queryClient.invalidateQueries({ queryKey: queryKeys.analytics.dashboard }),
      ]);
      queryClient.removeQueries({ queryKey: queryKeys.employees.detail(employeeId) });
      toast.success(t("detail.deleted", { name: employeeNamePlaceholder }));
      router.replace("/employees");
    } catch (error) {
      toast.error(resolveEmployeeError(error, t));
      throw error;
    }
  }

  if (employeeQuery.isLoading) {
    return <DetailSkeleton label={t("detail.loading")} />;
  }

  if (employeeQuery.isError || !employeeQuery.data) {
    return (
      <div className="flex flex-col gap-6">
        <div>
          <Button asChild variant="ghost" size="sm">
            <Link href="/employees">
              <ArrowLeft aria-hidden="true" />
              {t("detail.back")}
            </Link>
          </Button>
        </div>
        <Card>
          <ErrorState
            title={t("detail.errorTitle")}
            description={
              employeeQuery.error
                ? resolveEmployeeError(employeeQuery.error, t)
                : t("errors.generic")
            }
            onRetry={() => void employeeQuery.refetch()}
            retryLabel={tCommon("retry")}
            action={
              <Button asChild variant="outline">
                <Link href="/employees">{t("detail.back")}</Link>
              </Button>
            }
          />
        </Card>
      </div>
    );
  }

  const employee = employeeQuery.data;
  const historyItems = historyQuery.data?.data ?? [];
  const historyMeta = historyQuery.data?.meta;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/employees">
            <ArrowLeft aria-hidden="true" />
            {t("detail.back")}
          </Link>
        </Button>
      </div>

      <PageHeader
        title={employee.fullName}
        description={t("detail.description", { code: employee.employeeCode })}
        eyebrow={t("detail.eyebrow")}
        actions={
          canManage ? (
            <>
              <Button variant="outline" onClick={() => setEditOpen(true)}>
                <Pencil aria-hidden="true" />
                {t("detail.edit")}
              </Button>
              <Button
                variant="outline"
                className="text-danger-strong hover:bg-danger-subtle"
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 aria-hidden="true" />
                {t("detail.delete")}
              </Button>
            </>
          ) : undefined
        }
      />

      <Tabs defaultValue="profile">
        <TabsList aria-label={t("detail.tabs.label")}>
          <TabsTrigger value="profile">{t("detail.tabs.profile")}</TabsTrigger>
          <TabsTrigger value="history">
            {t("detail.tabs.history")}
            {historyMeta && historyMeta.total > 0 ? (
              <Badge variant="muted" size="sm">
                {historyMeta.total}
              </Badge>
            ) : null}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="profile">
          <EmployeeProfile employee={employee} />
        </TabsContent>

        <TabsContent value="history">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <CardTitle>{t("history.title")}</CardTitle>
                <CardDescription>{t("history.description")}</CardDescription>
              </div>
              {canManage ? (
                <Button size="sm" onClick={() => setHistoryOpen(true)}>
                  <Plus aria-hidden="true" />
                  {t("history.add")}
                </Button>
              ) : null}
            </CardHeader>
            <CardContent>
              {historyQuery.isLoading ? (
                <div className="space-y-4" role="status" aria-live="polite">
                  <span className="sr-only">{t("history.loading")}</span>
                  {Array.from({ length: 3 }, (_, index) => (
                    <div key={index} className="flex gap-4">
                      <Skeleton className="size-8 shrink-0 rounded-full" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-40" />
                        <Skeleton className="h-3 w-64" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : historyQuery.isError ? (
                <ErrorState
                  compact
                  title={t("history.errorTitle")}
                  description={
                    historyQuery.error
                      ? resolveEmployeeError(historyQuery.error, t)
                      : t("errors.generic")
                  }
                  onRetry={() => void historyQuery.refetch()}
                  retryLabel={tCommon("retry")}
                />
              ) : historyItems.length === 0 ? (
                <EmptyState
                  compact
                  icon={History}
                  title={t("history.emptyTitle")}
                  description={t("history.emptyDescription")}
                  action={
                    canManage ? (
                      <Button size="sm" onClick={() => setHistoryOpen(true)}>
                        <Plus aria-hidden="true" />
                        {t("history.add")}
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <>
                  <HistoryTimeline items={historyItems} />
                  {historyMeta && historyMeta.totalPages > 1 ? (
                    <div className="mt-6 border-t border-border pt-4">
                      <Pagination
                        meta={historyMeta}
                        onPageChange={setHistoryPage}
                        disabled={historyQuery.isFetching}
                      />
                    </div>
                  ) : null}
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {canManage ? (
        <>
          <EmployeeFormSheet
            open={editOpen}
            onOpenChange={setEditOpen}
            employee={employee}
          />
          <AddHistorySheet
            open={historyOpen}
            onOpenChange={setHistoryOpen}
            employeeId={employee.id}
          />
          <ConfirmDialog
            open={deleteOpen}
            onOpenChange={setDeleteOpen}
            title={t("detail.deleteTitle", { name: employeeDisplayName(employee) })}
            description={t("detail.deleteDescription", { name: employeeDisplayName(employee) })}
            confirmLabel={t("detail.delete")}
            cancelLabel={tCommon("cancel")}
            workingLabel={t("detail.deleteWorking")}
            onConfirm={handleDelete}
          />
        </>
      ) : null}
    </div>
  );
}

export function EmployeeDetail({ employeeId }: { employeeId: string }) {
  const t = useTranslations("employees");
  const { can } = useAuth();
  const { overview, hasFeature, isLoading } = useSubscription();

  if (!can(PERMISSIONS.EMPLOYEE_READ)) {
    return <DetailAccessState />;
  }

  if (isLoading && !overview) {
    return <DetailSkeleton label={t("detail.loading")} />;
  }

  if (overview && !hasFeature("core_hr")) {
    return (
      <div className="flex flex-col gap-6">
        <div>
          <Button asChild variant="ghost" size="sm">
            <Link href="/employees">
              <ArrowLeft aria-hidden="true" />
              {t("detail.back")}
            </Link>
          </Button>
        </div>
        <FeatureLockedCard
          title={t("access.featureTitle")}
          description={t("access.featureDescription")}
          actionLabel={t("access.featureAction")}
          actionHref="/settings/subscription"
        />
      </div>
    );
  }

  return <DetailContent employeeId={employeeId} />;
}
