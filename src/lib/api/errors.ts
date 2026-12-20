export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly errors?: unknown;
  readonly requestId?: string;

  constructor(options: {
    status: number;
    code: string;
    message: string;
    errors?: unknown;
    requestId?: string;
  }) {
    super(options.message);
    this.name = "ApiError";
    this.status = options.status;
    this.code = options.code;
    this.errors = options.errors;
    this.requestId = options.requestId;
  }
}

export class NetworkError extends Error {
  constructor(message = "Network request failed. Check your connection and try again.") {
    super(message);
    this.name = "NetworkError";
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export function isNetworkError(error: unknown): error is NetworkError {
  return error instanceof NetworkError;
}

export function isUnauthorizedError(error: unknown): boolean {
  return isApiError(error) && error.status === 401;
}

export function isForbiddenError(error: unknown): boolean {
  return isApiError(error) && error.status === 403;
}

export function isFeatureUnavailableError(error: unknown): error is ApiError {
  return isApiError(error) && error.status === 403 && error.code === "FEATURE_NOT_AVAILABLE";
}

export function isNotFoundError(error: unknown): boolean {
  return isApiError(error) && error.status === 404;
}

export interface FeatureUnavailableDetails {
  feature?: string;
  planCode?: string;
}

/** Extracts `{ feature, planCode }` from FEATURE_NOT_AVAILABLE errors when present. */
export function getFeatureUnavailableDetails(error: unknown): FeatureUnavailableDetails | null {
  if (!isFeatureUnavailableError(error)) {
    return null;
  }
  const raw = error.errors;
  const result: FeatureUnavailableDetails = {};
  if (raw && typeof raw === "object") {
    const record = raw as Record<string, unknown>;
    if (typeof record.feature === "string") {
      result.feature = record.feature;
    }
    if (typeof record.planCode === "string") {
      result.planCode = record.planCode;
    }
  }
  return result;
}

/** Extracts the first validation message from an ApiError `errors` payload if available. */
export function getFirstErrorDetail(error: ApiError): string | null {
  const raw = error.errors;
  if (Array.isArray(raw)) {
    for (const entry of raw) {
      if (entry && typeof entry === "object") {
        const detail = entry as Record<string, unknown>;
        if (typeof detail.message === "string" && detail.message.length > 0) {
          return detail.message;
        }
      }
    }
  }
  return null;
}

/**
 * Localizes common backend error codes using the provided translator and falls back
 * to the backend message (always authoritative).
 */
export function getErrorMessage(
  error: unknown,
  translateCode?: (code: string) => string | undefined,
): string {
  if (isApiError(error)) {
    const localized = translateCode?.(error.code);
    if (localized) {
      return localized;
    }
    const detail = getFirstErrorDetail(error);
    if (detail) {
      return detail;
    }
    return error.message;
  }
  if (isNetworkError(error)) {
    return error.message;
  }
  if (error instanceof Error && error.message.length > 0) {
    return error.message;
  }
  return "Something went wrong. Please try again.";
}

export interface ApiErrorMessageOptions {
  translateCode?: (code: string) => string | undefined;
  networkMessage: string;
  fallbackMessage: string;
}

/** Resolves an API/network/unknown error into a localized message using supplied fallbacks. */
export function resolveApiErrorMessage(
  error: unknown,
  options: ApiErrorMessageOptions,
): string {
  if (isNetworkError(error)) {
    return options.networkMessage;
  }
  if (isApiError(error)) {
    return getErrorMessage(error, options.translateCode);
  }
  return options.fallbackMessage;
}
