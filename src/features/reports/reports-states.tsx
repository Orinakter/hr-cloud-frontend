"use client";

import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { ShieldAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { FeatureLockedCard } from "@/features/dashboard/feature-locked-card";

export interface ReportsStateHeader {
  eyebrow: string;
  title: string;
  description: string;
}

interface ReportsSkeletonProps {
  header?: ReportsStateHeader;
  loadingLabel?: string;
}

export function ReportsSkeleton({
  header,
  loadingLabel,
}: ReportsSkeletonProps) {
  const t = useTranslations("reports");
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
        <div className="space-y-3 p-4 sm:p-5">
          <Skeleton className="h-10 w-full max-w-sm" />
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: 3 }, (_, index) => (
              <Skeleton key={index} className="h-8 w-28" />
            ))}
          </div>
        </div>
      </Card>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-28 w-full rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-[320px] w-full rounded-xl" />
    </div>
  );
}

interface ReportsAccessStateProps {
  header?: ReportsStateHeader;
}

export function ReportsAccessState({ header }: ReportsAccessStateProps) {
  const t = useTranslations("reports");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={header?.eyebrow ?? t("header.eyebrow")}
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

interface ReportsFeatureStateProps {
  header?: ReportsStateHeader;
}

export function ReportsFeatureState({ header }: ReportsFeatureStateProps) {
  const t = useTranslations("reports");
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

interface ReportsSectionHeadingProps {
  id: string;
  title: string;
  description: string;
  action?: ReactNode;
}

export function ReportsSectionHeading({
  id,
  title,
  description,
  action,
}: ReportsSectionHeadingProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <h2
          id={id}
          className="font-display text-lg font-semibold tracking-tight text-foreground"
        >
          {title}
        </h2>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function ReportsLoadingCard({
  loadingLabel,
}: {
  loadingLabel: string;
}) {
  return (
    <Card>
      <div
        role="status"
        aria-label={loadingLabel}
        className="flex h-[280px] w-full items-center justify-center p-5"
      >
        <Skeleton className="h-full w-full" />
      </div>
    </Card>
  );
}

export function ReportsErrorCard({
  description,
  onRetry,
}: {
  description: string;
  onRetry: () => void;
}) {
  const t = useTranslations("reports");
  const tCommon = useTranslations("common");
  return (
    <Card>
      <ErrorState
        compact
        title={t("errors.title")}
        description={description}
        onRetry={onRetry}
        retryLabel={tCommon("retry")}
      />
    </Card>
  );
}

export function ReportsForbiddenCard() {
  const t = useTranslations("reports");
  return (
    <Card>
      <EmptyState
        compact
        icon={ShieldAlert}
        title={t("access.forbiddenTitle")}
        description={t("access.forbiddenDescription")}
        action={
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard">{t("access.action")}</Link>
          </Button>
        }
      />
    </Card>
  );
}

export function ReportsEmptyCard({
  icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
}) {
  return (
    <Card>
      <EmptyState icon={icon} title={title} description={description} />
    </Card>
  );
}
