/** Only backend-provided HTTPS URLs may be used for external redirects. */
export function isSafeExternalRedirectUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed.length === 0) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

/** Navigates the browser to an external URL provided by the backend (e.g. Stripe or Google). */
export function redirectToExternal(url: string): void {
  window.location.assign(url);
}
