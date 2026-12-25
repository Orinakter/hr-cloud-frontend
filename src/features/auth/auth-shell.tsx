import type { ReactNode } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Languages,
  LockKeyhole,
  Quote,
  ShieldCheck,
  Users,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { BrandLogo } from "@/components/shared/brand-logo";
import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import { ThemeSwitcher } from "@/components/layout/theme-switcher";

const HIGHLIGHT_ICONS = [Users, Clock3, Languages] as const;

/** Split-screen shell shared by all authentication screens. */
export async function AuthShell({ children }: { children: ReactNode }) {
  const t = await getTranslations("auth.shell");
  const tNav = await getTranslations("nav");
  const year = String(new Date().getFullYear());
  const points = [t("point1"), t("point2"), t("point3")];
  const stats = [
    { value: t("stat1Value"), label: t("stat1Label") },
    { value: t("stat2Value"), label: t("stat2Label") },
  ];

  return (
    <div className="flex min-h-dvh bg-background">
      <aside className="auth-brand-panel relative hidden w-[44%] max-w-[640px] flex-col overflow-hidden p-10 text-sidebar-foreground lg:flex xl:p-14">
        <div
          aria-hidden="true"
          className="grid-pattern pointer-events-none absolute inset-0 text-white opacity-40"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 top-1/3 size-72 rounded-full bg-brand-teal/20 blur-3xl"
        />
        <div className="relative flex items-center">
          <Link
            href="/"
            aria-label={tNav("home")}
            className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
          >
            <BrandLogo onDark />
          </Link>
        </div>

        <div className="relative my-auto py-10">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-sidebar-foreground backdrop-blur-sm">
            <ShieldCheck className="size-3.5 text-sidebar-accent" aria-hidden="true" />
            {t("brandEyebrow")}
          </span>
          <h2 className="mt-5 font-display text-3xl font-bold leading-tight tracking-tight text-white xl:text-[2.5rem]">
            {t("brandTitle")}
          </h2>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-sidebar-muted xl:text-base">
            {t("brandDescription")}
          </p>

          <ul className="mt-8 space-y-3">
            {points.map((point, index) => {
              const Icon = HIGHLIGHT_ICONS[index] ?? CheckCircle2;
              return (
                <li key={point} className="flex items-start gap-3 text-sm text-sidebar-foreground">
                  <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-white/10">
                    <Icon className="size-3.5 text-sidebar-accent" aria-hidden="true" />
                  </span>
                  <span className="leading-relaxed">{point}</span>
                </li>
              );
            })}
          </ul>

          <figure className="mt-10 max-w-md rounded-2xl border border-white/10 bg-white/[0.06] p-5 backdrop-blur-sm">
            <Quote className="size-5 text-sidebar-accent" aria-hidden="true" />
            <blockquote className="mt-3 text-sm leading-relaxed text-sidebar-foreground">
              {t("quote")}
            </blockquote>
            <figcaption className="mt-4 flex flex-col border-t border-white/10 pt-3">
              <span className="text-sm font-semibold text-white">{t("quoteAuthor")}</span>
              <span className="text-xs text-sidebar-muted">{t("quoteRole")}</span>
            </figcaption>
          </figure>
        </div>

        <div className="relative flex items-center gap-6">
          {stats.map((stat, index) => (
            <div key={stat.label} className="flex items-center gap-6">
              {index > 0 ? <span className="h-8 w-px bg-white/15" aria-hidden="true" /> : null}
              <div>
                <p className="font-display text-xl font-bold tabular-nums text-white">{stat.value}</p>
                <p className="text-xs text-sidebar-muted">{stat.label}</p>
              </div>
            </div>
          ))}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-10">
          <Link
            href="/"
            aria-label={tNav("home")}
            className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background lg:hidden"
          >
            <BrandLogo />
          </Link>
          <Link
            href="/"
            className="hidden items-center gap-1.5 rounded-md text-sm font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background lg:inline-flex"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            {t("backHome")}
          </Link>
          <div className="ml-auto flex items-center gap-1">
            <ThemeSwitcher />
            <LocaleSwitcher compact />
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="flex flex-1 items-center justify-center px-4 py-8 outline-none sm:px-6 lg:px-10"
        >
          <div className="w-full max-w-[27rem]">{children}</div>
        </main>

        <footer className="px-4 pb-6 text-center text-xs text-subtle-foreground sm:px-6">
          <p className="inline-flex items-center gap-1.5">
            <LockKeyhole className="size-3.5" aria-hidden="true" />
            {t("secureNote")}
          </p>
          <p className="mt-1.5">{t("footer", { year })}</p>
        </footer>
      </div>
    </div>
  );
}
