"use client";

import { ArrowRight, Building2, CheckCircle2, CreditCard, FolderOpen, UserPlus, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { useSubscription } from "@/lib/subscription/subscription-context";
import type { Organization } from "@/types/api";

interface OnboardingCompleteProps {
  organization: Organization;
  onRestart: () => void;
}

export function OnboardingComplete({ organization, onRestart }: OnboardingCompleteProps) {
  const t = useTranslations("onboarding.complete");
  const { can } = useAuth();
  const { overview } = useSubscription();

  const settings = organization.settings;

  const nextSteps = [
    {
      key: "employees",
      href: "/employees",
      icon: Users,
      visible: can(PERMISSIONS.EMPLOYEE_READ),
    },
    {
      key: "team",
      href: "/settings/users",
      icon: UserPlus,
      visible: can(PERMISSIONS.USER_MANAGE),
    },
    {
      key: "organization",
      href: "/organization",
      icon: Building2,
      visible: can(PERMISSIONS.ORG_READ),
    },
    {
      key: "subscription",
      href: "/settings/subscription",
      icon: CreditCard,
      visible:
        can(PERMISSIONS.SUBSCRIPTION_READ) ||
        can(PERMISSIONS.SUBSCRIPTION_MANAGE) ||
        can(PERMISSIONS.BILLING_MANAGE),
    },
  ].filter((item) => item.visible);

  return (
    <Card className="overflow-hidden">
      <div className="border-b border-border bg-success-subtle px-5 py-6 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-success/25 bg-surface text-success-strong shadow-xs">
            <CheckCircle2 className="size-6" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {t("title")}
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              {t("description")}
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-5">
        <section aria-labelledby="onboarding-summary-title" className="lg:col-span-2">
          <h3
            id="onboarding-summary-title"
            className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground"
          >
            {t("summaryTitle")}
          </h3>
          <dl className="mt-3 flex flex-col gap-3 rounded-xl border border-border bg-surface-secondary/60 p-4">
            <div>
              <dt className="text-xs font-medium text-muted-foreground">{t("organization")}</dt>
              <dd className="mt-0.5 truncate text-sm font-semibold text-foreground">
                {organization.name}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted-foreground">{t("settings")}</dt>
              <dd className="mt-0.5 text-sm font-medium leading-relaxed text-foreground">
                {settings
                  ? `${settings.currency} · ${settings.timezone} · ${t("workingDays", {
                      count: settings.workingDays.length,
                    })}`
                  : t("settingsUnset")}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted-foreground">{t("plan")}</dt>
              <dd className="mt-0.5 flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-foreground">
                  {overview?.plan.name ?? t("planFree")}
                </span>
                {overview ? (
                  <Badge variant="muted" size="sm" className="uppercase tracking-wide">
                    {overview.plan.code}
                  </Badge>
                ) : null}
              </dd>
            </div>
          </dl>
        </section>

        <section aria-labelledby="onboarding-next-title" className="lg:col-span-3">
          <h3
            id="onboarding-next-title"
            className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground"
          >
            {t("nextTitle")}
          </h3>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {nextSteps.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    className="group flex h-full items-start gap-3 rounded-xl border border-border bg-surface p-3.5 outline-none transition-[border-color,box-shadow] duration-150 hover:border-border-strong hover:shadow-xs focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  >
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-foreground">
                        {t(`next.${item.key}.title`)}
                      </span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                        {t(`next.${item.key}.description`)}
                      </span>
                    </span>
                    <ArrowRight
                      className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-foreground"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
          {nextSteps.length === 0 ? (
            <p className="mt-3 flex items-center gap-2 rounded-xl border border-border bg-surface p-3.5 text-sm text-muted-foreground">
              <FolderOpen className="size-4 shrink-0" aria-hidden="true" />
              {t("noNextSteps")}
            </p>
          ) : null}
        </section>
      </div>

      <div className="flex flex-col-reverse gap-3 border-t border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <Button type="button" variant="ghost" onClick={onRestart}>
          {t("restart")}
        </Button>
        <Button asChild>
          <Link href="/dashboard">
            {t("goToDashboard")}
            <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </Card>
  );
}
