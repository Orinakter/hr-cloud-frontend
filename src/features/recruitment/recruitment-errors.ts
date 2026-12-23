import type { useTranslations } from "next-intl";
import { isApiError, resolveApiErrorMessage } from "@/lib/api/errors";

type RecruitmentTranslator = ReturnType<typeof useTranslations<"recruitment">>;

function readNumber(record: Record<string, unknown>, key: string): number | null {
  const value = record[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** Localizes recruitment API/network errors using catalog codes with a backend-message fallback. */
export function resolveRecruitmentError(
  error: unknown,
  t: RecruitmentTranslator,
): string {
  if (isApiError(error) && error.code === "JOB_OPENING_IN_USE") {
    const raw = error.errors;
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      const count = readNumber(raw as Record<string, unknown>, "applicantCount");
      if (count !== null) {
        return t("errors.jobInUse", { count });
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
