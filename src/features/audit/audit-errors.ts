import type { useTranslations } from "next-intl";
import { resolveApiErrorMessage } from "@/lib/api/errors";

type AuditLogsTranslator = ReturnType<typeof useTranslations<"auditLogs">>;

/** Localizes audit log API/network errors using catalog codes with a backend-message fallback. */
export function resolveAuditLogError(
  error: unknown,
  t: AuditLogsTranslator,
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
