import { LOCALES } from "@/i18n/routing";

const AUTH_ENTRY_SEGMENTS = [
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
] as const;

function stripLocalePrefix(path: string): string {
  for (const locale of LOCALES) {
    const prefix = `/${locale}`;
    if (path === prefix) {
      return "/";
    }
    if (
      path.startsWith(`${prefix}/`) ||
      path.startsWith(`${prefix}?`) ||
      path.startsWith(`${prefix}#`)
    ) {
      return path.slice(prefix.length);
    }
  }
  return path;
}

function isSafeInternalPath(path: string): boolean {
  if (!path.startsWith("/") || path.startsWith("//")) {
    return false;
  }
  if (path.includes("\\")) {
    return false;
  }
  // Reject ASCII control characters (including CR/LF/null) that could split URLs.
  for (let index = 0; index < path.length; index += 1) {
    const code = path.charCodeAt(index);
    if (code <= 0x1f || code === 0x7f) {
      return false;
    }
  }
  return true;
}

/**
 * Normalizes a `?next=` value into a locale-less internal path. Rejects external
 * URLs, protocol-relative URLs and auth entry pages to prevent redirect loops.
 */
export function resolvePostLoginPath(
  next: string | null | undefined,
  fallback = "/dashboard",
): string {
  if (typeof next !== "string") {
    return fallback;
  }
  const trimmed = next.trim();
  if (!isSafeInternalPath(trimmed)) {
    return fallback;
  }

  const internal = stripLocalePrefix(trimmed);
  if (!internal.startsWith("/") || internal.startsWith("//")) {
    return fallback;
  }

  const pathname = internal.split(/[?#]/, 1)[0] ?? internal;
  if (
    AUTH_ENTRY_SEGMENTS.some(
      (segment) => pathname === segment || pathname.startsWith(`${segment}/`),
    )
  ) {
    return fallback;
  }

  if (internal === "") {
    return "/";
  }
  return internal.startsWith("?") || internal.startsWith("#") ? `/${internal}` : internal;
}

/** Builds the locale-prefixed path used as the backend Google OAuth redirect path. */
export function buildLocalizedRedirectPath(locale: string, internalPath: string): string {
  const normalized = internalPath === "/" ? "" : internalPath;
  return `/${locale}${normalized}`;
}

/** Resolves the final path returned to the backend after Google OAuth completes. */
export function resolveOAuthRedirectTarget(
  locale: string,
  next: string | null | undefined,
): string {
  return buildLocalizedRedirectPath(locale, resolvePostLoginPath(next));
}

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function normalizePlanCode(value: string | null | undefined): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim().toUpperCase();
  return /^[A-Z0-9_]{1,40}$/.test(trimmed) ? trimmed : null;
}

/** Builds the onboarding target after registration, preserving a validated plan code. */
export function buildOnboardingPath(planCode?: string | null): string {
  const plan = normalizePlanCode(planCode);
  return plan ? `/onboarding?plan=${encodeURIComponent(plan)}` : "/onboarding";
}

/** Navigates the browser to a backend-provided external URL (e.g. Google OAuth). */
export function redirectToExternal(url: string): void {
  window.location.assign(url);
}
