"use client";

import { ShieldAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { DocumentsAvatarCard } from "./documents-avatar-card";
import { DocumentsDirectory } from "./documents-directory";
import {
  DocumentsAccessState,
  DocumentsFeatureState,
  DocumentsSkeleton,
} from "./documents-states";

export function DocumentsPage() {
  const t = useTranslations("documents");
  const { can } = useAuth();
  const { overview, hasFeature, isLoading } = useSubscription();

  const canRead = can(PERMISSIONS.DOCUMENT_READ);
  const canSelf = can(PERMISSIONS.DOCUMENT_SELF);
  const header = {
    eyebrow: t("header.eyebrow"),
    title: t("header.title"),
    description: t("header.description"),
  };

  if (!canRead && !canSelf) {
    return <DocumentsAccessState header={header} />;
  }

  if (isLoading && !overview) {
    return <DocumentsSkeleton header={header} loadingLabel={t("loading")} />;
  }

  if (overview && !hasFeature("documents")) {
    return <DocumentsFeatureState header={header} />;
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={header.eyebrow}
        title={header.title}
        description={header.description}
      />
      {canSelf ? <DocumentsAvatarCard /> : null}
      {canRead ? (
        <DocumentsDirectory />
      ) : (
        <Card>
          <EmptyState
            icon={ShieldAlert}
            title={t("access.directoryRestrictedTitle")}
            description={t("access.directoryRestrictedDescription")}
            action={
              <Button asChild variant="outline">
                <Link href="/dashboard">{t("access.action")}</Link>
              </Button>
            }
          />
        </Card>
      )}
    </div>
  );
}
