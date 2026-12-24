"use client";

import { ShieldAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";

export interface NotificationsStateHeader {
  eyebrow: string;
  title: string;
  description: string;
}

interface NotificationsAccessStateProps {
  header?: NotificationsStateHeader;
  title?: string;
  description?: string;
  actionLabel?: string;
}

export function NotificationsAccessState({
  header,
  title,
  description,
  actionLabel,
}: NotificationsAccessStateProps) {
  const t = useTranslations("notifications");
  const resolvedTitle = title ?? t("access.title");
  const resolvedDescription = description ?? t("access.description");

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
              <Link href="/dashboard">{actionLabel ?? t("access.action")}</Link>
            </Button>
          }
        />
      </Card>
    </div>
  );
}
