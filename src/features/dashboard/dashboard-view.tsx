"use client";

import { ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { CompanyDashboard } from "./company-dashboard";
import { EmployeeDashboard } from "./employee-dashboard";

/** Role-aware dashboard entry: platform owners, company analysts and employees each get a tailored view. */
export function DashboardView() {
  const t = useTranslations("dashboard.platform");
  const { isPlatformOwner, can } = useAuth();

  if (isPlatformOwner) {
    return (
      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-navy/8 text-brand-navy dark:bg-white/8 dark:text-foreground"
            >
              <ShieldCheck className="size-5" />
            </span>
            <div className="min-w-0">
              <CardTitle>{t("title")}</CardTitle>
              <CardDescription className="mt-1 max-w-2xl">{t("description")}</CardDescription>
            </div>
          </div>
          <Button asChild size="sm" className="shrink-0 self-start">
            <Link href="/platform">{t("action")}</Link>
          </Button>
        </CardHeader>
        <CardContent />
      </Card>
    );
  }

  if (can(PERMISSIONS.ANALYTICS_VIEW)) {
    return <CompanyDashboard />;
  }

  return <EmployeeDashboard />;
}
