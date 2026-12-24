"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils/cn";

interface PlatformTab {
  key: "overview" | "plans" | "subscriptions";
  href: string;
  isActive: (pathname: string) => boolean;
}

const TABS: readonly PlatformTab[] = [
  {
    key: "overview",
    href: "/platform",
    isActive: (pathname) => pathname === "/platform" || pathname === "/platform/",
  },
  {
    key: "plans",
    href: "/platform/plans",
    isActive: (pathname) => pathname.startsWith("/platform/plans"),
  },
  {
    key: "subscriptions",
    href: "/platform/subscriptions",
    isActive: (pathname) =>
      pathname.startsWith("/platform/subscriptions") ||
      pathname.startsWith("/platform/organizations"),
  },
];

export function PlatformTabs() {
  const t = useTranslations("platform");
  const pathname = usePathname();

  return (
    <nav
      aria-label={t("nav.label")}
      className="flex w-fit max-w-full flex-wrap gap-1 rounded-lg border border-border bg-surface p-1 shadow-xs"
    >
      {TABS.map((tab) => {
        const active = tab.isActive(pathname);
        return (
          <Link
            key={tab.key}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex items-center rounded-md px-3 py-1.5 text-sm font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
              active
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:bg-secondary hover:text-foreground",
            )}
          >
            {t(`nav.${tab.key}`)}
          </Link>
        );
      })}
    </nav>
  );
}
