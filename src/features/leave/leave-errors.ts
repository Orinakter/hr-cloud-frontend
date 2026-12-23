import type { useTranslations } from "next-intl";
import { isApiError, resolveApiErrorMessage } from "@/lib/api/errors";
import { formatNumber } from "@/lib/utils/format";

type LeaveTranslator = ReturnType<typeof useTranslations<"leave">>;

function readNumber(record: Record<string, unknown>, key: string): number | null {
  const value = record[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** Localizes leave API/network errors using catalog codes with a backend-message fallback. */
export function resolveLeaveError(
  error: unknown,
  t: LeaveTranslator,
  locale: string,
): string {
  if (isApiError(error) && error.code === "LEAVE_BALANCE_INSUFFICIENT") {
    const raw = error.errors;
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      const record = raw as Record<string, unknown>;
      const available = readNumber(record, "availableDays");
      const requested = readNumber(record, "requestedDays");
      if (available !== null && requested !== null) {
        return t("errors.balanceInsufficient", {
          available: formatNumber(available, locale),
          requested: formatNumber(requested, locale),
        });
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
