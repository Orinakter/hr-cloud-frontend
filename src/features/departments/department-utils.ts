import type {
  CreateDepartmentInput,
  Department,
  DepartmentManager,
} from "@/types/api";
import type { DepartmentFormValues } from "./department-schemas";

function blankToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function departmentManagerLabel(
  manager: Pick<DepartmentManager, "firstName" | "lastName" | "employeeCode">,
): string {
  return `${manager.firstName} ${manager.lastName} (${manager.employeeCode})`.trim();
}

export function departmentToFormValues(
  department?: Department | null,
): DepartmentFormValues {
  return {
    name: department?.name ?? "",
    description: department?.description ?? "",
    managerId: department?.managerId ?? "",
  };
}

export function formValuesToDepartmentInput(
  values: DepartmentFormValues,
): CreateDepartmentInput {
  return {
    name: values.name.trim(),
    description: blankToNull(values.description),
    managerId: blankToNull(values.managerId),
  };
}

export function formValuesToUpdateDepartmentInput(
  values: DepartmentFormValues,
): Partial<CreateDepartmentInput> {
  return formValuesToDepartmentInput(values);
}
