import type { Metadata } from "next";
import { ArrowRight, HelpCircle } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { normalizeLocale, resolveLocale } from "@/i18n/server";
import { buildLocalizedMetadata } from "@/lib/utils/metadata";
import { Link } from "@/i18n/navigation";
import { FadeUp } from "@/components/shared/motion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FaqAccordion } from "@/features/marketing/faq-accordion";

const FAQ_KEYS = ["q1", "q2", "q3", "q4", "q5", "q6", "q7", "q8"] as const;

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
    path: "/faq",
    title: t("faq.title"),
    description: t("faq.description"),
  });
}

export default async function FaqPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: "faqPage" });

  const items = FAQ_KEYS.map((key) => ({
    id: key,
    question: t(`items.${key}.question`),
    answer: t(`items.${key}.answer`),
  }));

  return (
    <>
      <section className="relative overflow-hidden border-b border-border bg-surface">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-24 size-80 rounded-full bg-primary-soft/70 blur-3xl"
        />
        <div className="relative mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <FadeUp className="mx-auto max-w-2xl text-center">
            <Badge variant="teal" size="lg" className="mb-4">
              {t("hero.eyebrow")}
            </Badge>
            <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight text-foreground sm:text-5xl">
              {t("hero.title")}
            </h1>
            <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
              {t("hero.description")}
            </p>
          </FadeUp>
        </div>
      </section>

      <section className="mx-auto w-full max-w-4xl px-4 py-14 sm:px-6 lg:py-20">
        <FadeUp>
          <Card className="px-5 py-2 sm:px-8">
            <FaqAccordion items={items} />
          </Card>
        </FadeUp>

        <FadeUp delay={0.05} className="mt-8">
          <Card className="border-primary/25 bg-primary-soft/40">
            <CardContent className="flex flex-col items-start gap-5 pt-6 sm:flex-row sm:items-center sm:justify-between sm:pt-6">
              <div className="flex items-start gap-3.5">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-surface text-primary shadow-xs">
                  <HelpCircle className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-display text-lg font-semibold text-foreground">
                    {t("more.title")}
                  </h2>
                  <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted-foreground">
                    {t("more.description")}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <Button asChild>
                  <Link href="/contact">
                    {t("more.primary")}
                    <ArrowRight aria-hidden="true" />
                  </Link>
                </Button>
                <Button variant="outline" asChild>
                  <Link href="/pricing">{t("more.secondary")}</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </FadeUp>
      </section>
    </>
  );
}
