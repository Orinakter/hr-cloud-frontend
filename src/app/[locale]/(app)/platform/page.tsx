import { getTranslations } from "next-intl/server";
import { resolveLocale } from "@/i18n/server";
import { PageHeader } from "@/components/shared/page-header";

export default async function PlatformPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: "platform" });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("title")} description={t("description")} />
    </div>
  );
}
