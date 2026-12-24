"use client";

import { ShieldAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";

export function UsersAccessState() {
  const t = useTranslations("settings");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t("users.eyebrow")}
        title={t("users.access.title")}
        description={t("users.access.description")}
      />
      <Card>
        <EmptyState
          icon={ShieldAlert}
          title={t("users.access.title")}
          description={t("users.access.description")}
          action={
            <Button asChild variant="outline">
              <Link href="/dashboard">{t("users.access.action")}</Link>
            </Button>
          }
        />
      </Card>
    </div>
  );
}
