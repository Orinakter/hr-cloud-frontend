"use client";

import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  Bell,
  Briefcase,
  CalendarDays,
  Clock,
  CreditCard,
  FolderOpen,
  LineChart,
  Settings,
  Target,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS, type Permission } from "@/lib/auth/permissions";
import { useSubscription } from "@/lib/subscription/subscription-context";
import type { FeatureKey } from "@/types/api";

interface QuickAction {
  key: string;
  href: string;
  icon: LucideIcon;
  permissions?: readonly Permission[];
  feature?: FeatureKey;
}

const QUICK_ACTIONS: readonly QuickAction[] = [
  {
    key: "leave",
    href: "/leave",
    icon: CalendarDays,
    permissions: [PERMISSIONS.LEAVE_READ, PERMISSIONS.LEAVE_SELF, PERMISSIONS.LEAVE_APPLY],
    feature: "leave",
  },
  {
    key: "attendance",
    href: "/attendance",
    icon: Clock,
    permissions: [PERMISSIONS.ATTENDANCE_READ, PERMISSIONS.ATTENDANCE_SELF],
    feature: "attendance",
  },
  {
    key: "employees",
    href: "/employees",
    icon: Users,
    permissions: [PERMISSIONS.EMPLOYEE_READ],
    feature: "core_hr",
  },
  {
    key: "payroll",
    href: "/payroll",
    icon: Wallet,
    permissions: [PERMISSIONS.PAYROLL_READ, PERMISSIONS.PAYROLL_MANAGE, PERMISSIONS.PAYROLL_SELF],
    feature: "payroll",
  },
  {
    key: "documents",
    href: "/documents",
    icon: FolderOpen,
    permissions: [PERMISSIONS.DOCUMENT_READ, PERMISSIONS.DOCUMENT_SELF],
    feature: "documents",
  },
  {
    key: "performance",
    href: "/performance",
    icon: Target,
    permissions: [
      PERMISSIONS.PERFORMANCE_READ,
      PERMISSIONS.PERFORMANCE_MANAGE,
      PERMISSIONS.PERFORMANCE_SELF,
    ],
    feature: "performance",
  },
  {
    key: "recruitment",
    href: "/recruitment",
    icon: Briefcase,
    permissions: [PERMISSIONS.RECRUITMENT_READ, PERMISSIONS.RECRUITMENT_MANAGE],
    feature: "recruitment",
  },
  {
    key: "reports",
    href: "/reports",
    icon: BarChart3,
    permissions: [PERMISSIONS.REPORTS_VIEW],
    feature: "basic_reports",
  },
  {
    key: "analytics",
    href: "/analytics",
    icon: LineChart,
    permissions: [PERMISSIONS.ANALYTICS_ADVANCED],
    feature: "advanced_analytics",
  },
  {
    key: "notifications",
    href: "/notifications",
    icon: Bell,
    permissions: [PERMISSIONS.NOTIFICATION_READ],
  },
  {
    key: "profile",
    href: "/settings/profile",
    icon: UserRound,
  },
  {
    key: "subscription",
    href: "/settings/subscription",
    icon: CreditCard,
    permissions: [PERMISSIONS.SUBSCRIPTION_READ, PERMISSIONS.SUBSCRIPTION_MANAGE, PERMISSIONS.BILLING_MANAGE],
  },
  {
    key: "settings",
    href: "/settings",
    icon: Settings,
  },
];

export function QuickActionsCard({ className }: { className?: string }) {
  const t = useTranslations("dashboard.quickActions");
  const { can } = useAuth();
  const { overview, hasFeature } = useSubscription();
  const featuresKnown = overview !== null;

  const actions = QUICK_ACTIONS.filter((action) => {
    if (action.feature && featuresKnown && !hasFeature(action.feature)) {
      return false;
    }
    if (action.permissions && !action.permissions.some((permission) => can(permission))) {
      return false;
    }
    return true;
  });

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription className="mt-1">{t("description")}</CardDescription>
      </CardHeader>
      <CardContent>
        {actions.length === 0 ? (
          <EmptyState
            compact
            title={t("emptyTitle")}
            description={t("emptyDescription")}
          />
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {actions.map((action) => {
              const Icon = action.icon;
              return (
                <li key={action.key} className="min-w-0">
                  <Link
                    href={action.href}
                    className="flex h-full min-w-0 items-center gap-3 rounded-lg border border-border bg-surface p-3 text-sm font-medium text-foreground outline-none transition-colors hover:border-border-strong hover:bg-surface-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  >
                    <span
                      aria-hidden="true"
                      className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary"
                    >
                      <Icon className="size-4" />
                    </span>
                    <span className="truncate">{t(action.key)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
