"use client";

import { useMemo } from "react";
import { ChevronsLeft, ChevronsRight, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { BrandLogo } from "@/components/shared/brand-logo";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useAuth } from "@/lib/auth/auth-context";
import { useSubscription } from "@/lib/subscription/subscription-context";
import {
  getActiveNavHref,
  getVisibleNavGroups,
  type NavGroup,
} from "@/lib/navigation";
import { cn } from "@/lib/utils/cn";

interface SidebarNavProps {
  collapsed: boolean;
  groups: NavGroup[];
  activeHref: string | null;
  onNavigate?: () => void;
}

function SidebarNav({ collapsed, groups, activeHref, onNavigate }: SidebarNavProps) {
  const t = useTranslations("nav");

  return (
    <nav aria-label={t("workspace")} className="app-scrollbar flex-1 overflow-y-auto px-3 py-4">
      <div className="flex flex-col gap-5">
        {groups.map((group) => {
          const groupLabel = t(`groups.${group.key}` as Parameters<typeof t>[0]);
          return (
            <div key={group.key}>
              {collapsed ? (
                <div aria-hidden="true" className="mx-auto mb-2 h-px w-7 bg-sidebar-border first:hidden" />
              ) : (
                <p className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-sidebar-muted">
                  {groupLabel}
                </p>
              )}
              <ul className="flex flex-col gap-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const label = t(`items.${item.key}` as Parameters<typeof t>[0]);
                  const active = activeHref === item.href;
                  const link = (
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      aria-label={collapsed ? label : undefined}
                      className={cn(
                        "group relative flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium outline-none transition-[background-color,color] duration-150 focus-visible:ring-2 focus-visible:ring-white/60",
                        collapsed && "justify-center px-2",
                        active
                          ? "bg-sidebar-active text-sidebar-active-foreground"
                          : "text-sidebar-muted hover:bg-white/[0.06] hover:text-sidebar-foreground",
                      )}
                    >
                      {active ? (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-sidebar-accent"
                        />
                      ) : null}
                      <Icon
                        className={cn(
                          "size-[18px] shrink-0 transition-colors",
                          active ? "text-sidebar-foreground" : "text-sidebar-muted group-hover:text-sidebar-foreground",
                        )}
                        aria-hidden="true"
                      />
                      {!collapsed ? <span className="truncate">{label}</span> : null}
                    </Link>
                  );

                  return (
                    <li key={item.key}>
                      {collapsed ? (
                        <Tooltip>
                          <TooltipTrigger asChild>{link}</TooltipTrigger>
                          <TooltipContent side="right" sideOffset={10}>
                            {label}
                          </TooltipContent>
                        </Tooltip>
                      ) : (
                        link
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
    </nav>
  );
}

function PlanCard({ collapsed }: { collapsed: boolean }) {
  const t = useTranslations("shell.org");
  const { isPlatformOwner } = useAuth();
  const { overview, isLoading } = useSubscription();

  if (isPlatformOwner) {
    return null;
  }

  if (collapsed) {
    if (isLoading) {
      return (
        <div className="flex justify-center px-3 pb-4">
          <Skeleton className="size-8 rounded-full bg-white/10" />
        </div>
      );
    }
    if (!overview) {
      return null;
    }
    return (
      <div className="flex justify-center px-3 pb-4">
        <Tooltip>
          <TooltipTrigger asChild>
            <Link
              href="/settings/subscription"
              aria-label={t("plan", { plan: overview.plan.name })}
              className="flex size-8 items-center justify-center rounded-full border border-sidebar-border bg-white/[0.06] text-[11px] font-bold text-sidebar-foreground outline-none transition-colors hover:bg-white/[0.12] focus-visible:ring-2 focus-visible:ring-white/60"
            >
              {overview.plan.code.slice(0, 1)}
            </Link>
          </TooltipTrigger>
          <TooltipContent side="right" sideOffset={10}>
            {t("plan", { plan: overview.plan.name })}
          </TooltipContent>
        </Tooltip>
      </div>
    );
  }

  return (
    <div className="px-3 pb-4">
      <div className="rounded-xl border border-sidebar-border bg-white/[0.05] p-3.5">
        {isLoading ? (
          <div className="flex flex-col gap-2" role="status" aria-label={t("loadingPlan")}>
            <Skeleton className="h-3 w-20 bg-white/10" />
            <Skeleton className="h-4 w-28 bg-white/10" />
            <Skeleton className="h-8 w-full bg-white/10" />
          </div>
        ) : overview ? (
          <>
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-sidebar-muted">
              {t("planLabel")}
            </p>
            <p className="mt-0.5 truncate font-display text-sm font-semibold text-sidebar-foreground">
              {t("plan", { plan: overview.plan.name })}
            </p>
            <Button
              asChild
              size="sm"
              className="mt-3 w-full border border-white/10 bg-white/10 text-sidebar-foreground shadow-none hover:bg-white/[0.18]"
            >
              <Link href="/settings/subscription">{t("upgrade")}</Link>
            </Button>
          </>
        ) : (
          <>
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-sidebar-muted">
              {t("planLabel")}
            </p>
            <p className="mt-0.5 truncate font-display text-sm font-semibold text-sidebar-foreground">
              {t("freePlan")}
            </p>
            <Button
              asChild
              size="sm"
              className="mt-3 w-full border border-white/10 bg-white/10 text-sidebar-foreground shadow-none hover:bg-white/[0.18]"
            >
              <Link href="/settings/subscription">{t("upgrade")}</Link>
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

function SidebarBody({
  collapsed,
  groups,
  activeHref,
  onNavigate,
}: {
  collapsed: boolean;
  groups: NavGroup[];
  activeHref: string | null;
  onNavigate?: () => void;
}) {
  const t = useTranslations("shell");
  return (
    <>
      <div
        className={cn(
          "flex h-16 shrink-0 items-center border-b border-sidebar-border px-4",
          collapsed ? "justify-center" : "justify-between",
        )}
      >
        <Link
          href="/dashboard"
          onClick={onNavigate}
          aria-label="HR Cloud"
          className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-white/60"
        >
          <BrandLogo onDark showWordmark={!collapsed} />
        </Link>
        {!collapsed && onNavigate ? (
          <button
            type="button"
            onClick={onNavigate}
            aria-label={t("closeSidebar")}
            className="inline-flex size-8 items-center justify-center rounded-md text-sidebar-muted transition-colors hover:bg-white/10 hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-white/60 lg:hidden"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>
      <SidebarNav
        collapsed={collapsed}
        groups={groups}
        activeHref={activeHref}
        onNavigate={onNavigate}
      />
      <PlanCard collapsed={collapsed} />
    </>
  );
}

export function Sidebar({
  collapsed,
  onToggleCollapsed,
}: {
  collapsed: boolean;
  onToggleCollapsed: () => void;
}) {
  const t = useTranslations("shell");
  const pathname = usePathname();
  const { permissions } = useAuth();
  const { features } = useSubscription();

  const groups = useMemo(
    () => getVisibleNavGroups({ permissions, features }),
    [permissions, features],
  );
  const activeHref = useMemo(() => getActiveNavHref(pathname, groups), [pathname, groups]);

  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-dvh shrink-0 flex-col bg-sidebar text-sidebar-foreground transition-[width] duration-200 ease-out lg:flex",
        collapsed ? "w-[76px]" : "w-[272px]",
      )}
    >
      <SidebarBody collapsed={collapsed} groups={groups} activeHref={activeHref} />
      <div className={cn("border-t border-sidebar-border py-3", collapsed ? "px-3" : "px-4")}>
        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-label={collapsed ? t("expandSidebar") : t("collapseSidebar")}
          aria-expanded={!collapsed}
          className={cn(
            "flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-xs font-medium text-sidebar-muted outline-none transition-colors hover:bg-white/[0.06] hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-white/60",
            collapsed && "justify-center px-0",
          )}
        >
          {collapsed ? (
            <ChevronsRight className="size-4" aria-hidden="true" />
          ) : (
            <>
              <ChevronsLeft className="size-4" aria-hidden="true" />
              <span>{t("collapseSidebar")}</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}

export function MobileSidebar({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("shell");
  const pathname = usePathname();
  const { permissions } = useAuth();
  const { features } = useSubscription();

  const groups = useMemo(
    () => getVisibleNavGroups({ permissions, features }),
    [permissions, features],
  );
  const activeHref = useMemo(() => getActiveNavHref(pathname, groups), [pathname, groups]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        showCloseButton={false}
        aria-label={t("mobileNavigationDescription")}
        className="w-[min(19rem,86vw)] gap-0 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground sm:max-w-[19rem]"
      >
        <SheetTitle className="sr-only">{t("mainNavigation")}</SheetTitle>
        <SheetDescription className="sr-only">{t("mobileNavigationDescription")}</SheetDescription>
        <SidebarBody
          collapsed={false}
          groups={groups}
          activeHref={activeHref}
          onNavigate={() => onOpenChange(false)}
        />
      </SheetContent>
    </Sheet>
  );
}
