import type { Metadata } from "next";
import {
  BriefcaseBusiness,
  CalendarCheck2,
  CheckCircle2,
  Clock3,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import { normalizeLocale, resolveLocale } from "@/i18n/server";
import { buildLocalizedMetadata } from "@/lib/utils/metadata";
import { MarketingCta } from "@/components/marketing/marketing-cta";
import { FadeUp, StaggerGroup, StaggerItem } from "@/components/shared/motion";
import { Badge } from "@/components/ui/badge";

const GROUPS = [
  { key: "people", icon: Users, tone: "bg-primary-soft text-primary" },
  { key: "time", icon: Clock3, tone: "bg-brand-teal/12 text-brand-teal-ink" },
  { key: "leave", icon: CalendarCheck2, tone: "bg-chart-4/12 text-chart-4" },
  { key: "payroll", icon: Wallet, tone: "bg-warning-subtle text-warning-strong" },
  { key: "hiring", icon: BriefcaseBusiness, tone: "bg-info-subtle text-info-strong" },
  { key: "growth", icon: TrendingUp, tone: "bg-success-subtle text-success-strong" },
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
    path: "/features",
    title: t("features.title"),
    description: t("features.description"),
  });
}

export default async function FeaturesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: "featuresPage" });

  return (
    <>
      <section className="relative overflow-hidden border-b border-border bg-surface">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-primary-soft/70 blur-3xl"
        />
        <div className="relative mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <FadeUp className="max-w-3xl">
            <Badge variant="teal" size="lg" className="mb-4">
              {t("hero.eyebrow")}
            </Badge>
            <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight text-foreground sm:text-5xl">
              {t("hero.title")}
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              {t("hero.description")}
            </p>
          </FadeUp>
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
        <StaggerGroup className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {GROUPS.map(({ key, icon: Icon, tone }) => (
            <StaggerItem key={key}>
              <article className="flex h-full flex-col rounded-xl border border-border bg-surface p-6 shadow-card">
                <span className={`flex size-11 items-center justify-center rounded-xl ${tone}`}>
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h2 className="mt-4 font-display text-lg font-semibold tracking-tight text-foreground">
                  {t(`groups.${key}.title`)}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {t(`groups.${key}.description`)}
                </p>
                <ul className="mt-5 flex flex-col gap-2.5 border-t border-border pt-5">
                  {(["b1", "b2", "b3"] as const).map((bullet) => (
                    <li key={bullet} className="flex items-start gap-2.5 text-sm text-foreground">
                      <CheckCircle2
                        className="mt-0.5 size-4 shrink-0 text-brand-teal-ink"
                        aria-hidden="true"
                      />
                      <span className="leading-relaxed">{t(`groups.${key}.${bullet}`)}</span>
                    </li>
                  ))}
                </ul>
              </article>
            </StaggerItem>
          ))}
        </StaggerGroup>
      </section>

      <div className="pt-16 lg:pt-24">
        <MarketingCta
          title={t("cta.title")}
          description={t("cta.description")}
          primary={{ href: "/register", label: t("cta.primary") }}
          secondary={{ href: "/pricing", label: t("cta.secondary") }}
        />
      </div>
    </>
  );
}
