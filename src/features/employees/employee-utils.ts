import { toDateInputValue } from "@/lib/utils/format";
import type {
  CreateEmployeeInput,
  CreateEmploymentHistoryInput,
  Employee,
  JsonValue,
  UpdateEmployeeInput,
} from "@/types/api";
import type { EmployeeFormValues, HistoryFormValues } from "./employee-schemas";

function nullableTrim(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function employeeDisplayName(employee: Pick<Employee, "firstName" | "lastName">): string {
  return `${employee.firstName} ${employee.lastName}`.trim();
}

export function employeeToFormValues(employee?: Employee | null): EmployeeFormValues {
  return {
    employeeCode: employee?.employeeCode ?? "",
    firstName: employee?.firstName ?? "",
    lastName: employee?.lastName ?? "",
    email: employee?.email ?? "",
    phone: employee?.phone ?? "",
    dateOfBirth: employee?.dateOfBirth ?? "",
    gender: employee?.gender ?? "",
    dateOfJoining: employee?.dateOfJoining ?? toDateInputValue(),
    dateOfLeaving: employee?.dateOfLeaving ?? "",
    employmentStatus: employee?.employmentStatus ?? "ACTIVE",
    employmentType: employee?.employmentType ?? "FULL_TIME",
    departmentId: employee?.departmentId ?? "",
    designationId: employee?.designationId ?? "",
    managerId: employee?.managerId ?? "",
    shiftId: employee?.shiftId ?? "",
    userId: employee?.userId ?? "",
    address: employee?.address ?? "",
    city: employee?.city ?? "",
    state: employee?.state ?? "",
    country: employee?.country ?? "",
    postalCode: employee?.postalCode ?? "",
    emergencyContactName: employee?.emergencyContactName ?? "",
    emergencyContactPhone: employee?.emergencyContactPhone ?? "",
    effectiveDate: employee ? toDateInputValue() : "",
  };
}

export function formValuesToCreateInput(values: EmployeeFormValues): CreateEmployeeInput {
  const email = nullableTrim(values.email);
  return {
    employeeCode: values.employeeCode.trim(),
    firstName: values.firstName.trim(),
    lastName: values.lastName.trim(),
    email: email ? email.toLowerCase() : null,
    phone: nullableTrim(values.phone),
    dateOfBirth: nullableTrim(values.dateOfBirth),
    gender: values.gender === "" ? null : values.gender,
    dateOfJoining: values.dateOfJoining.trim(),
    dateOfLeaving: nullableTrim(values.dateOfLeaving),
    employmentStatus: values.employmentStatus,
    employmentType: values.employmentType,
    departmentId: nullableTrim(values.departmentId),
    designationId: nullableTrim(values.designationId),
    managerId: nullableTrim(values.managerId),
    shiftId: nullableTrim(values.shiftId),
    userId: nullableTrim(values.userId),
    address: nullableTrim(values.address),
    city: nullableTrim(values.city),
    state: nullableTrim(values.state),
    country: nullableTrim(values.country),
    postalCode: nullableTrim(values.postalCode),
    emergencyContactName: nullableTrim(values.emergencyContactName),
    emergencyContactPhone: nullableTrim(values.emergencyContactPhone),
  };
}

export function formValuesToUpdateInput(
  values: EmployeeFormValues,
  original?: Employee | null,
): UpdateEmployeeInput {
  const input = formValuesToCreateInput(values);
  const leaving = values.dateOfLeaving.trim();
  const effectiveDate = nullableTrim(values.effectiveDate);

  if (leaving === "") {
    if (values.employmentStatus === "TERMINATED" && !original?.dateOfLeaving) {
      // Omit so the backend can auto-set the leaving date to the effective date.
      delete input.dateOfLeaving;
    } else {
      input.dateOfLeaving = null;
    }
  }

  return {
    ...input,
    ...(effectiveDate ? { effectiveDate } : {}),
  };
}

export function formValuesToHistoryInput(values: HistoryFormValues): CreateEmploymentHistoryInput {
  return {
    eventType: values.eventType,
    title: values.title.trim(),
    effectiveDate: values.effectiveDate.trim(),
    description: nullableTrim(values.description),
  };
}

export type HistoryRecordEntries = Array<{ key: string; value: string }>;

function scalarToText(value: JsonValue): string {
  if (value === null) {
    return "—";
  }
  if (typeof value === "object") {
    return JSON.stringify(value);
  }
  return String(value);
}

/** Converts snapshot JSON (expected scalar record) into displayable key/value rows. */
export function toHistoryRecordEntries(value: JsonValue | null | undefined): HistoryRecordEntries {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return [];
  }
  return Object.entries(value).map(([key, entry]) => ({
    key,
    value: scalarToText(entry),
  }));
}
