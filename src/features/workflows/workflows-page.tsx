"use client";

import { useTranslations } from "next-intl";
import { PageHeader } from "@/components/shared/page-header";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { WorkflowsDirectory } from "./workflows-directory";
import {
  WorkflowsAccessState,
  WorkflowsFeatureState,
  WorkflowsSkeleton,
} from "./workflows-states";

export function WorkflowsPage() {
  const t = useTranslations("workflows");
  const { can } = useAuth();
  const { overview, hasFeature, isLoading } = useSubscription();

  const canRead = can(PERMISSIONS.WORKFLOW_READ);
  const header = {
    eyebrow: t("header.eyebrow"),
    title: t("header.title"),
    description: t("header.description"),
  };

  if (!canRead) {
    return <WorkflowsAccessState header={header} />;
  }

  if (isLoading && !overview) {
    return <WorkflowsSkeleton header={header} loadingLabel={t("loading")} />;
  }

  if (overview && !hasFeature("workflows")) {
    return <WorkflowsFeatureState header={header} />;
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={header.eyebrow}
        title={header.title}
        description={header.description}
      />
      <WorkflowsDirectory />
    </div>
  );
}
