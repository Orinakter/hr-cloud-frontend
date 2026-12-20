/** Navigates the browser to an external URL provided by the backend (e.g. Stripe or Google). */
export function redirectToExternal(url: string): void {
  window.location.assign(url);
}
