import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { normalizeLocale, resolveLocale } from "@/i18n/server";
import { buildLocalizedMetadata } from "@/lib/utils/metadata";
import { MarketingCta } from "@/components/marketing/marketing-cta";
import { FadeUp } from "@/components/shared/motion";
import { Badge } from "@/components/ui/badge";
import { PricingPlans } from "@/features/marketing/pricing-plans";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const safeLocale = normalizeLocale(locale);
  const t = await getTranslations({ locale: safeLocale, namespace: "meta.pages" });
  return buildLocalizedMetadata({
    locale: safeLocale,
    path: "/pricing",
    title: t("pricing.title"),
    description: t("pricing.description"),
  });
}

export default async function PricingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: "pricingPage" });

  return (
    <>
      <section className="relative overflow-hidden border-b border-border bg-surface">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 -top-24 size-96 rounded-full bg-brand-teal/10 blur-3xl"
        />
        <div className="relative mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <FadeUp className="mx-auto max-w-3xl text-center">
            <Badge variant="teal" size="lg" className="mb-4">
              {t("hero.eyebrow")}
            </Badge>
            <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight text-foreground sm:text-5xl">
              {t("hero.title")}
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              {t("hero.description")}
            </p>
          </FadeUp>
        </div>
      </section>

      <div className="pt-12 lg:pt-16">
        <PricingPlans />
      </div>

      <MarketingCta
        title={t("cta.title")}
        description={t("cta.description")}
        primary={{ href: "/register", label: t("cta.primary") }}
        secondary={{ href: "/contact", label: t("cta.secondary") }}
      />
    </>
  );
}
