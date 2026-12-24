import type { UserListQuery } from "@/types/api";
import type { AssignableRole, Role } from "@/types/api";
import { PERMISSIONS, ROLE_LABEL_KEYS, type Permission } from "@/lib/auth/permissions";

export const SETTINGS_USERS_PAGE_SIZE = 20;
export const SETTINGS_USER_NAME_MIN_LENGTH = 2;
export const SETTINGS_USER_NAME_MAX_LENGTH = 100;
export const SETTINGS_USER_EMAIL_MAX_LENGTH = 255;

export const ASSIGNABLE_ROLE_VALUES = [
  "COMPANY_ADMIN",
  "HR_MANAGER",
  "DEPARTMENT_MANAGER",
  "EMPLOYEE",
] as const satisfies readonly AssignableRole[];

export type AssignableRoleValue = (typeof ASSIGNABLE_ROLE_VALUES)[number];

export function isAssignableRole(value: string): value is AssignableRoleValue {
  return (ASSIGNABLE_ROLE_VALUES as readonly string[]).includes(value);
}

export const ROLE_REFERENCE_ORDER = [
  "PLATFORM_OWNER",
  "COMPANY_ADMIN",
  "HR_MANAGER",
  "DEPARTMENT_MANAGER",
  "EMPLOYEE",
] as const satisfies readonly Role[];

export { ROLE_LABEL_KEYS };

export const USER_SORT_BY_VALUES = [
  "createdAt",
  "name",
  "email",
  "role",
] as const satisfies readonly NonNullable<UserListQuery["sortBy"]>[];

export type UserSortBy = (typeof USER_SORT_BY_VALUES)[number];

export function isUserSortBy(value: string): value is UserSortBy {
  return (USER_SORT_BY_VALUES as readonly string[]).includes(value);
}

export const USER_SORT_KEYS: Record<UserSortBy, string> = {
  createdAt: "users.directory.sort.createdAt",
  name: "users.directory.sort.name",
  email: "users.directory.sort.email",
  role: "users.directory.sort.role",
};

export const USER_STATUS_FILTER_VALUES = ["all", "active", "inactive"] as const;

export type UserStatusFilter = (typeof USER_STATUS_FILTER_VALUES)[number];

export function isUserStatusFilter(value: string): value is UserStatusFilter {
  return (USER_STATUS_FILTER_VALUES as readonly string[]).includes(value);
}

export const USER_STATUS_FILTER_KEYS: Record<UserStatusFilter, string> = {
  all: "users.directory.allStatuses",
  active: "users.directory.statusActive",
  inactive: "users.directory.statusInactive",
};

export const USER_ROLE_FILTER_VALUES = [
  "all",
  ...ROLE_REFERENCE_ORDER,
] as const;

export type UserRoleFilter = (typeof USER_ROLE_FILTER_VALUES)[number];

export function isUserRoleFilter(value: string): value is UserRoleFilter {
  return (USER_ROLE_FILTER_VALUES as readonly string[]).includes(value);
}

export type RolePermissionGroupKey =
  | "organization"
  | "people"
  | "time"
  | "work"
  | "insights"
  | "platform";

export type RolePermissionResource =
  | "org"
  | "settings"
  | "user"
  | "employee"
  | "department"
  | "designation"
  | "shift"
  | "holiday"
  | "attendance"
  | "leave-type"
  | "leave"
  | "leave-balance"
  | "workflow"
  | "payroll"
  | "recruitment"
  | "performance"
  | "document"
  | "notification"
  | "audit"
  | "analytics"
  | "reports"
  | "subscription"
  | "billing"
  | "platform";

export type RolePermissionAction =
  | "read"
  | "update"
  | "manage"
  | "self"
  | "apply"
  | "approve"
  | "upload"
  | "delete"
  | "view"
  | "advanced";

export interface RolePermissionEntry {
  group: RolePermissionGroupKey;
  resource: RolePermissionResource;
  action: RolePermissionAction;
  permission: Permission;
}

export interface RolePermissionGroup {
  key: RolePermissionGroupKey;
  entries: RolePermissionEntry[];
}

