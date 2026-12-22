import type { useTranslations } from "next-intl";
import { resolveApiErrorMessage } from "@/lib/api/errors";

type HolidaysTranslator = ReturnType<typeof useTranslations<"holidays">>;

/** Localizes holiday API/network errors using catalog codes with a backend-message fallback. */
export function resolveHolidayError(
  error: unknown,
  t: HolidaysTranslator,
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
