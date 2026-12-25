import type { Metadata } from "next";
import Image from "next/image";
import { CheckCircle2, Compass, ShieldCheck, Sparkles } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { normalizeLocale, resolveLocale } from "@/i18n/server";
import { buildLocalizedMetadata } from "@/lib/utils/metadata";
import { MarketingCta } from "@/components/marketing/marketing-cta";
import { SectionHeading } from "@/components/marketing/section-heading";
import { FadeUp, StaggerGroup, StaggerItem } from "@/components/shared/motion";
import { Badge } from "@/components/ui/badge";

const VALUE_CARDS = [
  { key: "value1", icon: Compass, tone: "bg-primary-soft text-primary" },
  { key: "value2", icon: ShieldCheck, tone: "bg-brand-teal/12 text-brand-teal-ink" },
  { key: "value3", icon: Sparkles, tone: "bg-chart-4/12 text-chart-4" },
] as const;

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
    path: "/about",
    title: t("about.title"),
    description: t("about.description"),
  });
}

export default async function AboutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: "aboutPage" });

  const approachPoints = [
    t("approachPoint1"),
    t("approachPoint2"),
    t("approachPoint3"),
  ];

  return (
    <>
      <section className="relative overflow-hidden border-b border-border bg-surface">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 top-0 size-96 rounded-full bg-primary-soft/70 blur-3xl"
        />
        <div className="relative mx-auto grid w-full max-w-7xl items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:gap-14 lg:px-8 lg:py-20">
          <FadeUp>
            <Badge variant="teal" size="lg" className="mb-4">
              {t("hero.eyebrow")}
            </Badge>
            <h1 className="font-display text-4xl font-extrabold leading-[1.1] tracking-tight text-foreground sm:text-5xl">
              {t("hero.title")}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              {t("hero.description")}
            </p>
            <div className="mt-8 rounded-xl border border-border bg-background/70 p-5">
              <h2 className="font-display text-base font-semibold text-foreground">
                {t("missionTitle")}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {t("missionDescription")}
              </p>
            </div>
          </FadeUp>

          <FadeUp delay={0.08}>
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-border bg-surface-secondary shadow-dialog">
              <Image
                src="/images/about-team.webp"
                alt={t("imageAlt")}
                fill
                priority
                sizes="(min-width: 1024px) 560px, (min-width: 640px) 80vw, 92vw"
                className="object-cover"
              />
            </div>
          </FadeUp>
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <FadeUp>
          <SectionHeading
            eyebrow={t("hero.eyebrow")}
            title={t("valuesTitle")}
            description={t("valuesDescription")}
          />
        </FadeUp>
        <StaggerGroup className="mt-12 grid gap-5 md:grid-cols-3">
          {VALUE_CARDS.map(({ key, icon: Icon, tone }) => (
            <StaggerItem key={key}>
              <article className="h-full rounded-xl border border-border bg-surface p-6 shadow-card">
                <span className={`flex size-11 items-center justify-center rounded-xl ${tone}`}>
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-display text-lg font-semibold tracking-tight text-foreground">
                  {t(`${key}Title`)}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {t(`${key}Description`)}
                </p>
              </article>
            </StaggerItem>
          ))}
        </StaggerGroup>
      </section>

      <section className="border-y border-border bg-surface">
        <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:items-center lg:gap-16">
            <FadeUp>
              <SectionHeading
                align="left"
                title={t("approachTitle")}
                description={t("approachDescription")}
              />
            </FadeUp>
            <FadeUp delay={0.06}>
              <ul className="flex flex-col gap-4">
                {approachPoints.map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-3 rounded-xl border border-border bg-background/60 px-4 py-3.5 text-sm leading-relaxed text-foreground"
                  >
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-brand-teal-ink"
                      aria-hidden="true"
                    />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </FadeUp>
          </div>
        </div>
      </section>

      <div className="pt-16 lg:pt-24">
        <MarketingCta
          title={t("cta.title")}
          description={t("cta.description")}
          primary={{ href: "/register", label: t("cta.primary") }}
          secondary={{ href: "/contact", label: t("cta.secondary") }}
        />
      </div>
    </>
  );
}
