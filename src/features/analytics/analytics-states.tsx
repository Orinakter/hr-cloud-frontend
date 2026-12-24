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

export interface AnalyticsStateHeader {
  eyebrow: string;
  title: string;
  description: string;
}

interface AnalyticsSkeletonProps {
  header?: AnalyticsStateHeader;
  loadingLabel?: string;
}

export function AnalyticsSkeleton({
  header,
  loadingLabel,
}: AnalyticsSkeletonProps) {
  const t = useTranslations("analytics");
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
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: 5 }, (_, index) => (
              <Skeleton key={index} className="h-8 w-28" />
            ))}
          </div>
        </CardContent>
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

interface AnalyticsAccessStateProps {
  header?: AnalyticsStateHeader;
}

export function AnalyticsAccessState({ header }: AnalyticsAccessStateProps) {
  const t = useTranslations("analytics");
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

interface AnalyticsFeatureStateProps {
  header?: AnalyticsStateHeader;
}

export function AnalyticsFeatureState({ header }: AnalyticsFeatureStateProps) {
  const t = useTranslations("analytics");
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
