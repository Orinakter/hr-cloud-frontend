"use client";

import { ShieldAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";

export type BillingAccessReason = "forbidden" | "platform" | "noOrganization";

interface BillingAccessStateProps {
  reason: BillingAccessReason;
}

const ACCESS_KEY_PREFIX: Record<BillingAccessReason, string> = {
  forbidden: "forbidden",
  platform: "platform",
  noOrganization: "noOrganization",
};

export function BillingAccessState({ reason }: BillingAccessStateProps) {
  const t = useTranslations("subscription");
  const prefix = ACCESS_KEY_PREFIX[reason];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t("eyebrow")}
        title={t(`access.${prefix}Title`)}
        description={t(`access.${prefix}Description`)}
      />
      <Card>
        <EmptyState
          icon={ShieldAlert}
          title={t(`access.${prefix}Title`)}
          description={t(`access.${prefix}Description`)}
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
