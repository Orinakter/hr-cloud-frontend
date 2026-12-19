export const PERMISSIONS = {
  ORG_READ: "org:read",
  ORG_UPDATE: "org:update",
  SETTINGS_READ: "settings:read",
  SETTINGS_UPDATE: "settings:update",
  USER_READ: "user:read",
  USER_MANAGE: "user:manage",
  EMPLOYEE_READ: "employee:read",
  EMPLOYEE_MANAGE: "employee:manage",
  EMPLOYEE_SELF: "employee:self",
  DEPARTMENT_READ: "department:read",
  DEPARTMENT_MANAGE: "department:manage",
  DESIGNATION_READ: "designation:read",
  DESIGNATION_MANAGE: "designation:manage",
  SHIFT_READ: "shift:read",
  SHIFT_MANAGE: "shift:manage",
  HOLIDAY_READ: "holiday:read",
  HOLIDAY_MANAGE: "holiday:manage",
  ATTENDANCE_READ: "attendance:read",
  ATTENDANCE_MANAGE: "attendance:manage",
  ATTENDANCE_SELF: "attendance:self",
  LEAVE_TYPE_READ: "leave-type:read",
  LEAVE_TYPE_MANAGE: "leave-type:manage",
  LEAVE_READ: "leave:read",
  LEAVE_APPLY: "leave:apply",
  LEAVE_APPROVE: "leave:approve",
  LEAVE_MANAGE: "leave:manage",
  LEAVE_SELF: "leave:self",
  LEAVE_BALANCE_MANAGE: "leave-balance:manage",
  WORKFLOW_READ: "workflow:read",
  WORKFLOW_MANAGE: "workflow:manage",
  PAYROLL_READ: "payroll:read",
  PAYROLL_MANAGE: "payroll:manage",
  PAYROLL_SELF: "payroll:self",
  RECRUITMENT_READ: "recruitment:read",
  RECRUITMENT_MANAGE: "recruitment:manage",
  PERFORMANCE_READ: "performance:read",
  PERFORMANCE_MANAGE: "performance:manage",
  PERFORMANCE_SELF: "performance:self",
  DOCUMENT_READ: "document:read",
  DOCUMENT_UPLOAD: "document:upload",
  DOCUMENT_DELETE: "document:delete",
  DOCUMENT_SELF: "document:self",
  NOTIFICATION_READ: "notification:read",
  AUDIT_READ: "audit:read",
  ANALYTICS_VIEW: "analytics:view",
  REPORTS_VIEW: "reports:view",
  ANALYTICS_ADVANCED: "analytics:advanced",
  SUBSCRIPTION_READ: "subscription:read",
  SUBSCRIPTION_MANAGE: "subscription:manage",
  BILLING_MANAGE: "billing:manage",
  PLATFORM_MANAGE: "platform:manage",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export function can(permissions: readonly string[], permission: Permission): boolean {
  return permissions.includes(permission);
}

export function canAny(permissions: readonly string[], required: readonly Permission[]): boolean {
  return required.some((permission) => permissions.includes(permission));
}

export function canAll(permissions: readonly string[], required: readonly Permission[]): boolean {
  return required.every((permission) => permissions.includes(permission));
}

export const ROLE_LABEL_KEYS = {
  PLATFORM_OWNER: "roles.platformOwner",
  COMPANY_ADMIN: "roles.companyAdmin",
  HR_MANAGER: "roles.hrManager",
  DEPARTMENT_MANAGER: "roles.departmentManager",
  EMPLOYEE: "roles.employee",
} as const;
