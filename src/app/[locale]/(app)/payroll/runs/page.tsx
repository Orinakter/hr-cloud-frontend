import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { normalizeLocale } from "@/i18n/server";
import { PayrollRunsDirectory } from "@/features/payroll/runs/payroll-runs-directory";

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
    title: t("title"),
    description: t("description"),
    robots: { index: false, follow: false },
  };
}

export default function PayrollRunsPage() {
  return <PayrollRunsDirectory />;
}
