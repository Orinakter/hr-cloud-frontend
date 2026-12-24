"use client";

import { useTranslations } from "next-intl";
import { PageHeader } from "@/components/shared/page-header";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { NotificationsDirectory } from "./notifications-directory";
import { NotificationsAccessState } from "./notifications-states";

export function NotificationsPage() {
  const t = useTranslations("notifications");
  const { can } = useAuth();

  if (!can(PERMISSIONS.NOTIFICATION_READ)) {
    return <NotificationsAccessState />;
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t("header.eyebrow")}
        title={t("header.title")}
        description={t("header.description")}
      />
      <NotificationsDirectory />
    </div>
  );
}
