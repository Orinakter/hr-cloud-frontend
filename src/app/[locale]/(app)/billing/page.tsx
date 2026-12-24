import { redirect } from "next/navigation";
import { normalizeLocale } from "@/i18n/server";

interface BillingReturnPageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/**
 * Compatibility route for Stripe checkout/portal return URLs that point at
 * `/billing`. Forwards to the localized subscription settings page while
 * preserving query parameters (`checkout`, `session_id`, ...).
 */
export default async function BillingReturnRoutePage({
  params,
  searchParams,
}: BillingReturnPageProps) {
  const { locale } = await params;
  const query = await searchParams;
  const search = new URLSearchParams();

  for (const [key, value] of Object.entries(query)) {
    if (Array.isArray(value)) {
      for (const entry of value) {
        search.append(key, entry);
      }
    } else if (value !== undefined) {
      search.set(key, value);
    }
  }

  const suffix = search.toString();
  redirect(
    `/${normalizeLocale(locale)}/settings/subscription${suffix ? `?${suffix}` : ""}`,
  );
}
