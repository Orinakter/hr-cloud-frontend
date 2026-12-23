import type { useTranslations } from "next-intl";
import { resolveApiErrorMessage } from "@/lib/api/errors";

type PayrollTranslator = ReturnType<typeof useTranslations<"payroll">>;

/** Localizes payroll API/network errors using catalog codes with a backend-message fallback. */
export function resolvePayrollError(error: unknown, t: PayrollTranslator): string {
  return resolveApiErrorMessage(error, {
    networkMessage: t("errors.network"),
    fallbackMessage: t("errors.generic"),
    translateCode: (code) => {
      const key = `errors.codes.${code}`;
      return t.has(key) ? t(key) : undefined;
    },
  });
}
