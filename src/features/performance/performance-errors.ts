import type { useTranslations } from "next-intl";
import { isApiError, resolveApiErrorMessage } from "@/lib/api/errors";
import {
  GOAL_STATUS_KEYS,
  isGoalStatus,
  isReviewStatus,
  REVIEW_STATUS_KEYS,
} from "./performance-config";

type PerformanceTranslator = ReturnType<typeof useTranslations<"performance">>;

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

/** Localizes performance API/network errors using catalog codes with a backend-message fallback. */
export function resolvePerformanceError(
  error: unknown,
  t: PerformanceTranslator,
): string {
  if (isApiError(error) && error.code === "PERFORMANCE_REVIEW_INVALID_STATE") {
    const record = readErrorRecord(error);
    const status = record ? readString(record, "status") : null;
    if (status && isReviewStatus(status)) {
      return t("errors.invalidState", {
        status: t(REVIEW_STATUS_KEYS[status]),
      });
    }
  }

  if (isApiError(error) && error.code === "PERFORMANCE_GOAL_INVALID_STATE") {
    const record = readErrorRecord(error);
    const status = record ? readString(record, "status") : null;
    if (status && isGoalStatus(status)) {
      return t("errors.goalInvalidState", {
        status: t(GOAL_STATUS_KEYS[status]),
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
