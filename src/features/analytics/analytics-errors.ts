import type { useTranslations } from "next-intl";
import { resolveApiErrorMessage } from "@/lib/api/errors";

type AnalyticsTranslator = ReturnType<typeof useTranslations<"analytics">>;

/** Localizes analytics API/network errors using catalog codes with a backend-message fallback. */
export function resolveAnalyticsError(
  error: unknown,
  t: AnalyticsTranslator,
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
