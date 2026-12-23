import {
  BadgeCheck,
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  CalendarClock,
  CalendarDays,
  CalendarOff,
  Clock,
  CreditCard,
  FolderOpen,
  GitBranch,
  LayoutDashboard,
  LineChart,
  ListChecks,
  MessageSquare,
  Network,
  Receipt,
  ScrollText,
  Server,
  Settings,
  ShieldCheck,
  Target,
  UserCog,
  UserPlus,
  UserRound,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { PERMISSIONS, type Permission } from "@/lib/auth/permissions";
import type { FeatureKey } from "@/types/api";

export interface NavItem {
  key: string;
  href: string;
  icon: LucideIcon;
  /** Any one of these permissions grants visibility. Omit for authenticated-only items. */
  permissions?: readonly Permission[];
  /** Feature must be available on the current plan. */
  feature?: FeatureKey;
}

export interface NavGroup {
  key: string;
  items: NavItem[];
}

export const NAV_GROUPS: readonly NavGroup[] = [
  {
    key: "overview",
    items: [
      { key: "dashboard", href: "/dashboard", icon: LayoutDashboard },
      {
        key: "analytics",
        href: "/analytics",
        icon: LineChart,
        permissions: [PERMISSIONS.ANALYTICS_ADVANCED],
        feature: "advanced_analytics",
      },
      {
        key: "reports",
        href: "/reports",
        icon: BarChart3,
        permissions: [PERMISSIONS.REPORTS_VIEW],
        feature: "basic_reports",
      },
    ],
  },
  {
    key: "people",
    items: [
      {
        key: "employees",
        href: "/employees",
        icon: Users,
        permissions: [PERMISSIONS.EMPLOYEE_READ],
        feature: "core_hr",
      },
      {
        key: "myProfile",
        href: "/employees/me",
        icon: UserRound,
        permissions: [PERMISSIONS.EMPLOYEE_SELF],
        feature: "core_hr",
      },
      {
        key: "organization",
        href: "/organization",
        icon: Building2,
        permissions: [PERMISSIONS.ORG_READ],
      },
      {
        key: "departments",
        href: "/organization/departments",
        icon: Network,
        permissions: [PERMISSIONS.DEPARTMENT_READ],
        feature: "core_hr",
      },
      {
        key: "designations",
        href: "/organization/designations",
        icon: BadgeCheck,
        permissions: [PERMISSIONS.DESIGNATION_READ],
        feature: "core_hr",
      },
    ],
  },
  {
    key: "time",
    items: [
      {
        key: "attendance",
        href: "/attendance",
        icon: Clock,
        permissions: [PERMISSIONS.ATTENDANCE_READ, PERMISSIONS.ATTENDANCE_SELF],
      },
      {
        key: "shifts",
        href: "/shifts",
        icon: CalendarClock,
        permissions: [PERMISSIONS.SHIFT_READ],
        feature: "attendance",
      },
      {
        key: "holidays",
        href: "/holidays",
        icon: CalendarOff,
        permissions: [PERMISSIONS.HOLIDAY_READ],
        feature: "attendance",
      },
      {
        key: "leave",
        href: "/leave",
        icon: CalendarDays,
        permissions: [PERMISSIONS.LEAVE_READ, PERMISSIONS.LEAVE_SELF, PERMISSIONS.LEAVE_APPLY],
        feature: "leave",
      },
      {
        key: "leaveTypes",
        href: "/leave/types",
        icon: ListChecks,
        permissions: [PERMISSIONS.LEAVE_TYPE_READ],
        feature: "leave",
      },
      {
        key: "leaveBalances",
        href: "/leave/balances",
        icon: Receipt,
        permissions: [PERMISSIONS.LEAVE_BALANCE_MANAGE],
        feature: "leave",
      },
    ],
  },
  {
    key: "talent",
    items: [
      {
        key: "recruitment",
        href: "/recruitment",
        icon: Briefcase,
        permissions: [PERMISSIONS.RECRUITMENT_READ, PERMISSIONS.RECRUITMENT_MANAGE],
        feature: "recruitment",
      },
      {
        key: "applicants",
        href: "/recruitment/applicants",
        icon: UserPlus,
        permissions: [PERMISSIONS.RECRUITMENT_READ, PERMISSIONS.RECRUITMENT_MANAGE],
        feature: "recruitment",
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
        key: "goals",
        href: "/performance/goals",
        icon: Target,
        permissions: [
          PERMISSIONS.PERFORMANCE_READ,
          PERMISSIONS.PERFORMANCE_MANAGE,
          PERMISSIONS.PERFORMANCE_SELF,
        ],
        feature: "performance",
      },
      {
        key: "feedback",
        href: "/performance/feedback",
        icon: MessageSquare,
        permissions: [
          PERMISSIONS.PERFORMANCE_READ,
          PERMISSIONS.PERFORMANCE_MANAGE,
          PERMISSIONS.PERFORMANCE_SELF,
        ],
        feature: "performance",
      },
    ],
  },
  {
    key: "payroll",
    items: [
      {
        key: "payroll",
        href: "/payroll",
        icon: Wallet,
        permissions: [PERMISSIONS.PAYROLL_READ, PERMISSIONS.PAYROLL_MANAGE, PERMISSIONS.PAYROLL_SELF],
        feature: "payroll",
      },
      {
        key: "payrollRuns",
        href: "/payroll/runs",
        icon: Receipt,
        permissions: [PERMISSIONS.PAYROLL_READ, PERMISSIONS.PAYROLL_MANAGE],
        feature: "payroll",
      },
    ],
  },
  {
    key: "workplace",
    items: [
      {
        key: "documents",
        href: "/documents",
        icon: FolderOpen,
        permissions: [PERMISSIONS.DOCUMENT_READ, PERMISSIONS.DOCUMENT_SELF],
        feature: "documents",
      },
      {
        key: "workflows",
        href: "/workflows",
        icon: GitBranch,
        permissions: [PERMISSIONS.WORKFLOW_READ, PERMISSIONS.WORKFLOW_MANAGE],
        feature: "workflows",
      },
      {
        key: "notifications",
        href: "/notifications",
        icon: Bell,
        permissions: [PERMISSIONS.NOTIFICATION_READ],
      },
      {
        key: "auditLogs",
        href: "/audit-logs",
        icon: ScrollText,
        permissions: [PERMISSIONS.AUDIT_READ],
        feature: "audit_logs",
      },
    ],
  },
  {
    key: "administration",
    items: [
      { key: "settings", href: "/settings", icon: Settings },
      {
        key: "users",
        href: "/settings/users",
        icon: UserCog,
        permissions: [PERMISSIONS.USER_READ, PERMISSIONS.USER_MANAGE],
      },
      {
        key: "roles",
        href: "/settings/roles",
        icon: ShieldCheck,
        permissions: [PERMISSIONS.USER_READ, PERMISSIONS.USER_MANAGE],
      },
      {
        key: "subscription",
        href: "/settings/subscription",
        icon: CreditCard,
        permissions: [PERMISSIONS.SUBSCRIPTION_READ, PERMISSIONS.SUBSCRIPTION_MANAGE, PERMISSIONS.BILLING_MANAGE],
      },
      {
        key: "platform",
        href: "/platform",
        icon: Server,
        permissions: [PERMISSIONS.PLATFORM_MANAGE],
      },
    ],
  },
];

export interface NavVisibilityContext {
  permissions: readonly string[];
  features: readonly FeatureKey[];
}

export function isNavItemVisible(item: NavItem, context: NavVisibilityContext): boolean {
  if (item.feature && !context.features.includes(item.feature)) {
    return false;
  }
  if (item.permissions && !item.permissions.some((permission) => context.permissions.includes(permission))) {
    return false;
  }
  return true;
}

export function getVisibleNavGroups(context: NavVisibilityContext): NavGroup[] {
  return NAV_GROUPS.map((group) => ({
    key: group.key,
    items: group.items.filter((item) => isNavItemVisible(item, context)),
  })).filter((group) => group.items.length > 0);
}

export function isPathActive(pathname: string, href: string): boolean {
  if (href === "/dashboard") {
    return pathname === href;
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Returns the most specific visible nav href matching the current path. */
export function getActiveNavHref(pathname: string, groups: readonly NavGroup[]): string | null {
  let best: string | null = null;
  for (const group of groups) {
    for (const item of group.items) {
      if (isPathActive(pathname, item.href)) {
        if (!best || item.href.length > best.length) {
          best = item.href;
        }
      }
    }
  }
  return best;
}

export interface BreadcrumbTrailItem {
  key: string;
  href: string;
}

/** Returns the visible nav items that match the pathname, ordered from parent to child. */
export function getBreadcrumbTrail(
  pathname: string,
  groups: readonly NavGroup[],
): BreadcrumbTrailItem[] {
  const trail: BreadcrumbTrailItem[] = [];
  for (const group of groups) {
    for (const item of group.items) {
      if (isPathActive(pathname, item.href)) {
        trail.push({ key: item.key, href: item.href });
      }
    }
  }
  return trail.sort((a, b) => a.href.length - b.href.length);
}

export interface GlobalSearchEntry {
  key: string;
  href: string;
  label: string;
  groupLabel: string;
}

export function buildSearchEntries(
  groups: NavGroup[],
  translateGroup: (key: string) => string,
  translateItem: (key: string) => string,
): GlobalSearchEntry[] {
  return groups.flatMap((group) =>
    group.items.map((item) => ({
      key: `${group.key}-${item.key}`,
      href: item.href,
      label: translateItem(item.key),
      groupLabel: translateGroup(group.key),
    })),
  );
}
