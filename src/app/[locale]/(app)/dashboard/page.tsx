import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { normalizeLocale, resolveLocale } from "@/i18n/server";
import { PageHeader } from "@/components/shared/page-header";
import { DashboardView } from "@/features/dashboard/dashboard-view";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale: normalizeLocale(locale),
    namespace: "meta.pages",
  });
  return {
    title: t("dashboard.title"),
    description: t("dashboard.description"),
    robots: { index: false, follow: false },
  };
}

export default async function DashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await resolveLocale(params);
  const tNav = await getTranslations({ locale, namespace: "nav.items" });
  const tMeta = await getTranslations({ locale, namespace: "meta.pages.dashboard" });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={tNav("dashboard")} description={tMeta("description")} />
      <DashboardView />
    </div>
  );
}
