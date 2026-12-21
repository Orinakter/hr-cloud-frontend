import type { CreateDesignationInput, Designation } from "@/types/api";
import type { DesignationFormValues } from "./designation-schemas";

function blankToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function designationToFormValues(
  designation?: Designation | null,
): DesignationFormValues {
  return {
    title: designation?.title ?? "",
    level: designation?.level ?? "",
    description: designation?.description ?? "",
  };
}

export function formValuesToDesignationInput(
  values: DesignationFormValues,
): CreateDesignationInput {
  return {
    title: values.title.trim(),
    description: blankToNull(values.description),
    level: blankToNull(values.level),
  };
}

export function formValuesToUpdateDesignationInput(
  values: DesignationFormValues,
): Partial<CreateDesignationInput> {
  return formValuesToDesignationInput(values);
}
