import type { useTranslations } from "next-intl";
import { resolveApiErrorMessage } from "@/lib/api/errors";

type NotificationsTranslator = ReturnType<typeof useTranslations<"notifications">>;

/** Localizes notification API/network errors using catalog codes with a backend-message fallback. */
export function resolveNotificationError(
  error: unknown,
  t: NotificationsTranslator,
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
