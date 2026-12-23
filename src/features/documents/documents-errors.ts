import type { useTranslations } from "next-intl";
import { resolveApiErrorMessage } from "@/lib/api/errors";

type DocumentsTranslator = ReturnType<typeof useTranslations<"documents">>;

/** Localizes document API/network errors with a backend-message fallback. */
export function resolveDocumentError(
  error: unknown,
  t: DocumentsTranslator,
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
