import type { useTranslations } from "next-intl";
import { resolveApiErrorMessage } from "@/lib/api/errors";

type PlatformTranslator = ReturnType<typeof useTranslations<"platform">>;

/** Localizes platform console API errors using the platform code catalog. */
export function resolvePlatformError(error: unknown, t: PlatformTranslator): string {
  return resolveApiErrorMessage(error, {
    networkMessage: t("errors.network"),
    fallbackMessage: t("errors.generic"),
    translateCode: (code) => {
      const key = `errors.codes.${code}`;
      return t.has(key) ? t(key) : undefined;
    },
  });
}
