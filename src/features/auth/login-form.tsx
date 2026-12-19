"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { z } from "zod";
import { Loader2, LogIn } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { FormField, fieldDescribedBy } from "@/components/shared/form-field";
import { useAuth } from "@/lib/auth/auth-context";
import { login } from "@/lib/api/auth";
import type { LoginInput } from "@/types/api";
import { resolveAuthError, resolveOAuthCodeMessage } from "./auth-errors";
import { AuthErrorAlert } from "./auth-error-alert";
import { GoogleOAuthButton } from "./google-oauth-button";
import { PasswordInput } from "./password-input";
import {
  normalizeEmail,
  resolveOAuthRedirectTarget,
  resolvePostLoginPath,
} from "./auth-utils";

interface LoginFormProps {
  next?: string;
  oauth?: string;
  oauthCode?: string;
}

function createLoginSchema(t: ReturnType<typeof useTranslations<"auth">>) {
  return z.object({
    email: z
      .string()
      .trim()
      .min(1, t("validation.emailRequired"))
      .max(255, t("validation.emailTooLong"))
      .email(t("validation.emailInvalid")),
    password: z
      .string()
      .min(1, t("validation.passwordRequired"))
      .max(128, t("validation.passwordTooLong")),
  });
}

type LoginFormValues = z.infer<ReturnType<typeof createLoginSchema>>;

export function LoginForm({ next, oauth, oauthCode }: LoginFormProps) {
  const t = useTranslations("auth");
  const locale = useLocale();
  const router = useRouter();
  const { isAuthenticated, reloadSession } = useAuth();
  const redirectedRef = useRef(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [googleError, setGoogleError] = useState<string | null>(null);

  const schema = useMemo(() => createLoginSchema(t), [t]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
    mode: "onSubmit",
  });

  const targetPath = useMemo(() => resolvePostLoginPath(next), [next]);
  const oauthRedirectPath = useMemo(
    () => resolveOAuthRedirectTarget(locale, next),
    [locale, next],
  );

  const translateCode = (code: string) => {
    const key = `errors.codes.${code}`;
    return t.has(key) ? t(key) : undefined;
  };

  const toMessage = (error: unknown) =>
    resolveAuthError(error, {
      translateCode,
      networkMessage: t("errors.network"),
      fallbackMessage: t("errors.generic"),
    });

  const oauthError =
    oauth === "error"
      ? resolveOAuthCodeMessage(
          oauthCode,
          translateCode,
          t("errors.codes.GOOGLE_AUTH_FAILED"),
        )
      : null;
  const [oauthDismissed, setOauthDismissed] = useState(false);
  const visibleOAuthError = oauthDismissed ? null : oauthError;

  useEffect(() => {
    if (isAuthenticated && !redirectedRef.current) {
      redirectedRef.current = true;
      router.replace(targetPath);
    }
  }, [isAuthenticated, router, targetPath]);

  const mutation = useMutation({
    mutationFn: (input: LoginInput) => login(input),
    onSuccess: async () => {
      setFormError(null);
      await reloadSession();
      redirectedRef.current = true;
      router.replace(targetPath);
    },
    onError: (error) => {
      setFormError(toMessage(error));
    },
  });

  const isPending = mutation.isPending || isSubmitting;

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    setGoogleError(null);
    setOauthDismissed(true);
    mutation.mutate({
      email: normalizeEmail(values.email),
      password: values.password,
    });
  });

  const emailError = errors.email?.message;
  const passwordError = errors.password?.message;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-bold tracking-tight text-foreground">
          {t("login.title")}
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {t("login.description")}
        </p>
      </div>

      {visibleOAuthError ? (
        <AuthErrorAlert title={t("errors.oauthTitle")} description={visibleOAuthError} />
      ) : null}

      <Card className="shadow-card">
        <CardContent className="p-6 sm:p-8">
          <form noValidate onSubmit={onSubmit} className="space-y-5" aria-busy={isPending || undefined}>
            {formError ? (
              <AuthErrorAlert title={t("errors.title")} description={formError} />
            ) : null}

            <FormField
              htmlFor="login-email"
              label={t("login.emailLabel")}
              required
              error={emailError}
            >
              <Input
                id="login-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                placeholder={t("login.emailPlaceholder")}
                aria-invalid={emailError ? true : undefined}
                aria-describedby={fieldDescribedBy("login-email", emailError)}
                disabled={isPending}
                {...register("email")}
              />
            </FormField>

            <div className="space-y-1.5">
              <FormField
                htmlFor="login-password"
                label={t("login.passwordLabel")}
                required
                error={passwordError}
              >
                <PasswordInput
                  id="login-password"
                  autoComplete="current-password"
                  placeholder={t("login.passwordPlaceholder")}
                  showLabel={t("login.showPassword")}
                  hideLabel={t("login.hidePassword")}
                  aria-invalid={passwordError ? true : undefined}
                  aria-describedby={fieldDescribedBy("login-password", passwordError)}
                  disabled={isPending}
                  {...register("password")}
                />
              </FormField>
              <div className="flex justify-end">
                <Link
                  href="/forgot-password"
                  className="rounded-sm text-xs font-semibold text-primary underline-offset-4 transition-colors outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
                >
                  {t("login.forgotPassword")}
                </Link>
              </div>
            </div>

            <Button
              type="submit"
              size="lg"
              className="w-full"
              disabled={isPending}
              aria-busy={isPending || undefined}
            >
              {isPending ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <LogIn aria-hidden="true" />
              )}
              {isPending ? t("login.submitting") : t("login.submit")}
            </Button>
          </form>

          <div className="relative my-6" role="separator" aria-label={t("login.orDivider")}>
            <div className="absolute inset-0 flex items-center" aria-hidden="true">
              <span className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center">
              <span className="bg-card px-3 text-xs font-medium uppercase tracking-wide text-subtle-foreground">
                {t("login.orDivider")}
              </span>
            </div>
          </div>

          {googleError ? (
            <div className="mb-4">
              <AuthErrorAlert title={t("google.errorTitle")} description={googleError} />
            </div>
          ) : null}

          <GoogleOAuthButton
            redirectPath={oauthRedirectPath}
            disabled={isPending}
            onError={(error) => setGoogleError(toMessage(error))}
          />
        </CardContent>
      </Card>

      <p className="text-center text-sm text-muted-foreground">
        {t("login.noAccount")}{" "}
        <Link
          href="/register"
          className="rounded-sm font-semibold text-primary underline-offset-4 transition-colors outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          {t("login.createAccount")}
        </Link>
      </p>
    </div>
  );
}