/**
 * Ordered mirror of backend `src/config/permissions.ts` permission catalog.
 * The UI is a read-only reference because roles/permissions have no CRUD API.
 */
export const ROLE_PERMISSION_ENTRIES: readonly RolePermissionEntry[] = [
  { group: "organization", resource: "org", action: "read", permission: PERMISSIONS.ORG_READ },
  { group: "organization", resource: "org", action: "update", permission: PERMISSIONS.ORG_UPDATE },
  { group: "organization", resource: "settings", action: "read", permission: PERMISSIONS.SETTINGS_READ },
  { group: "organization", resource: "settings", action: "update", permission: PERMISSIONS.SETTINGS_UPDATE },
  { group: "organization", resource: "user", action: "read", permission: PERMISSIONS.USER_READ },
  { group: "organization", resource: "user", action: "manage", permission: PERMISSIONS.USER_MANAGE },

  { group: "people", resource: "employee", action: "read", permission: PERMISSIONS.EMPLOYEE_READ },
  { group: "people", resource: "employee", action: "manage", permission: PERMISSIONS.EMPLOYEE_MANAGE },
  { group: "people", resource: "employee", action: "self", permission: PERMISSIONS.EMPLOYEE_SELF },
  { group: "people", resource: "department", action: "read", permission: PERMISSIONS.DEPARTMENT_READ },
  { group: "people", resource: "department", action: "manage", permission: PERMISSIONS.DEPARTMENT_MANAGE },
  { group: "people", resource: "designation", action: "read", permission: PERMISSIONS.DESIGNATION_READ },
  { group: "people", resource: "designation", action: "manage", permission: PERMISSIONS.DESIGNATION_MANAGE },

  { group: "time", resource: "shift", action: "read", permission: PERMISSIONS.SHIFT_READ },
  { group: "time", resource: "shift", action: "manage", permission: PERMISSIONS.SHIFT_MANAGE },
  { group: "time", resource: "holiday", action: "read", permission: PERMISSIONS.HOLIDAY_READ },
  { group: "time", resource: "holiday", action: "manage", permission: PERMISSIONS.HOLIDAY_MANAGE },
  { group: "time", resource: "attendance", action: "read", permission: PERMISSIONS.ATTENDANCE_READ },
  { group: "time", resource: "attendance", action: "manage", permission: PERMISSIONS.ATTENDANCE_MANAGE },
  { group: "time", resource: "attendance", action: "self", permission: PERMISSIONS.ATTENDANCE_SELF },
  { group: "time", resource: "leave-type", action: "read", permission: PERMISSIONS.LEAVE_TYPE_READ },
  { group: "time", resource: "leave-type", action: "manage", permission: PERMISSIONS.LEAVE_TYPE_MANAGE },
  { group: "time", resource: "leave", action: "read", permission: PERMISSIONS.LEAVE_READ },
  { group: "time", resource: "leave", action: "apply", permission: PERMISSIONS.LEAVE_APPLY },
  { group: "time", resource: "leave", action: "approve", permission: PERMISSIONS.LEAVE_APPROVE },
  { group: "time", resource: "leave", action: "manage", permission: PERMISSIONS.LEAVE_MANAGE },
  { group: "time", resource: "leave", action: "self", permission: PERMISSIONS.LEAVE_SELF },
  { group: "time", resource: "leave-balance", action: "manage", permission: PERMISSIONS.LEAVE_BALANCE_MANAGE },

  { group: "work", resource: "workflow", action: "read", permission: PERMISSIONS.WORKFLOW_READ },
  { group: "work", resource: "workflow", action: "manage", permission: PERMISSIONS.WORKFLOW_MANAGE },
  { group: "work", resource: "payroll", action: "read", permission: PERMISSIONS.PAYROLL_READ },
  { group: "work", resource: "payroll", action: "manage", permission: PERMISSIONS.PAYROLL_MANAGE },
  { group: "work", resource: "payroll", action: "self", permission: PERMISSIONS.PAYROLL_SELF },
  { group: "work", resource: "recruitment", action: "read", permission: PERMISSIONS.RECRUITMENT_READ },
  { group: "work", resource: "recruitment", action: "manage", permission: PERMISSIONS.RECRUITMENT_MANAGE },
  { group: "work", resource: "performance", action: "read", permission: PERMISSIONS.PERFORMANCE_READ },
  { group: "work", resource: "performance", action: "manage", permission: PERMISSIONS.PERFORMANCE_MANAGE },
  { group: "work", resource: "performance", action: "self", permission: PERMISSIONS.PERFORMANCE_SELF },
  { group: "work", resource: "document", action: "read", permission: PERMISSIONS.DOCUMENT_READ },
  { group: "work", resource: "document", action: "upload", permission: PERMISSIONS.DOCUMENT_UPLOAD },
  { group: "work", resource: "document", action: "delete", permission: PERMISSIONS.DOCUMENT_DELETE },
  { group: "work", resource: "document", action: "self", permission: PERMISSIONS.DOCUMENT_SELF },

  { group: "insights", resource: "notification", action: "read", permission: PERMISSIONS.NOTIFICATION_READ },
  { group: "insights", resource: "audit", action: "read", permission: PERMISSIONS.AUDIT_READ },
  { group: "insights", resource: "analytics", action: "view", permission: PERMISSIONS.ANALYTICS_VIEW },
  { group: "insights", resource: "analytics", action: "advanced", permission: PERMISSIONS.ANALYTICS_ADVANCED },
  { group: "insights", resource: "reports", action: "view", permission: PERMISSIONS.REPORTS_VIEW },

  { group: "platform", resource: "subscription", action: "read", permission: PERMISSIONS.SUBSCRIPTION_READ },
  { group: "platform", resource: "subscription", action: "manage", permission: PERMISSIONS.SUBSCRIPTION_MANAGE },
  { group: "platform", resource: "billing", action: "manage", permission: PERMISSIONS.BILLING_MANAGE },
  { group: "platform", resource: "platform", action: "manage", permission: PERMISSIONS.PLATFORM_MANAGE },
];

