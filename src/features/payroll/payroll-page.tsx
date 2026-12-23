"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, Layers, Users, Wallet } from "lucide-react";
import { useTranslations } from "next-intl";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/shared/page-header";
import { getOrganization, getOrganizationSettings } from "@/lib/api/organization";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { EmployeeSalariesDirectory } from "./employee-salaries-directory";
import { MyPayrollSection } from "./my-payroll-section";
import { normalizeCurrency } from "./payroll-config";
import { PayrollOverview } from "./payroll-overview";
import {
  PayrollAccessState,
  PayrollFeatureState,
  PayrollSkeleton,
} from "./payroll-states";
import { SalaryComponentsDirectory } from "./salary-components-directory";

type PayrollTab = "overview" | "components" | "salaries" | "my";

export function PayrollPage() {
  const t = useTranslations("payroll");
  const { can } = useAuth();
  const { overview, hasFeature, isLoading } = useSubscription();
  const [tab, setTab] = useState<string | null>(null);

  const canRead = can(PERMISSIONS.PAYROLL_READ);
  const canManage = can(PERMISSIONS.PAYROLL_MANAGE);
  const canSelf = can(PERMISSIONS.PAYROLL_SELF);
  const canReadSettings = can(PERMISSIONS.SETTINGS_READ);
  const canReadOrganization = can(PERMISSIONS.ORG_READ);

  const settingsQuery = useQuery({
    queryKey: queryKeys.organization.settings,
    queryFn: getOrganizationSettings,
    enabled: canReadSettings && (canRead || canSelf),
    retry: false,
    staleTime: 5 * 60_000,
  });

  const organizationQuery = useQuery({
    queryKey: queryKeys.organization.detail,
    queryFn: getOrganization,
    enabled: !canReadSettings && canReadOrganization && (canRead || canSelf),
    retry: false,
    staleTime: 5 * 60_000,
  });

  if (!canRead && !canSelf && !canManage) {
    return <PayrollAccessState />;
  }

  if (isLoading && !overview) {
    return <PayrollSkeleton />;
  }

  if (overview && !hasFeature("payroll")) {
    return <PayrollFeatureState />;
  }

  if (!canRead && !canSelf) {
    return <PayrollAccessState />;
  }

  const currency = normalizeCurrency(
    settingsQuery.data?.currency ?? organizationQuery.data?.settings?.currency,
  );
  const defaultTab: PayrollTab = canRead ? "overview" : "my";
  const allowedTabs: PayrollTab[] = [
    ...(canRead ? (["overview", "components", "salaries"] as const) : []),
    ...(canSelf ? (["my"] as const) : []),
  ];
  const activeTab =
    tab !== null && (allowedTabs as readonly string[]).includes(tab)
      ? (tab as PayrollTab)
      : defaultTab;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t("header.eyebrow")}
        title={t("header.title")}
        description={t("header.description")}
      />
      <Tabs value={activeTab} onValueChange={setTab}>
        <TabsList aria-label={t("tabs.label")}>
          {canRead ? (
            <>
              <TabsTrigger value="overview">
                <BarChart3 aria-hidden="true" />
                {t("tabs.overview")}
              </TabsTrigger>
              <TabsTrigger value="components">
                <Layers aria-hidden="true" />
                {t("tabs.components")}
              </TabsTrigger>
              <TabsTrigger value="salaries">
                <Users aria-hidden="true" />
                {t("tabs.salaries")}
              </TabsTrigger>
            </>
          ) : null}
          {canSelf ? (
            <TabsTrigger value="my">
              <Wallet aria-hidden="true" />
              {t("tabs.my")}
            </TabsTrigger>
          ) : null}
        </TabsList>

        {canRead ? (
          <>
            <TabsContent value="overview">
              <PayrollOverview currency={currency} />
            </TabsContent>
            <TabsContent value="components">
              <SalaryComponentsDirectory currency={currency} />
            </TabsContent>
            <TabsContent value="salaries">
              <EmployeeSalariesDirectory currency={currency} />
            </TabsContent>
          </>
        ) : null}
        {canSelf ? (
          <TabsContent value="my">
            <MyPayrollSection />
          </TabsContent>
        ) : null}
      </Tabs>
    </div>
  );
}
