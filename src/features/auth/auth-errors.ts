import { getErrorMessage, isApiError, isNetworkError } from "@/lib/api/errors";

export interface AuthErrorTranslatorOptions {
  translateCode: (code: string) => string | undefined;
  networkMessage: string;
  fallbackMessage: string;
}

/**
 * Resolves an auth API error into a localized message: known backend codes map
 * to localized copy, network failures use the network message, and unknown
 * API errors fall back to the backend message (authoritative).
 */
export function resolveAuthError(error: unknown, options: AuthErrorTranslatorOptions): string {
  if (isNetworkError(error)) {
    return options.networkMessage;
  }
  if (isApiError(error)) {
    return getErrorMessage(error, options.translateCode);
  }
  return options.fallbackMessage;
}

export function isDuplicateEmailError(error: unknown): boolean {
  return isApiError(error) && error.code === "EMAIL_ALREADY_REGISTERED";
}

/** Resolves an OAuth redirect `?code=` value into localized copy. */
export function resolveOAuthCodeMessage(
  code: string | null | undefined,
  translateCode: (code: string) => string | undefined,
  fallbackMessage: string,
): string {
  if (!code) {
    return fallbackMessage;
  }
  return translateCode(code) ?? fallbackMessage;
}
