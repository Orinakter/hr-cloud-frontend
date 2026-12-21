import type { useTranslations } from "next-intl";
import { resolveApiErrorMessage } from "@/lib/api/errors";

type OrganizationTranslator = ReturnType<typeof useTranslations<"organization">>;

/** Localizes organization API/network errors using catalog codes with a backend-message fallback. */
export function resolveOrganizationError(
  error: unknown,
  t: OrganizationTranslator,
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