const ALL_ORG_PERMISSIONS: readonly Permission[] = ROLE_PERMISSION_ENTRIES.map(
  (entry) => entry.permission,
).filter((permission) => permission !== PERMISSIONS.PLATFORM_MANAGE);

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  PLATFORM_OWNER: [PERMISSIONS.PLATFORM_MANAGE],
  COMPANY_ADMIN: ALL_ORG_PERMISSIONS,
  HR_MANAGER: [
    PERMISSIONS.ORG_READ,
    PERMISSIONS.SETTINGS_READ,
    PERMISSIONS.USER_READ,
    PERMISSIONS.EMPLOYEE_READ,
    PERMISSIONS.EMPLOYEE_MANAGE,
    PERMISSIONS.EMPLOYEE_SELF,
    PERMISSIONS.DEPARTMENT_READ,
    PERMISSIONS.DEPARTMENT_MANAGE,
    PERMISSIONS.DESIGNATION_READ,
    PERMISSIONS.DESIGNATION_MANAGE,
    PERMISSIONS.SHIFT_READ,
    PERMISSIONS.SHIFT_MANAGE,
    PERMISSIONS.HOLIDAY_READ,
    PERMISSIONS.HOLIDAY_MANAGE,
    PERMISSIONS.ATTENDANCE_READ,
    PERMISSIONS.ATTENDANCE_MANAGE,
    PERMISSIONS.ATTENDANCE_SELF,
    PERMISSIONS.LEAVE_TYPE_READ,
    PERMISSIONS.LEAVE_TYPE_MANAGE,
    PERMISSIONS.LEAVE_READ,
    PERMISSIONS.LEAVE_APPLY,
    PERMISSIONS.LEAVE_APPROVE,
    PERMISSIONS.LEAVE_MANAGE,
    PERMISSIONS.LEAVE_SELF,
    PERMISSIONS.LEAVE_BALANCE_MANAGE,
    PERMISSIONS.WORKFLOW_READ,
    PERMISSIONS.WORKFLOW_MANAGE,
    PERMISSIONS.PAYROLL_READ,
    PERMISSIONS.PAYROLL_MANAGE,
    PERMISSIONS.PAYROLL_SELF,
    PERMISSIONS.RECRUITMENT_READ,
    PERMISSIONS.RECRUITMENT_MANAGE,
    PERMISSIONS.PERFORMANCE_READ,
    PERMISSIONS.PERFORMANCE_MANAGE,
    PERMISSIONS.PERFORMANCE_SELF,
    PERMISSIONS.DOCUMENT_READ,
    PERMISSIONS.DOCUMENT_UPLOAD,
    PERMISSIONS.DOCUMENT_DELETE,
    PERMISSIONS.DOCUMENT_SELF,
    PERMISSIONS.NOTIFICATION_READ,
    PERMISSIONS.AUDIT_READ,
    PERMISSIONS.ANALYTICS_VIEW,
    PERMISSIONS.REPORTS_VIEW,
    PERMISSIONS.SUBSCRIPTION_READ,
  ],
  DEPARTMENT_MANAGER: [
    PERMISSIONS.ORG_READ,
    PERMISSIONS.SETTINGS_READ,
    PERMISSIONS.EMPLOYEE_READ,
    PERMISSIONS.EMPLOYEE_SELF,
    PERMISSIONS.DEPARTMENT_READ,
    PERMISSIONS.DESIGNATION_READ,
    PERMISSIONS.SHIFT_READ,
    PERMISSIONS.HOLIDAY_READ,
    PERMISSIONS.ATTENDANCE_READ,
    PERMISSIONS.ATTENDANCE_SELF,
    PERMISSIONS.LEAVE_TYPE_READ,
    PERMISSIONS.LEAVE_READ,
    PERMISSIONS.LEAVE_APPLY,
    PERMISSIONS.LEAVE_APPROVE,
    PERMISSIONS.LEAVE_SELF,
    PERMISSIONS.PERFORMANCE_READ,
    PERMISSIONS.PERFORMANCE_MANAGE,
    PERMISSIONS.PERFORMANCE_SELF,
    PERMISSIONS.DOCUMENT_READ,
    PERMISSIONS.DOCUMENT_UPLOAD,
    PERMISSIONS.DOCUMENT_SELF,
    PERMISSIONS.NOTIFICATION_READ,
    PERMISSIONS.ANALYTICS_VIEW,
    PERMISSIONS.REPORTS_VIEW,
  ],
  EMPLOYEE: [
    PERMISSIONS.ORG_READ,
    PERMISSIONS.SETTINGS_READ,
    PERMISSIONS.EMPLOYEE_SELF,
    PERMISSIONS.DEPARTMENT_READ,
    PERMISSIONS.DESIGNATION_READ,
    PERMISSIONS.SHIFT_READ,
    PERMISSIONS.HOLIDAY_READ,
    PERMISSIONS.ATTENDANCE_SELF,
    PERMISSIONS.LEAVE_TYPE_READ,
    PERMISSIONS.LEAVE_APPLY,
    PERMISSIONS.LEAVE_SELF,
    PERMISSIONS.LEAVE_READ,
    PERMISSIONS.PERFORMANCE_SELF,
    PERMISSIONS.PAYROLL_SELF,
    PERMISSIONS.DOCUMENT_READ,
    PERMISSIONS.DOCUMENT_UPLOAD,
    PERMISSIONS.DOCUMENT_SELF,
    PERMISSIONS.NOTIFICATION_READ,
  ],
};

export function getRolePermissionEntries(role: Role): RolePermissionEntry[] {
  const allowed = new Set<string>(ROLE_PERMISSIONS[role] ?? []);
  return ROLE_PERMISSION_ENTRIES.filter((entry) => allowed.has(entry.permission));
}

export function getRolePermissionGroups(role: Role): RolePermissionGroup[] {
  const groups: RolePermissionGroup[] = [];
  for (const entry of getRolePermissionEntries(role)) {
    const existing = groups.find((group) => group.key === entry.group);
    if (existing) {
      existing.entries.push(entry);
    } else {
      groups.push({ key: entry.group, entries: [entry] });
    }
  }
  return groups;
}
