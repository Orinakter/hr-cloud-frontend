"use client";

import { useEffect, useMemo, useState } from "react";
import { Building2, Menu, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { usePathname } from "@/i18n/navigation";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import { NotificationsMenu } from "@/components/layout/notifications-menu";
import { ThemeSwitcher } from "@/components/layout/theme-switcher";
import { UserMenu } from "@/components/layout/user-menu";
import { GlobalSearch } from "@/components/layout/global-search";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getErrorMessage } from "@/lib/api/errors";
import { useAuth } from "@/lib/auth/auth-context";
import { useSubscription } from "@/lib/subscription/subscription-context";
import {
  getBreadcrumbTrail,
  getVisibleNavGroups,
} from "@/lib/navigation";
import { cn } from "@/lib/utils/cn";

function OrgContext() {
  const t = useTranslations("shell.org");
  const { organization, isPlatformOwner } = useAuth();
  const { overview, isLoading } = useSubscription();

  if (isPlatformOwner || !organization) {
    return null;
  }

  return (
    <div
      className="hidden max-w-64 items-center gap-2 rounded-lg border border-border bg-surface px-2.5 py-1.5 shadow-xs xl:flex"
      aria-label={t("label")}
    >
      <Building2 className="size-4 shrink-0 text-primary" aria-hidden="true" />
      <span className="min-w-0 truncate text-xs font-semibold text-foreground">
        {organization.name}
      </span>
      {isLoading ? (
        <Skeleton className="h-5 w-14 rounded-full" />
      ) : overview ? (
        <Badge variant="default" size="sm" className="shrink-0">
          {overview.plan.name}
        </Badge>
      ) : null}
    </div>
  );
}

export function Topbar({ onOpenMobileNav }: { onOpenMobileNav: () => void }) {
  const t = useTranslations("shell");
  const tNav = useTranslations("nav");
  const pathname = usePathname();
  const { permissions, isAuthenticated, updateLocale } = useAuth();
  const { features } = useSubscription();
  const [searchOpen, setSearchOpen] = useState(false);

  const groups = useMemo(
    () => getVisibleNavGroups({ permissions, features }),
    [permissions, features],
  );
  const trail = useMemo(() => getBreadcrumbTrail(pathname, groups), [pathname, groups]);
  const breadcrumbItems = useMemo(
    () =>
      trail.map((item) => ({
        label: tNav(`items.${item.key}` as Parameters<typeof tNav>[0]),
        href: item.href,
      })),
    [trail, tNav],
  );
  const currentLabel = breadcrumbItems[breadcrumbItems.length - 1]?.label;

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((previous) => !previous);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  function handleLocaleChange(next: "en" | "bn" | "hi") {
    if (!isAuthenticated) {
      return;
    }
    void updateLocale(next).catch((error: unknown) => {
      toast.error(t("localeSyncFailed"), { description: getErrorMessage(error) });
    });
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-2 border-b border-border bg-surface/85 px-3 backdrop-blur-md supports-[backdrop-filter]:bg-surface/75 sm:px-5 lg:px-6">
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden"
        onClick={onOpenMobileNav}
        aria-label={t("openSidebar")}
      >
        <Menu aria-hidden="true" />
      </Button>

      <div className="min-w-0 flex-1">
        <div className="hidden md:block">
          <Breadcrumbs
            items={breadcrumbItems.map((item, index) => ({
              label: item.label,
              href: index === breadcrumbItems.length - 1 ? undefined : item.href,
            }))}
          />
        </div>
        <p className="truncate font-display text-base font-semibold text-foreground md:hidden">
          {currentLabel ?? t("org.workspace")}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-0.5 sm:gap-1.5">
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          aria-label={t("search.trigger")}
          className={cn(
            "hidden h-9 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-left text-sm text-muted-foreground shadow-xs outline-none transition-colors hover:border-border-strong hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring md:flex md:w-52 lg:w-60",
          )}
        >
          <Search className="size-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate text-xs sm:text-sm">{t("search.trigger")}</span>
          <kbd className="hidden shrink-0 rounded border border-border bg-surface-secondary px-1.5 py-0.5 font-sans text-[10px] font-semibold text-muted-foreground lg:inline-block">
            Ctrl K
          </kbd>
        </button>
        <Button
          variant="ghost"
          size="icon"
          className="text-muted-foreground hover:text-foreground md:hidden"
          onClick={() => setSearchOpen(true)}
          aria-label={t("search.trigger")}
        >
          <Search aria-hidden="true" />
        </Button>

        <OrgContext />

        <NotificationsMenu />
        <ThemeSwitcher />
        <LocaleSwitcher compact onLocaleChange={handleLocaleChange} />
        <div className="mx-0.5 hidden h-6 w-px bg-border sm:block" aria-hidden="true" />
        <UserMenu />
      </div>

      <GlobalSearch open={searchOpen} onOpenChange={setSearchOpen} />
    </header>
  );
}
