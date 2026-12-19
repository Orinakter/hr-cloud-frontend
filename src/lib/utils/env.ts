export const DEFAULT_API_BASE_URL = "http://localhost:5000/api/v1";
export const DEFAULT_SITE_URL = "http://localhost:3000";

function trimTrailingSlash(value: string): string {
  return value.replace(/\/+$/, "");
}

function normalizeApiBaseUrl(raw: string): string {
  const trimmed = trimTrailingSlash(raw.trim());
  if (trimmed.endsWith("/api/v1")) {
    return trimmed;
  }
  return `${trimmed}/api/v1`;
}

export function getApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_BASE_URL;
  if (!configured || configured.trim().length === 0) {
    return DEFAULT_API_BASE_URL;
  }
  return normalizeApiBaseUrl(configured);
}

export function getSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured && configured.trim().length > 0) {
    return trimTrailingSlash(configured);
  }
  return DEFAULT_SITE_URL;
}
