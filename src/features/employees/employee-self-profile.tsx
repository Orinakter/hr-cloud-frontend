"use client";

import { useQuery } from "@tanstack/react-query";
import { ShieldAlert, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { getMyEmployee } from "@/lib/api/employees";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { FeatureLockedCard } from "@/features/dashboard/feature-locked-card";
import { resolveEmployeeError } from "./employee-errors";
import { EmployeeProfile } from "./employee-profile";

function SelfProfileSkeleton({ label }: { label: string }) {
  return (
    <div className="flex flex-col gap-6" role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <Skeleton className="h-10 w-64" />
      <Card>
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
          <Skeleton className="size-14 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-4 w-32" />
          </div>
        </CardContent>
      </Card>
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-64 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    </div>
  );
}

function SelfProfileContent() {
  const t = useTranslations("employees");
  const tCommon = useTranslations("common");

  const employeeQuery = useQuery({
    queryKey: queryKeys.employees.me,
    queryFn: getMyEmployee,
    retry: false,
  });

  if (employeeQuery.isLoading) {
    return <SelfProfileSkeleton label={t("self.loading")} />;
  }

  const header = (
    <PageHeader
      title={t("self.title")}
      description={t("self.description")}
      eyebrow={t("self.eyebrow")}
    />
  );

  if (employeeQuery.isError) {
    const notFound =
      employeeQuery.error instanceof Error &&
      "status" in employeeQuery.error &&
      employeeQuery.error.status === 404;

    return (
      <div className="flex flex-col gap-6">
        {header}
        <Card>
          {notFound ? (
            <EmptyState
              icon={UserRound}
              title={t("self.emptyTitle")}
              description={t("self.emptyDescription")}
              action={
                <Button asChild variant="outline">
                  <Link href="/dashboard">{tCommon("goHome")}</Link>
                </Button>
              }
            />
          ) : (
            <ErrorState
              title={t("self.errorTitle")}
              description={resolveEmployeeError(employeeQuery.error, t)}
              onRetry={() => void employeeQuery.refetch()}
              retryLabel={tCommon("retry")}
            />
          )}
        </Card>
      </div>
    );
  }

  if (!employeeQuery.data) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <Card>
          <EmptyState
            icon={UserRound}
            title={t("self.emptyTitle")}
            description={t("self.emptyDescription")}
          />
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {header}
      <EmployeeProfile employee={employeeQuery.data} />
      <Card>
        <CardContent className="p-5 text-sm leading-relaxed text-muted-foreground sm:p-6">
          {t("self.updateHint")}
        </CardContent>
      </Card>
    </div>
  );
}

export function EmployeeSelfProfile() {
  const t = useTranslations("employees");
  const tCommon = useTranslations("common");
  const { can } = useAuth();
  const { overview, hasFeature, isLoading } = useSubscription();

  if (!can(PERMISSIONS.EMPLOYEE_SELF)) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t("access.title")} description={t("access.description")} />
        <Card>
          <EmptyState
            icon={ShieldAlert}
            title={t("access.title")}
            description={t("access.description")}
            action={
              <Button asChild variant="outline">
                <Link href="/dashboard">{tCommon("goHome")}</Link>
              </Button>
            }
          />
        </Card>
      </div>
    );
  }

  if (isLoading && !overview) {
    return <SelfProfileSkeleton label={t("self.loading")} />;
  }

  if (overview && !hasFeature("core_hr")) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t("self.title")} description={t("self.description")} />
        <FeatureLockedCard
          title={t("access.featureTitle")}
          description={t("access.featureDescription")}
          actionLabel={t("access.featureAction")}
          actionHref="/settings/subscription"
        />
      </div>
    );
  }

  return <SelfProfileContent />;
}
