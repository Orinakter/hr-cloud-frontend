import type { useTranslations } from "next-intl";
import { isApiError, resolveApiErrorMessage } from "@/lib/api/errors";

type WorkflowsTranslator = ReturnType<typeof useTranslations<"workflows">>;

function readNumber(record: Record<string, unknown>, key: string): number | null {
  const value = record[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** Localizes workflow API/network errors using catalog codes with a backend-message fallback. */
export function resolveWorkflowError(
  error: unknown,
  t: WorkflowsTranslator,
): string {
  if (isApiError(error) && error.code === "WORKFLOW_IN_USE") {
    const raw = error.errors;
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      const count = readNumber(raw as Record<string, unknown>, "requestCount");
      if (count !== null) {
        return t("errors.workflowInUse", { count });
      }
    }
  }

  return resolveApiErrorMessage(error, {
    networkMessage: t("errors.network"),
    fallbackMessage: t("errors.generic"),
    translateCode: (code) => {
      const key = `errors.codes.${code}`;
      return t.has(key) ? t(key) : undefined;
    },
  });
}
