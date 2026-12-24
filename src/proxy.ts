import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { LOCALES, routing } from "@/i18n/routing";

const intlMiddleware = createMiddleware(routing);
const BILLING_RETURN_PATTERN = new RegExp(`^/(${LOCALES.join("|")})/billing/?$`);

/**
 * Stripe checkout and portal return URLs point at `/billing`. Redirect those
 * requests (after locale prefixing) to the localized subscription settings
 * page while preserving the query string.
 */
export default function proxy(request: NextRequest) {
  const match = BILLING_RETURN_PATTERN.exec(request.nextUrl.pathname);
  if (match) {
    const url = request.nextUrl.clone();
    url.pathname = `/${match[1]}/settings/subscription`;
    return NextResponse.redirect(url);
  }
  return intlMiddleware(request);
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
