import { Suspense, type ReactNode } from "react";
import { resolveLocale } from "@/i18n/server";
import { MarketingFooter } from "@/components/marketing/marketing-footer";
import { MarketingHeader } from "@/components/marketing/marketing-header";
import { OAuthErrorNotice } from "@/features/auth/oauth-error-notice";

export default async function MarketingLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  await resolveLocale(params);

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Suspense fallback={null}>
        <OAuthErrorNotice />
      </Suspense>
      <MarketingHeader />
      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>
      <MarketingFooter />
    </div>
  );
}
