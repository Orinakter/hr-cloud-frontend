"use client";

import { useQuery } from "@tanstack/react-query";
import { ShieldAlert } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { Link } from "@/i18n/navigation";
import { getOrganization, getOrganizationSettings } from "@/lib/api/organization";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { formatDate } from "@/lib/utils/format";
import { OrganizationHeadcountCard } from "./organization-headcount-card";
import { OrganizationProfileCard } from "./organization-profile-card";
import { OrganizationSettingsCard } from "./organization-settings-card";
import { resolveOrganizationError } from "./organization-errors";
import type { Organization, OrganizationSettings } from "@/types/api";

export function OrganizationOverview() {
  const t = useTranslations("organization");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const { can } = useAuth();

  const canReadOrganization = can(PERMISSIONS.ORG_READ);
  const canUpdateOrganization = can(PERMISSIONS.ORG_UPDATE);
  const canReadSettings = can(PERMISSIONS.SETTINGS_READ);
  const canUpdateSettings = can(PERMISSIONS.SETTINGS_UPDATE);

  const organizationQuery = useQuery<Organization>({
    queryKey: queryKeys.organization.detail,
    queryFn: getOrganization,
    enabled: canReadOrganization,
    retry: false,
  });

  const settingsQuery = useQuery<OrganizationSettings>({
    queryKey: queryKeys.organization.settings,
    queryFn: getOrganizationSettings,
    enabled: canReadOrganization && canReadSettings,
    retry: false,
  });

  const header = (
    <PageHeader
      eyebrow={t("header.eyebrow")}
      title={t("header.title")}
      description={t("header.description")}
    />
  );

  if (!canReadOrganization) {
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

  if (organizationQuery.isLoading) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <div role="status" aria-live="polite" className="flex flex-col gap-4">
          <span className="sr-only">{t("loading")}</span>
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-72 w-full rounded-xl" />
          <Skeleton className="h-80 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (organizationQuery.isError || !organizationQuery.data) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <Card>
          <ErrorState
            title={t("loadErrorTitle")}
            description={
              organizationQuery.error
                ? resolveOrganizationError(organizationQuery.error, t)
                : t("errors.generic")
            }
            onRetry={() => void organizationQuery.refetch()}
            retryLabel={tCommon("retry")}
          />
        </Card>
      </div>
    );
  }

  const organization = organizationQuery.data;
  const settingsKey = settingsQuery.data
    ? [
        settingsQuery.data.currency,
        settingsQuery.data.timezone,
        settingsQuery.data.locale,
        settingsQuery.data.dateFormat,
        settingsQuery.data.weekStartDay,
        settingsQuery.data.fiscalYearStartMonth,
        settingsQuery.data.workingDays.join(","),
      ].join("|")
    : "none";

  return (
    <div className="flex flex-col gap-6">
      {header}

      <Card>
        <CardContent className="grid gap-4 p-5 sm:grid-cols-3 sm:p-6">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              {t("workspace.slugLabel")}
            </p>
            <p className="mt-1 truncate font-mono text-sm text-foreground">{organization.slug}</p>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              {t("workspace.createdLabel")}
            </p>
            <p className="mt-1 text-sm text-foreground">
              {formatDate(organization.createdAt, locale, {
                year: "numeric",
                month: "short",
                day: "numeric",
              })}
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              {t("workspace.planLabel")}
            </p>
            <p className="mt-1 truncate text-sm text-foreground">
              {organization.subscription?.plan.name ?? t("workspace.noPlan")}
            </p>
          </div>
        </CardContent>
      </Card>

      <OrganizationProfileCard
        key={`${organization.id}:${organization.updatedAt}`}
        organization={organization}
        canEdit={canUpdateOrganization}
      />

      {!canReadSettings ? (
        <Card>
          <EmptyState
            compact
            icon={ShieldAlert}
            title={t("settings.noAccessTitle")}
            description={t("settings.noAccessDescription")}
          />
        </Card>
      ) : settingsQuery.isLoading ? (
        <div role="status" aria-live="polite">
          <span className="sr-only">{t("settings.loading")}</span>
          <Skeleton className="h-96 w-full rounded-xl" />
        </div>
      ) : settingsQuery.isError ? (
        <Card>
          <ErrorState
            title={t("settings.errorLoadTitle")}
            description={
              settingsQuery.error
                ? resolveOrganizationError(settingsQuery.error, t)
                : t("errors.generic")
            }
            onRetry={() => void settingsQuery.refetch()}
            retryLabel={tCommon("retry")}
          />
        </Card>
      ) : settingsQuery.data ? (
        <OrganizationSettingsCard
          key={settingsKey}
          settings={settingsQuery.data}
          canEdit={canUpdateSettings}
        />
      ) : null}

      <OrganizationHeadcountCard />
    </div>
  );
}
