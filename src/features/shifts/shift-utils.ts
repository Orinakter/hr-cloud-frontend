import type { CreateShiftInput, Shift } from "@/types/api";
import {
  SHIFT_DEFAULT_WORKING_DAYS,
  SHIFT_WORKING_DAY_VALUES,
} from "./shift-config";
import type { ShiftFormValues } from "./shift-schemas";

/** Keeps only valid weekday indexes (0=Sunday..6=Saturday), unique and ascending. */
export function normalizeWorkingDays(days: readonly number[]): number[] {
  return [...new Set(days)]
    .filter((day) => SHIFT_WORKING_DAY_VALUES.includes(day))
    .sort((a, b) => a - b);
}

export function shiftToFormValues(shift?: Shift | null): ShiftFormValues {
  return {
    name: shift?.name ?? "",
    startTime: shift?.startTime ?? "09:00",
    endTime: shift?.endTime ?? "17:00",
    breakMinutes: String(shift?.breakMinutes ?? 0),
    graceMinutes: String(shift?.graceMinutes ?? 0),
    workingDays: normalizeWorkingDays(
      shift?.workingDays?.length ? shift.workingDays : SHIFT_DEFAULT_WORKING_DAYS,
    ),
    isActive: shift?.isActive ?? true,
  };
}

export function formValuesToShiftInput(values: ShiftFormValues): CreateShiftInput {
  return {
    name: values.name.trim(),
    startTime: values.startTime.trim(),
    endTime: values.endTime.trim(),
    breakMinutes: Number.parseInt(values.breakMinutes, 10),
    graceMinutes: Number.parseInt(values.graceMinutes, 10),
    workingDays: normalizeWorkingDays(values.workingDays),
    isActive: values.isActive,
  };
}

export function formValuesToUpdateShiftInput(
  values: ShiftFormValues,
): Partial<CreateShiftInput> {
  return formValuesToShiftInput(values);
}
