import type { useTranslations } from "next-intl";
import { isApiError, resolveApiErrorMessage } from "@/lib/api/errors";

type DesignationsTranslator = ReturnType<typeof useTranslations<"designations">>;

function readNumber(record: Record<string, unknown>, key: string): number | null {
  const value = record[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** Localizes designation API/network errors using catalog codes with a backend-message fallback. */
export function resolveDesignationError(
  error: unknown,
  t: DesignationsTranslator,
): string {
  if (isApiError(error) && error.code === "DESIGNATION_IN_USE") {
    const raw = error.errors;
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      const count = readNumber(raw as Record<string, unknown>, "employeeCount");
      if (count !== null) {
        return t("errors.designationInUse", { count });
      }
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
