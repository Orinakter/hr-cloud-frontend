import { getTranslations } from "next-intl/server";
import { resolveLocale } from "@/i18n/server";
import { PageHeader } from "@/components/shared/page-header";
import { DashboardWelcome } from "@/features/dashboard/dashboard-welcome";

export default async function DashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await resolveLocale(params);
  const tNav = await getTranslations({ locale, namespace: "nav.items" });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={tNav("dashboard")} />
      <DashboardWelcome />
    </div>
  );
}
