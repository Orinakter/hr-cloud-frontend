import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { normalizeLocale } from "@/i18n/server";
import { RecruitmentJobsDirectory } from "@/features/recruitment/jobs/recruitment-jobs-directory";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale: normalizeLocale(locale),
    namespace: "meta.pages.recruitment",
  });
  return {
    title: t("title"),
    description: t("description"),
    robots: { index: false, follow: false },
  };
}

export default function RecruitmentJobsPage() {
  return <RecruitmentJobsDirectory />;
}
