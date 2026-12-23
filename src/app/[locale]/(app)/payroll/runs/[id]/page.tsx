import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { normalizeLocale } from "@/i18n/server";
import { PayrollRunDetail } from "@/features/payroll/runs/payroll-run-detail";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale: normalizeLocale(locale),
    namespace: "meta.pages.payrollRuns",
  });
  return {
    title: t("detailTitle"),
    description: t("detailDescription"),
    robots: { index: false, follow: false },
  };
}

export default async function PayrollRunDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PayrollRunDetail runId={id} />;
}
