import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { normalizeLocale } from "@/i18n/server";
import { normalizeCheckoutFeedback } from "@/features/billing/billing-config";
import { SubscriptionPage } from "@/features/billing/subscription-page";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale: normalizeLocale(locale),
    namespace: "meta.pages.settingsSubscription",
  });
  return {
    title: t("title"),
    description: t("description"),
    robots: { index: false, follow: false },
  };
}

export default async function SettingsSubscriptionRoutePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const checkout = Array.isArray(query.checkout) ? query.checkout[0] : query.checkout;
  const feedback = normalizeCheckoutFeedback(checkout);

  return <SubscriptionPage initialFeedback={feedback} />;
}
