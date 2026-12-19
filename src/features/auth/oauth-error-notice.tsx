"use client";

import { useState } from "react";
import { AlertCircle, X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { resolveOAuthCodeMessage } from "./auth-errors";

/**
 * Displays a dismissible banner when the backend OAuth callback redirects back
 * with `?oauth=error&code=...`. Must be rendered inside a Suspense boundary.
 */
export function OAuthErrorNotice() {
  const searchParams = useSearchParams();
  const t = useTranslations("auth");
  const [dismissed, setDismissed] = useState(false);

  if (dismissed || searchParams.get("oauth") !== "error") {
    return null;
  }

  const translateCode = (code: string) => {
    const key = `errors.codes.${code}`;
    return t.has(key) ? t(key) : undefined;
  };
  const fallback = t("errors.codes.GOOGLE_AUTH_FAILED");
  const message = resolveOAuthCodeMessage(
    searchParams.get("code"),
    translateCode,
    fallback,
  );

  return (
    <div className="border-b border-danger/20 bg-danger-subtle">
      <div className="mx-auto flex w-full max-w-7xl items-start gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <Alert tone="danger" className="flex-1 border-0 bg-transparent p-0 shadow-none">
          <AlertCircle aria-hidden="true" />
          <div className="min-w-0 space-y-0.5">
            <AlertTitle>{t("errors.oauthTitle")}</AlertTitle>
            <AlertDescription>{message}</AlertDescription>
          </div>
        </Alert>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t("errors.dismiss")}
          onClick={() => setDismissed(true)}
        >
          <X aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
