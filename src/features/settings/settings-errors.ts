import type { useTranslations } from "next-intl";
import { resolveApiErrorMessage } from "@/lib/api/errors";

type SettingsTranslator = ReturnType<typeof useTranslations<"settings">>;

/** Localizes settings/user/session API errors using the shared settings code catalog. */
export function resolveSettingsError(error: unknown, t: SettingsTranslator): string {
  return resolveApiErrorMessage(error, {
    networkMessage: t("errors.network"),
    fallbackMessage: t("errors.generic"),
    translateCode: (code) => {
      const key = `errors.codes.${code}`;
      return t.has(key) ? t(key) : undefined;
    },
  });
}
