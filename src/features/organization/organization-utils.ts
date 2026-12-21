import type { Locale } from "@/i18n/routing";
import type { OrganizationProfileFormValues, OrganizationSettingsFormValues } from "./organization-schemas";
import type {
  Department,
  Organization,
  OrganizationSettings,
  UpdateOrganizationInput,
  UpdateOrganizationSettingsInput,
} from "@/types/api";

const DEFAULT_WORKING_DAYS = [1, 2, 3, 4, 5];

function blankToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function organizationToProfileValues(
  organization: Pick<Organization, "name" | "email" | "phone" | "website" | "address">,
): OrganizationProfileFormValues {
  return {
    name: organization.name ?? "",
    email: organization.email ?? "",
    phone: organization.phone ?? "",
    website: organization.website ?? "",
    address: organization.address ?? "",
  };
}

export function profileValuesToUpdateInput(
  values: OrganizationProfileFormValues,
): UpdateOrganizationInput {
  return {
    name: values.name.trim(),
    email: blankToNull(values.email),
    phone: blankToNull(values.phone),
    website: blankToNull(values.website),
    address: blankToNull(values.address),
  };
}

export function settingsToFormValues(
  settings: OrganizationSettings,
  fallbackLocale: Locale,
): OrganizationSettingsFormValues {
  const workingDays = settings.workingDays?.length
    ? [...new Set(settings.workingDays)].sort((a, b) => a - b)
    : [...DEFAULT_WORKING_DAYS];
  return {
    currency: (settings.currency || "USD").toUpperCase(),
    timezone: settings.timezone || "UTC",
    locale: settings.locale ?? fallbackLocale,
    dateFormat: settings.dateFormat ?? "YYYY-MM-DD",
    weekStartDay: settings.weekStartDay ?? 1,
    fiscalYearStartMonth: settings.fiscalYearStartMonth ?? 1,
    workingDays,
  };
}

export function settingsFormToUpdateInput(
  values: OrganizationSettingsFormValues,
): UpdateOrganizationSettingsInput {
  return {
    currency: values.currency.trim().toUpperCase(),
    timezone: values.timezone.trim(),
    locale: values.locale,
    dateFormat: values.dateFormat,
    weekStartDay: values.weekStartDay,
    fiscalYearStartMonth: values.fiscalYearStartMonth,
    workingDays: [...new Set(values.workingDays)].sort((a, b) => a - b),
  };
}

export interface DepartmentHeadcountSummary {
  departmentCount: number;
  assignedEmployees: number;
  largestDepartment: Department | null;
}

export function summarizeDepartments(departments: readonly Department[]): DepartmentHeadcountSummary {
  let assignedEmployees = 0;
  let largestDepartment: Department | null = null;
  for (const department of departments) {
    const count = Number.isFinite(department.employeeCount) ? Math.max(0, department.employeeCount) : 0;
    assignedEmployees += count;
    if (!largestDepartment || count > largestDepartment.employeeCount) {
      largestDepartment = department;
    }
  }
  return {
    departmentCount: departments.length,
    assignedEmployees,
    largestDepartment,
  };
}

export function sortDepartmentsByHeadcount(departments: readonly Department[]): Department[] {
  return [...departments].sort((a, b) => {
    if (b.employeeCount !== a.employeeCount) {
      return b.employeeCount - a.employeeCount;
    }
    return a.name.localeCompare(b.name);
  });
}

export function departmentHeadcountShare(employeeCount: number, totalAssigned: number): number {
  if (totalAssigned <= 0 || !Number.isFinite(employeeCount) || employeeCount <= 0) {
    return 0;
  }
  return Math.min(100, (employeeCount / totalAssigned) * 100);
}
