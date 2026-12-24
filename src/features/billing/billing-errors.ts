import type { useTranslations } from "next-intl";
import { resolveApiErrorMessage } from "@/lib/api/errors";

type BillingTranslator = ReturnType<typeof useTranslations<"subscription">>;

/** Localizes subscription/billing API errors using the subscription code catalog. */
export function resolveBillingError(error: unknown, t: BillingTranslator): string {
  return resolveApiErrorMessage(error, {
    networkMessage: t("errors.network"),
    fallbackMessage: t("errors.generic"),
    translateCode: (code) => {
      const key = `errors.codes.${code}`;
      return t.has(key) ? t(key) : undefined;
    },
  });
}
