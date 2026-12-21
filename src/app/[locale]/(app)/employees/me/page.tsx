import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { normalizeLocale } from "@/i18n/server";
import { EmployeeSelfProfile } from "@/features/employees/employee-self-profile";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale: normalizeLocale(locale),
    namespace: "meta.pages.employees",
  });
  return {
    title: t("selfTitle"),
    description: t("selfDescription"),
    robots: { index: false, follow: false },
  };
}

export default function EmployeeSelfPage() {
  return <EmployeeSelfProfile />;
}
