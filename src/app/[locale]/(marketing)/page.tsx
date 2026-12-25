import type { Metadata } from "next";
import Image from "next/image";
import {
  ArrowRight,
  BriefcaseBusiness,
  CalendarCheck2,
  CheckCircle2,
  Clock3,
  KeyRound,
  Languages,
  LockKeyhole,
  ScrollText,
  ShieldCheck,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import { normalizeLocale, resolveLocale } from "@/i18n/server";
import { buildLocalizedMetadata } from "@/lib/utils/metadata";
import { Link } from "@/i18n/navigation";
import { LOCALES, LOCALE_LABELS } from "@/i18n/routing";
import { MarketingCta } from "@/components/marketing/marketing-cta";
import { SectionHeading } from "@/components/marketing/section-heading";
import { FadeUp, StaggerGroup, StaggerItem } from "@/components/shared/motion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const safeLocale = normalizeLocale(locale);
  const t = await getTranslations({ locale: safeLocale, namespace: "meta" });
  return buildLocalizedMetadata({
    locale: safeLocale,
    path: "/",
    title: t("title"),
    description: t("description"),
  });
}

const MODULE_CARDS = [
  { key: "people", icon: Users, tone: "bg-primary-soft text-primary" },
  { key: "time", icon: Clock3, tone: "bg-brand-teal/12 text-brand-teal-ink" },
  { key: "leave", icon: CalendarCheck2, tone: "bg-chart-4/12 text-chart-4" },
  { key: "payroll", icon: Wallet, tone: "bg-warning-subtle text-warning-strong" },
  { key: "hiring", icon: BriefcaseBusiness, tone: "bg-info-subtle text-info-strong" },
  { key: "growth", icon: TrendingUp, tone: "bg-success-subtle text-success-strong" },
] as const;

