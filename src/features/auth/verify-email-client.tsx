"use client";

import { useEffect, useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Link2Off,
  Loader2,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { verifyEmail } from "@/lib/api/auth";
import { isApiError } from "@/lib/api/errors";
import { resolveAuthError } from "./auth-errors";
import { AuthStatusPanel } from "./auth-status-panel";
import { ResendVerificationForm } from "./resend-verification-form";

const linkButtonClass =
  "inline-flex h-10 items-center justify-center gap-1.5 rounded-md px-4 text-sm font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const linkClass =
  "rounded-sm text-sm font-semibold text-primary underline-offset-4 transition-colors outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

function isUsableToken(token: string): boolean {
  const length = token.length;
  return length >= 10 && length <= 500;
}

/** Auto-verifies a token from the email link and exposes the resend flow. */
export function VerifyEmailClient({ token }: { token?: string }) {
  const t = useTranslations("auth");
  const normalizedToken = typeof token === "string" ? token.trim() : "";
  const hasUsableToken = isUsableToken(normalizedToken);
  const attemptedRef = useRef(false);

  const translateCode = (code: string) => {
    const key = `errors.codes.${code}`;
    return t.has(key) ? t(key) : undefined;
  };

  const mutation = useMutation({
    mutationFn: (rawToken: string) => verifyEmail(rawToken),
  });

  const { mutate } = mutation;

  useEffect(() => {
    if (!hasUsableToken || attemptedRef.current) {
      return;
    }
    attemptedRef.current = true;
    mutate(normalizedToken);
  }, [hasUsableToken, normalizedToken, mutate]);

  const backToLogin = (
    <p className="text-center">
      <Link href="/login" className={linkClass}>
        {t("backToSignIn")}
      </Link>
    </p>
  );

  if (!hasUsableToken) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground">
            {t("verifyEmail.title")}
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {t("verifyEmail.description")}
          </p>
        </div>

        <Alert tone="warning">
          <AlertTriangle aria-hidden="true" />
          <div className="min-w-0 space-y-0.5">
            <AlertTitle>{t("verifyEmail.missingTitle")}</AlertTitle>
            <AlertDescription>{t("verifyEmail.missingDescription")}</AlertDescription>
          </div>
        </Alert>

        <ResendVerificationForm />
        {backToLogin}
      </div>
    );
  }

  if (mutation.isSuccess) {
    return (
      <AuthStatusPanel
        tone="success"
        icon={<CheckCircle2 className="size-6" />}
        title={t("verifyEmail.successTitle")}
        description={t("verifyEmail.successDescription")}
      >
        <Link
          href="/login"
          className={`${linkButtonClass} w-full bg-primary text-primary-foreground hover:bg-primary-hover sm:w-auto`}
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          {t("backToSignIn")}
        </Link>
      </AuthStatusPanel>
    );
  }

  if (mutation.isError) {
    const error = mutation.error;
    const tokenInvalid =
      isApiError(error) && error.code === "EMAIL_VERIFICATION_TOKEN_INVALID";

    if (tokenInvalid) {
      return (
        <div className="space-y-6">
          <AuthStatusPanel
            tone="danger"
            icon={<Link2Off className="size-6" />}
            title={t("verifyEmail.invalidTitle")}
            description={t("verifyEmail.invalidDescription")}
          />
          <ResendVerificationForm />
          {backToLogin}
        </div>
      );
    }

    const message = resolveAuthError(error, {
      translateCode,
      networkMessage: t("errors.network"),
      fallbackMessage: t("errors.generic"),
    });

    return (
      <div className="space-y-6">
        <AuthStatusPanel
          tone="danger"
          icon={<ShieldAlert className="size-6" />}
          title={t("verifyEmail.errorTitle")}
          description={message}
        >
          <Button
            type="button"
            variant="outline"
            className="w-full sm:w-auto"
            onClick={() => mutate(normalizedToken)}
          >
            <RotateCcw aria-hidden="true" />
            {t("verifyEmail.retry")}
          </Button>
        </AuthStatusPanel>
        {backToLogin}
      </div>
    );
  }

  return (
    <AuthStatusPanel
      tone="info"
      icon={<Loader2 className="size-6 animate-spin" />}
      title={t("verifyEmail.verifyingTitle")}
      description={t("verifyEmail.verifyingDescription")}
    />
  );
}
