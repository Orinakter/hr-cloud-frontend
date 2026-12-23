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

export interface DocumentsStateHeader {
  eyebrow: string;
  title: string;
  description: string;
}

interface DocumentsSkeletonProps {
  header?: DocumentsStateHeader;
  loadingLabel?: string;
}

export function DocumentsSkeleton({
  header,
  loadingLabel,
}: DocumentsSkeletonProps) {
  const t = useTranslations("documents");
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
      <div className="grid gap-4 lg:grid-cols-2">
        {Array.from({ length: 2 }, (_, index) => (
          <Skeleton key={index} className="h-36 w-full rounded-xl" />
        ))}
      </div>
      <Card>
        <CardContent className="space-y-3 p-4 sm:p-5">
          <Skeleton className="h-10 w-full max-w-sm" />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} className="h-10 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
        <div className="space-y-3 p-4">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="flex items-center gap-3">
              <Skeleton className="size-8 shrink-0 rounded-lg" />
              <Skeleton className="h-4 flex-1" />
              <Skeleton className="hidden h-4 w-24 sm:block" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

interface DocumentsAccessStateProps {
  header?: DocumentsStateHeader;
  title?: string;
  description?: string;
  actionLabel?: string;
}

export function DocumentsAccessState({
  header,
  title,
  description,
  actionLabel,
}: DocumentsAccessStateProps) {
  const t = useTranslations("documents");
  const resolvedEyebrow = header?.eyebrow ?? t("header.eyebrow");
  const resolvedTitle = title ?? header?.title ?? t("access.title");
  const resolvedDescription =
    description ?? header?.description ?? t("access.description");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={resolvedEyebrow}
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

interface DocumentsFeatureStateProps {
  header?: DocumentsStateHeader;
}

export function DocumentsFeatureState({
  header,
}: DocumentsFeatureStateProps) {
  const t = useTranslations("documents");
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
