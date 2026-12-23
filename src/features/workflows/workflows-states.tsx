"use client";

import { ShieldAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { FeatureLockedCard } from "@/features/dashboard/feature-locked-card";

export interface WorkflowsStateHeader {
  eyebrow: string;
  title: string;
  description: string;
}

interface WorkflowsSkeletonProps {
  header?: WorkflowsStateHeader;
  loadingLabel?: string;
}

export function WorkflowsSkeleton({
  header,
  loadingLabel,
}: WorkflowsSkeletonProps) {
  const t = useTranslations("workflows");
  const resolvedHeader = header ?? {
    eyebrow: t("header.eyebrow"),
    title: t("header.title"),
    description: t("header.description"),
  };
  return (
    <div className="flex flex-col gap-6" role="status" aria-live="polite">
      <span className="sr-only">{loadingLabel ?? t("loading")}</span>
      <PageHeader
        eyebrow={resolvedHeader.eyebrow}
        title={resolvedHeader.title}
        description={resolvedHeader.description}
      />
      <Card>
        <CardContent className="space-y-3 p-4 sm:p-5">
          <Skeleton className="h-10 w-full max-w-sm" />
          <div className="grid gap-3 sm:grid-cols-3">
            {Array.from({ length: 3 }, (_, index) => (
              <Skeleton key={index} className="h-10 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
        <div className="space-y-3 p-4">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="flex items-center gap-3">
              <Skeleton className="h-4 flex-1" />
              <Skeleton className="hidden h-4 w-32 sm:block" />
              <Skeleton className="h-4 w-16" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

interface WorkflowsAccessStateProps {
  header?: WorkflowsStateHeader;
  title?: string;
  description?: string;
  actionLabel?: string;
}

export function WorkflowsAccessState({
  header,
  title,
  description,
  actionLabel,
}: WorkflowsAccessStateProps) {
  const t = useTranslations("workflows");
  const resolvedTitle = title ?? t("access.title");
  const resolvedDescription =
    description ?? t("access.description");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={header?.eyebrow ?? t("header.eyebrow")}
        title={resolvedTitle}
        description={resolvedDescription}
      />
      <Card>
        <EmptyState
          icon={ShieldAlert}
          title={resolvedTitle}
          description={resolvedDescription}
          action={
            <Button asChild variant="outline">
              <Link href="/dashboard">
                {actionLabel ?? t("access.action")}
              </Link>
            </Button>
          }
        />
      </Card>
    </div>
  );
}

interface WorkflowsFeatureStateProps {
  header?: WorkflowsStateHeader;
}

export function WorkflowsFeatureState({
  header,
}: WorkflowsFeatureStateProps) {
  const t = useTranslations("workflows");
  const resolvedHeader = header ?? {
    eyebrow: t("header.eyebrow"),
    title: t("header.title"),
    description: t("header.description"),
  };
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={resolvedHeader.eyebrow}
        title={resolvedHeader.title}
        description={resolvedHeader.description}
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
