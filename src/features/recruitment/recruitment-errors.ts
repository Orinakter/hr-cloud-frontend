import type { useTranslations } from "next-intl";
import { isApiError, resolveApiErrorMessage } from "@/lib/api/errors";
import { HIRING_STAGE_KEYS, isHiringStage } from "./recruitment-config";

type RecruitmentTranslator = ReturnType<typeof useTranslations<"recruitment">>;

function readNumber(record: Record<string, unknown>, key: string): number | null {
  const value = record[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function readString(record: Record<string, unknown>, key: string): string | null {
  const value = record[key];
  return typeof value === "string" && value.length > 0 ? value : null;
}

function readErrorRecord(error: unknown): Record<string, unknown> | null {
  if (!isApiError(error)) {
    return null;
  }
  const raw = error.errors;
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  return null;
}

/** Localizes recruitment API/network errors using catalog codes with a backend-message fallback. */
export function resolveRecruitmentError(
  error: unknown,
  t: RecruitmentTranslator,
): string {
  if (isApiError(error) && error.code === "JOB_OPENING_IN_USE") {
    const record = readErrorRecord(error);
    const count = record ? readNumber(record, "applicantCount") : null;
    if (count !== null) {
      return t("errors.jobInUse", { count });
    }
  }

  if (isApiError(error) && error.code === "APPLICANT_HAS_DOCUMENTS") {
    const record = readErrorRecord(error);
    const count = record ? readNumber(record, "documentCount") : null;
    if (count !== null) {
      return t("errors.applicantHasDocuments", { count });
    }
  }

  if (isApiError(error) && error.code === "APPLICANT_INVALID_STAGE_TRANSITION") {
    const record = readErrorRecord(error);
    const from = record ? readString(record, "from") : null;
    const to = record ? readString(record, "to") : null;
    if (from && to && isHiringStage(from) && isHiringStage(to)) {
      return t("errors.invalidStageTransition", {
        from: t(HIRING_STAGE_KEYS[from]),
        to: t(HIRING_STAGE_KEYS[to]),
      });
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
