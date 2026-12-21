import type { EmployeeListQuery } from "@/lib/api/employees";
import type { DepartmentListQuery, DesignationListQuery } from "@/lib/api/departments";
import type { ShiftListQuery } from "@/lib/api/shifts-holidays";
import type { UserListQuery } from "@/types/api";
import type {
  EmploymentHistoryEventType,
  EmploymentStatus,
  EmploymentType,
  Gender,
} from "@/types/api";

export const EMPLOYEE_PAGE_SIZE = 10;
export const HISTORY_PAGE_SIZE = 10;
export const LOOKUP_PAGE_SIZE = 100;

export const EMPLOYMENT_STATUSES = [
  "ACTIVE",
  "INACTIVE",
  "TERMINATED",
  "ON_LEAVE",
] as const satisfies readonly EmploymentStatus[];

export const EMPLOYMENT_TYPES = [
  "FULL_TIME",
  "PART_TIME",
  "CONTRACT",
  "INTERN",
] as const satisfies readonly EmploymentType[];

export const GENDERS = [
  "MALE",
  "FEMALE",
  "OTHER",
  "PREFER_NOT_TO_SAY",
] as const satisfies readonly Gender[];

export const HISTORY_EVENT_TYPES = [
  "HIRED",
  "PROMOTED",
  "TRANSFERRED",
  "DESIGNATION_CHANGE",
  "DEPARTMENT_CHANGE",
  "MANAGER_CHANGE",
  "SALARY_CHANGE",
  "STATUS_CHANGE",
  "TERMINATED",
  "REHIRED",
  "OTHER",
] as const satisfies readonly EmploymentHistoryEventType[];

export const EMPLOYEE_SORT_BY_VALUES = [
  "firstName",
  "lastName",
  "employeeCode",
  "dateOfJoining",
  "employmentStatus",
  "createdAt",
  "updatedAt",
] as const satisfies readonly NonNullable<EmployeeListQuery["sortBy"]>[];

export type EmployeeSortBy = (typeof EMPLOYEE_SORT_BY_VALUES)[number];

export function isEmploymentStatus(value: string): value is EmploymentStatus {
  return (EMPLOYMENT_STATUSES as readonly string[]).includes(value);
}

export function isEmploymentType(value: string): value is EmploymentType {
  return (EMPLOYMENT_TYPES as readonly string[]).includes(value);
}

export function isEmployeeSortBy(value: string): value is EmployeeSortBy {
  return (EMPLOYEE_SORT_BY_VALUES as readonly string[]).includes(value);
}

export function isHistoryEventType(value: string): value is EmploymentHistoryEventType {
  return (HISTORY_EVENT_TYPES as readonly string[]).includes(value);
}

export const EMPLOYMENT_STATUS_KEYS: Record<EmploymentStatus, string> = {
  ACTIVE: "statuses.active",
  INACTIVE: "statuses.inactive",
  TERMINATED: "statuses.terminated",
  ON_LEAVE: "statuses.onLeave",
};

export const EMPLOYMENT_TYPE_KEYS: Record<EmploymentType, string> = {
  FULL_TIME: "types.fullTime",
  PART_TIME: "types.partTime",
  CONTRACT: "types.contract",
  INTERN: "types.intern",
};

export const GENDER_KEYS: Record<Gender, string> = {
  MALE: "genders.male",
  FEMALE: "genders.female",
  OTHER: "genders.other",
  PREFER_NOT_TO_SAY: "genders.preferNotToSay",
};

export const HISTORY_EVENT_KEYS: Record<EmploymentHistoryEventType, string> = {
  HIRED: "historyEventTypes.hired",
  PROMOTED: "historyEventTypes.promoted",
  TRANSFERRED: "historyEventTypes.transferred",
  DESIGNATION_CHANGE: "historyEventTypes.designationChange",
  DEPARTMENT_CHANGE: "historyEventTypes.departmentChange",
  MANAGER_CHANGE: "historyEventTypes.managerChange",
  SALARY_CHANGE: "historyEventTypes.salaryChange",
  STATUS_CHANGE: "historyEventTypes.statusChange",
  TERMINATED: "historyEventTypes.terminated",
  REHIRED: "historyEventTypes.rehired",
  OTHER: "historyEventTypes.other",
};

export const EMPLOYMENT_STATUS_BADGE: Record<
  EmploymentStatus,
  "success" | "warning" | "muted" | "danger"
> = {
  ACTIVE: "success",
  ON_LEAVE: "warning",
  INACTIVE: "muted",
  TERMINATED: "danger",
};

export const EMPLOYEE_SORT_KEYS: Record<EmployeeSortBy, string> = {
  firstName: "directory.sort.firstName",
  lastName: "directory.sort.lastName",
  employeeCode: "directory.sort.employeeCode",
  dateOfJoining: "directory.sort.dateOfJoining",
  employmentStatus: "directory.sort.employmentStatus",
  createdAt: "directory.sort.createdAt",
  updatedAt: "directory.sort.updatedAt",
};

export const DEPARTMENT_OPTIONS_QUERY = {
  page: 1,
  limit: LOOKUP_PAGE_SIZE,
  sortBy: "name",
  sortOrder: "asc",
} as const satisfies DepartmentListQuery;

export const DESIGNATION_OPTIONS_QUERY = {
  page: 1,
  limit: LOOKUP_PAGE_SIZE,
  sortBy: "title",
  sortOrder: "asc",
} as const satisfies DesignationListQuery;

export const SHIFT_OPTIONS_QUERY = {
  page: 1,
  limit: LOOKUP_PAGE_SIZE,
  isActive: true,
  sortBy: "name",
  sortOrder: "asc",
} as const satisfies ShiftListQuery;

export const USER_OPTIONS_QUERY = {
  page: 1,
  limit: LOOKUP_PAGE_SIZE,
  sortBy: "name",
  sortOrder: "asc",
} as const satisfies UserListQuery;

export const MANAGER_OPTIONS_QUERY = {
  page: 1,
  limit: LOOKUP_PAGE_SIZE,
  sortBy: "firstName",
  sortOrder: "asc",
} as const satisfies EmployeeListQuery;
