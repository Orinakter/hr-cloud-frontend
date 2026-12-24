import type { useTranslations } from "next-intl";
import { resolveApiErrorMessage } from "@/lib/api/errors";

type ReportsTranslator = ReturnType<typeof useTranslations<"reports">>;

/** Localizes report API/network errors using catalog codes with a backend-message fallback. */
export function resolveReportError(
  error: unknown,
  t: ReportsTranslator,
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
