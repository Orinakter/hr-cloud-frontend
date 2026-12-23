import type { useTranslations } from "next-intl";
import { isApiError, resolveApiErrorMessage } from "@/lib/api/errors";
import { formatNumber } from "@/lib/utils/format";

type LeaveBalancesTranslator = ReturnType<typeof useTranslations<"leaveBalances">>;

function readNumber(record: Record<string, unknown>, key: string): number | null {
  const value = record[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** Localizes leave balance API/network errors using catalog codes with a backend-message fallback. */
export function resolveLeaveBalanceError(
  error: unknown,
  t: LeaveBalancesTranslator,
  locale: string,
): string {
  if (isApiError(error) && error.code === "LEAVE_BALANCE_BELOW_USED") {
    const raw = error.errors;
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      const record = raw as Record<string, unknown>;
      const used = readNumber(record, "usedDays");
      const allocated = readNumber(record, "allocatedDays");
      if (used !== null && allocated !== null) {
        return t("errors.belowUsed", {
          used: formatNumber(used, locale),
          allocated: formatNumber(allocated, locale),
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
