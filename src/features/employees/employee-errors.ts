import type { useTranslations } from "next-intl";
import { isApiError, resolveApiErrorMessage } from "@/lib/api/errors";

type EmployeesTranslator = ReturnType<typeof useTranslations<"employees">>;

function readNumber(record: Record<string, unknown>, key: string): number | null {
  const value = record[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** Localizes employee API/network errors using catalog codes with a backend-message fallback. */
export function resolveEmployeeError(error: unknown, t: EmployeesTranslator): string {
  if (isApiError(error)) {
    if (error.code === "PLAN_LIMIT_REACHED") {
      const raw = error.errors;
      if (raw && typeof raw === "object" && !Array.isArray(raw)) {
        const record = raw as Record<string, unknown>;
        const current = readNumber(record, "current");
        const limit = readNumber(record, "limit");
        if (current !== null && limit !== null) {
          return t("errors.planLimit", { current, limit });
        }
      }
    }
    if (error.code === "FEATURE_NOT_AVAILABLE") {
      return t("access.featureDescription");
    }
  }

  return resolveApiErrorMessage(error, {
    networkMessage: t("errors.network"),
    fallbackMessage: t("errors.generic"),
    translateCode: (code) => {
      const key = `errors.codes.${code}`;
      return t.has(key) ? t(key) : undefined;
    },
  });
}
