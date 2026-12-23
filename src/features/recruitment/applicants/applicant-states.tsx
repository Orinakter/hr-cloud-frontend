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

export function RecruitmentApplicantsSkeleton() {
  const t = useTranslations("recruitment");
  return (
    <div className="flex flex-col gap-6" role="status" aria-live="polite">
      <span className="sr-only">{t("applicants.loading")}</span>
      <PageHeader
        eyebrow={t("applicantsHeader.eyebrow")}
        title={t("applicantsHeader.title")}
        description={t("applicantsHeader.description")}
      />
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
              <Skeleton className="h-4 flex-1" />
              <Skeleton className="hidden h-4 w-24 sm:block" />
              <Skeleton className="h-6 w-16 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function RecruitmentApplicantsAccessState() {
  const t = useTranslations("recruitment");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t("applicantsHeader.eyebrow")}
        title={t("access.title")}
        description={t("applicantAccessDescription")}
      />
      <Card>
        <EmptyState
          icon={ShieldAlert}
          title={t("access.title")}
          description={t("applicantAccessDescription")}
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

export function RecruitmentApplicantsFeatureState() {
  const t = useTranslations("recruitment");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t("applicantsHeader.eyebrow")}
        title={t("applicantsHeader.title")}
        description={t("applicantsHeader.description")}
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
