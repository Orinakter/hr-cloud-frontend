import type { useTranslations } from "next-intl";
import { isApiError, resolveApiErrorMessage } from "@/lib/api/errors";

type AttendanceTranslator = ReturnType<typeof useTranslations<"attendance">>;

/** True when the account has no linked employee profile and must contact an admin. */
export function isEmployeeProfileRequiredError(error: unknown): boolean {
  return isApiError(error) && error.code === "EMPLOYEE_PROFILE_REQUIRED";
}

/** True for check-in/out conflicts where refreshing today's record resynchronizes the UI. */
export function isAttendanceStateConflictError(error: unknown): boolean {
  if (!isApiError(error)) {
    return false;
  }
  return (
    error.code === "ATTENDANCE_ALREADY_CHECKED_IN" ||
    error.code === "ATTENDANCE_ALREADY_CHECKED_OUT" ||
    error.code === "ATTENDANCE_NOT_CHECKED_IN"
  );
}

/** Localizes attendance API/network errors using catalog codes with a backend-message fallback. */
export function resolveAttendanceError(
  error: unknown,
  t: AttendanceTranslator,
): string {
  return resolveApiErrorMessage(error, {
    networkMessage: t("errors.network"),
    fallbackMessage: t("errors.generic"),
    translateCode: (code) => {
      const key = `errors.codes.${code}`;
      return t.has(key) ? t(key) : undefined;
    },
  });
}
