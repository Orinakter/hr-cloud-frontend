import type { Metadata } from "next";
import { ArrowRight, BriefcaseBusiness, Info, LifeBuoy, Mail, MessageCircle } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { normalizeLocale, resolveLocale } from "@/i18n/server";
import { buildLocalizedMetadata } from "@/lib/utils/metadata";
import { Link } from "@/i18n/navigation";
import { FadeUp, StaggerGroup, StaggerItem } from "@/components/shared/motion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const CHANNELS = [
  { key: "sales", icon: BriefcaseBusiness, tone: "bg-primary-soft text-primary" },
  { key: "support", icon: LifeBuoy, tone: "bg-brand-teal/12 text-brand-teal-ink" },
  { key: "general", icon: MessageCircle, tone: "bg-chart-4/12 text-chart-4" },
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
    path: "/contact",
    title: t("contact.title"),
    description: t("contact.description"),
  });
}

export default async function ContactPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: "contactPage" });

  return (
    <>
      <section className="relative overflow-hidden border-b border-border bg-surface">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-brand-teal/10 blur-3xl"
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

      <section className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
        <StaggerGroup className="grid gap-5 md:grid-cols-3">
          {CHANNELS.map(({ key, icon: Icon, tone }) => {
            const address = t(`${key}.address`);
            return (
              <StaggerItem key={key}>
                <Card className="flex h-full flex-col">
                  <CardContent className="flex flex-1 flex-col pt-6 sm:pt-6">
                    <span className={`flex size-11 items-center justify-center rounded-xl ${tone}`}>
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <h2 className="mt-4 font-display text-lg font-semibold tracking-tight text-foreground">
                      {t(`${key}.title`)}
                    </h2>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
                      {t(`${key}.description`)}
                    </p>
                    <div className="mt-5 border-t border-border pt-4">
                      <a
                        href={`mailto:${address}`}
                        className="inline-flex items-center gap-2 rounded-md text-sm font-semibold text-primary outline-none transition-colors hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Mail className="size-4" aria-hidden="true" />
                        {t(`${key}.action`)}
                      </a>
                      <p className="mt-1.5 break-all text-xs font-medium text-muted-foreground">
                        {address}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </StaggerItem>
            );
          })}
        </StaggerGroup>

        <FadeUp className="mt-8">
          <div className="flex flex-col gap-4 rounded-xl border border-border bg-surface px-5 py-4 sm:flex-row sm:items-start">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-info-subtle text-info-strong">
              <Info className="size-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-sm font-semibold text-foreground">
                {t("noteTitle")}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {t("noteDescription")}
              </p>
            </div>
          </div>
        </FadeUp>

        <FadeUp delay={0.05} className="mt-6">
          <Card>
            <CardContent className="flex flex-col items-start gap-5 pt-6 sm:flex-row sm:items-center sm:justify-between sm:pt-6">
              <div>
                <h2 className="font-display text-lg font-semibold text-foreground">
                  {t("helpTitle")}
                </h2>
                <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted-foreground">
                  {t("helpDescription")}
                </p>
              </div>
              <Button asChild variant="outline" className="shrink-0">
                <Link href="/faq">
                  {t("helpAction")}
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        </FadeUp>
      </section>
    </>
  );
}
