import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { normalizeLocale } from "@/i18n/server";
import { EmployeeDetail } from "@/features/employees/employee-detail";

const EMPLOYEE_ID_PATTERN = /^[A-Za-z0-9_-]{1,100}$/;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale: normalizeLocale(locale),
    namespace: "meta.pages.employees",
  });
  return {
    title: t("detailTitle"),
    description: t("detailDescription"),
    robots: { index: false, follow: false },
  };
}

export default async function EmployeeDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { id } = await params;
  if (!EMPLOYEE_ID_PATTERN.test(id)) {
    notFound();
  }
  return <EmployeeDetail employeeId={id} />;
}
