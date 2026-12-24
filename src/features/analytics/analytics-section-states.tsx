"use client";

import type { LucideIcon } from "lucide-react";
import { ShieldAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";

interface AnalyticsSectionHeadingProps {
  id: string;
  title: string;
  description: string;
}

export function AnalyticsSectionHeading({
  id,
  title,
  description,
}: AnalyticsSectionHeadingProps) {
  return (
    <div>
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
  );
}

export function AnalyticsLoadingCard({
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

export function AnalyticsErrorCard({
  description,
  onRetry,
}: {
  description: string;
  onRetry: () => void;
}) {
  const t = useTranslations("analytics");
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

export function AnalyticsForbiddenCard() {
  const t = useTranslations("analytics");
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

export function AnalyticsEmptyCard({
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
