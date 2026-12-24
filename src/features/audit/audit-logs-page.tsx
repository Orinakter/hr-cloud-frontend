"use client";

import { useTranslations } from "next-intl";
import { PageHeader } from "@/components/shared/page-header";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { AuditLogsDirectory } from "./audit-logs-directory";
import {
  AuditLogsAccessState,
  AuditLogsFeatureState,
  AuditLogsSkeleton,
} from "./audit-states";

export function AuditLogsPage() {
  const t = useTranslations("auditLogs");
  const { can } = useAuth();
  const { overview, hasFeature, isLoading } = useSubscription();

  const canRead = can(PERMISSIONS.AUDIT_READ);
  const header = {
    eyebrow: t("header.eyebrow"),
    title: t("header.title"),
    description: t("header.description"),
  };

  if (!canRead) {
    return <AuditLogsAccessState header={header} />;
  }

  if (isLoading && !overview) {
    return <AuditLogsSkeleton header={header} loadingLabel={t("loading")} />;
  }

  if (overview && !hasFeature("audit_logs")) {
    return <AuditLogsFeatureState header={header} />;
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={header.eyebrow}
        title={header.title}
        description={header.description}
      />
      <AuditLogsDirectory />
    </div>
  );
}