const SECURITY_CARDS = [
  { key: "access", icon: KeyRound, tone: "bg-primary-soft text-primary" },
  { key: "roles", icon: ShieldCheck, tone: "bg-brand-teal/12 text-brand-teal-ink" },
  { key: "tenant", icon: LockKeyhole, tone: "bg-chart-4/12 text-chart-4" },
  { key: "audit", icon: ScrollText, tone: "bg-warning-subtle text-warning-strong" },
] as const;

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: "landing" });

  const heroPoints = [t("hero.point1"), t("hero.point2"), t("hero.point3")];
  const workflowSteps = [1, 2, 3] as const;
  const insightPoints = [1, 2, 3] as const;
  const globalPoints = [t("global.point1"), t("global.point2"), t("global.point3")];

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border bg-surface">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-32 top-0 size-[28rem] rounded-full bg-primary-soft/70 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 bottom-0 size-[26rem] rounded-full bg-brand-teal/10 blur-3xl"
        />
        <div className="relative mx-auto grid w-full max-w-7xl items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:gap-14 lg:px-8 lg:py-24">
          <FadeUp>
            <Badge variant="teal" size="lg" className="mb-5">
              {t("hero.eyebrow")}
            </Badge>
            <h1 className="font-display text-4xl font-extrabold leading-[1.1] tracking-tight text-foreground sm:text-5xl lg:text-[3.35rem]">
              {t.rich("hero.title", {
                accent: (chunks) => (
                  <span className="bg-gradient-to-r from-brand-blue via-primary to-brand-teal bg-clip-text text-transparent">
                    {chunks}
                  </span>
                ),
              })}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              {t("hero.description")}
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button size="lg" asChild>
                <Link href="/register">
                  {t("hero.primaryCta")}
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/login">{t("hero.secondaryCta")}</Link>
              </Button>
            </div>

            <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2.5">
              {heroPoints.map((point) => (
                <li key={point} className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CheckCircle2 className="size-4 shrink-0 text-brand-teal-ink" aria-hidden="true" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>

            <div className="mt-6">
              <Link
                href="/features"
                className="inline-flex items-center gap-1.5 rounded-sm text-sm font-semibold text-primary outline-none transition-colors hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-ring"
              >
                {t("hero.exploreCta")}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </FadeUp>

          <FadeUp delay={0.08} className="relative">
            <div className="relative mx-auto max-w-xl">
              <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-border bg-surface-secondary shadow-dialog">
                <Image
                  src="/images/landing-hero.webp"
                  alt={t("hero.imageAlt")}
                  fill
                  priority
                  sizes="(min-width: 1024px) 560px, (min-width: 640px) 80vw, 92vw"
                  className="object-cover"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-brand-navy/35 via-transparent to-transparent"
                />
              </div>

              <div className="absolute -left-2 top-5 hidden items-center gap-2 rounded-xl border border-border bg-surface/95 px-3 py-2 shadow-popover backdrop-blur sm:flex">
                <span className="flex size-8 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <Users className="size-4" aria-hidden="true" />
                </span>
                <span className="text-xs font-semibold text-foreground">{t("hero.chipPeople")}</span>
              </div>

              <div className="absolute -right-2 top-24 hidden items-center gap-2 rounded-xl border border-border bg-surface/95 px-3 py-2 shadow-popover backdrop-blur md:flex">
                <span className="flex size-8 items-center justify-center rounded-lg bg-brand-teal/12 text-brand-teal-ink">
                  <Clock3 className="size-4" aria-hidden="true" />
                </span>
                <span className="text-xs font-semibold text-foreground">{t("hero.chipTime")}</span>
              </div>

              <div className="absolute bottom-16 left-4 hidden items-center gap-2 rounded-xl border border-border bg-surface/95 px-3 py-2 shadow-popover backdrop-blur sm:flex">
                <span className="flex size-8 items-center justify-center rounded-lg bg-chart-4/12 text-chart-4">
                  <CalendarCheck2 className="size-4" aria-hidden="true" />
                </span>
                <span className="text-xs font-semibold text-foreground">{t("hero.chipLeave")}</span>
              </div>

              <div className="absolute bottom-12 right-4 hidden items-center gap-2 rounded-xl border border-border bg-surface/95 px-3 py-2 shadow-popover backdrop-blur sm:flex">
                <span className="flex size-8 items-center justify-center rounded-lg bg-warning-subtle text-warning-strong">
                  <Wallet className="size-4" aria-hidden="true" />
                </span>
                <span className="text-xs font-semibold text-foreground">{t("hero.chipPayroll")}</span>
              </div>

              <div className="absolute -bottom-6 left-1/2 flex w-[min(21rem,88%)] -translate-x-1/2 items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3 shadow-dialog">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-navy text-white">
                  <LockKeyhole className="size-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-sm font-semibold text-foreground">
                    {t("hero.floatingTitle")}
                  </p>
                  <p className="mt-0.5 text-xs leading-snug text-muted-foreground">
                    {t("hero.floatingSubtitle")}
                  </p>
                </div>
              </div>
            </div>
          </FadeUp>
        </div>
      </section>

      {/* Modules */}
      <section className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <FadeUp>
          <SectionHeading
            eyebrow={t("modules.eyebrow")}
            title={t("modules.title")}
            description={t("modules.description")}
          />
        </FadeUp>

        <StaggerGroup className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {MODULE_CARDS.map(({ key, icon: Icon, tone }) => (
            <StaggerItem key={key}>
              <article className="group h-full rounded-xl border border-border bg-surface p-6 shadow-card transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-border-strong hover:shadow-popover">
                <span className={`flex size-11 items-center justify-center rounded-xl ${tone}`}>
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-display text-lg font-semibold tracking-tight text-foreground">
                  {t(`modules.${key}.title`)}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {t(`modules.${key}.description`)}
                </p>
              </article>
            </StaggerItem>
          ))}
        </StaggerGroup>

        <div className="mt-10 flex justify-center">
          <Button variant="outline" asChild>
            <Link href="/features">
              {t("modules.cta")}
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </section>

      {/* Workflow */}
      <section className="border-y border-border bg-surface">
        <div className="mx-auto grid w-full max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:px-8 lg:py-24">
          <FadeUp className="order-2 lg:order-1">
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-border bg-surface-secondary shadow-card">
              <Image
                src="/images/landing-people.webp"
                alt={t("workflow.imageAlt")}
                fill
                sizes="(min-width: 1024px) 560px, (min-width: 640px) 80vw, 92vw"
                className="object-cover"
              />
            </div>
          </FadeUp>

          <FadeUp delay={0.06} className="order-1 lg:order-2">
            <SectionHeading
              align="left"
              eyebrow={t("workflow.eyebrow")}
              title={t("workflow.title")}
              description={t("workflow.description")}
            />
            <ol className="mt-8 flex flex-col gap-6">
              {workflowSteps.map((step) => (
                <li key={step} className="flex gap-4">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-navy font-display text-sm font-bold text-white">
                    {step}
                  </span>
                  <div>
                    <h3 className="font-display text-base font-semibold text-foreground">
                      {t(`workflow.step${step}Title`)}
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                      {t(`workflow.step${step}Description`)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-8">
              <Link
                href="/features"
                className="inline-flex items-center gap-1.5 rounded-sm text-sm font-semibold text-primary outline-none transition-colors hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-ring"
              >
                {t("workflow.cta")}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </FadeUp>
        </div>
      </section>

      {/* Insights */}
      <section className="mx-auto grid w-full max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:px-8 lg:py-24">
        <FadeUp>
          <SectionHeading
            align="left"
            eyebrow={t("insights.eyebrow")}
            title={t("insights.title")}
            description={t("insights.description")}
          />
          <div className="mt-8 flex flex-col gap-5">
            {insightPoints.map((point) => (
              <div key={point} className="flex gap-3.5">
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <CheckCircle2 className="size-4" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-display text-base font-semibold text-foreground">
                    {t(`insights.point${point}Title`)}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    {t(`insights.point${point}Description`)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </FadeUp>

        <FadeUp delay={0.06}>
          <div className="relative">
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-border bg-surface-secondary shadow-card">
              <Image
                src="/images/landing-analytics.webp"
                alt={t("insights.imageAlt")}
                fill
                sizes="(min-width: 1024px) 560px, (min-width: 640px) 80vw, 92vw"
                className="object-cover"
              />
            </div>
            <div className="mx-4 -mt-8 relative flex items-start gap-3 rounded-xl border border-border bg-surface px-4 py-3.5 shadow-popover sm:mx-8">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-teal/12 text-brand-teal-ink">
                <TrendingUp className="size-5" aria-hidden="true" />
              </span>
              <div>
                <p className="font-display text-sm font-semibold text-foreground">
                  {t("insights.captionTitle")}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  {t("insights.captionSubtitle")}
                </p>
              </div>
            </div>
          </div>
        </FadeUp>
      </section>

      {/* Security */}
      <section className="border-y border-border bg-surface">
        <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <FadeUp>
            <SectionHeading
              eyebrow={t("security.eyebrow")}
              title={t("security.title")}
              description={t("security.description")}
            />
          </FadeUp>
          <StaggerGroup className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {SECURITY_CARDS.map(({ key, icon: Icon, tone }) => (
              <StaggerItem key={key}>
                <article className="h-full rounded-xl border border-border bg-background/60 p-5">
                  <span className={`flex size-10 items-center justify-center rounded-lg ${tone}`}>
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 font-display text-base font-semibold text-foreground">
                    {t(`security.${key}Title`)}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {t(`security.${key}Description`)}
                  </p>
                </article>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </div>
      </section>

      {/* Global */}
      <section className="mx-auto grid w-full max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:px-8 lg:py-24">
        <FadeUp>
          <SectionHeading
            align="left"
            eyebrow={t("global.eyebrow")}
            title={t("global.title")}
            description={t("global.description")}
          />
          <ul className="mt-7 flex flex-col gap-3">
            {globalPoints.map((point) => (
              <li key={point} className="flex items-start gap-2.5 text-sm text-foreground">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand-teal-ink" aria-hidden="true" />
                <span className="leading-relaxed">{point}</span>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-sm leading-relaxed text-muted-foreground">{t("global.languageNote")}</p>
        </FadeUp>

        <FadeUp delay={0.06}>
          <div className="rounded-2xl border border-border bg-surface p-6 shadow-card sm:p-8">
            <div className="flex items-center gap-3">
              <span className="flex size-11 items-center justify-center rounded-xl bg-primary-soft text-primary">
                <Languages className="size-5" aria-hidden="true" />
              </span>
              <div>
                <p className="font-display text-base font-semibold text-foreground">
                  {t("global.eyebrow")}
                </p>
                <p className="text-xs text-muted-foreground">{t("hero.point2")}</p>
              </div>
            </div>
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              {LOCALES.map((code) => (
                <div
                  key={code}
                  lang={code}
                  className="rounded-xl border border-border bg-background/70 px-4 py-5 text-center"
                >
                  <p className="font-display text-xl font-bold text-foreground">{LOCALE_LABELS[code]}</p>
                  <p className="mt-1 text-xs uppercase tracking-wider text-subtle-foreground">{code}</p>
                </div>
              ))}
            </div>
            <div className="mt-6 rounded-xl bg-surface-secondary px-4 py-3 text-xs leading-relaxed text-muted-foreground">
              {t("hero.floatingSubtitle")}
            </div>
          </div>
        </FadeUp>
      </section>

      <MarketingCta
        title={t("cta.title")}
        description={t("cta.description")}
        primary={{ href: "/register", label: t("cta.primary") }}
        secondary={{ href: "/contact", label: t("cta.secondary") }}
      />
    </>
  );
}
