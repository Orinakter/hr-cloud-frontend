"use client";

import { useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { z } from "zod";
import { ArrowLeft, CheckCircle2, KeyRound, Loader2, Link2Off, ShieldAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FormField, fieldDescribedBy } from "@/components/shared/form-field";
import { resetPassword } from "@/lib/api/auth";
import { isApiError } from "@/lib/api/errors";
import { resolveAuthError } from "./auth-errors";
import { AuthErrorAlert } from "./auth-error-alert";
import { AuthStatusPanel } from "./auth-status-panel";
import { PasswordInput } from "./password-input";
import { PasswordStrengthMeter } from "./password-strength-meter";

function createSchema(t: ReturnType<typeof useTranslations<"auth">>) {
  return z
    .object({
      password: z
        .string()
        .min(1, t("validation.passwordRequired"))
        .max(128, t("validation.passwordTooLong"))
        .min(8, t("validation.passwordTooShort"))
        .regex(/[A-Za-z]/, t("validation.passwordMissingLetter"))
        .regex(/[0-9]/, t("validation.passwordMissingNumber")),
      confirmPassword: z.string().min(1, t("validation.confirmPasswordRequired")),
    })
    .refine((values) => values.password === values.confirmPassword, {
      path: ["confirmPassword"],
      message: t("validation.passwordMismatch"),
    });
}

type FormValues = z.infer<ReturnType<typeof createSchema>>;

const linkButtonClass =
  "inline-flex h-10 items-center justify-center gap-1.5 rounded-md px-4 text-sm font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const isValidToken = (value: string): boolean => {
  const length = value.trim().length;
  return length >= 10 && length <= 500;
};

export function ResetPasswordClient({ token }: { token?: string }) {
  const t = useTranslations("auth");
  const normalizedToken = typeof token === "string" ? token.trim() : "";
  const hasToken = normalizedToken.length > 0;
  const tokenUsable = isValidToken(normalizedToken);
  const [done, setDone] = useState(false);
  const [tokenInvalid, setTokenInvalid] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createSchema(t), [t]);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { password: "", confirmPassword: "" },
    mode: "onSubmit",
  });

  const passwordValue = useWatch({ control, name: "password" });

  const translateCode = (code: string) => {
    const key = `errors.codes.${code}`;
    return t.has(key) ? t(key) : undefined;
  };

  const mutation = useMutation({
    mutationFn: (password: string) => resetPassword(normalizedToken, password),
    onSuccess: () => {
      setFormError(null);
      setDone(true);
    },
    onError: (error) => {
      if (isApiError(error) && error.code === "PASSWORD_RESET_TOKEN_INVALID") {
        setTokenInvalid(true);
        return;
      }
      setFormError(
        resolveAuthError(error, {
          translateCode,
          networkMessage: t("errors.network"),
          fallbackMessage: t("errors.generic"),
        }),
      );
    },
  });

  if (done) {
    return (
      <AuthStatusPanel
        tone="success"
        icon={<CheckCircle2 className="size-6" />}
        title={t("resetPassword.successTitle")}
        description={t("resetPassword.successDescription")}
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

  if (!tokenUsable || tokenInvalid) {
    const showInvalid = hasToken || tokenInvalid;
    return (
      <AuthStatusPanel
        tone="danger"
        icon={
          showInvalid ? (
            <Link2Off className="size-6" />
          ) : (
            <ShieldAlert className="size-6" />
          )
        }
        title={showInvalid ? t("resetPassword.invalidTitle") : t("resetPassword.missingTitle")}
        description={
          showInvalid
            ? t("resetPassword.invalidDescription")
            : t("resetPassword.missingDescription")
        }
      >
        <Link
          href="/forgot-password"
          className={`${linkButtonClass} w-full bg-primary text-primary-foreground hover:bg-primary-hover sm:w-auto`}
        >
          {t("resetPassword.requestNew")}
        </Link>
        <Link
          href="/login"
          className={`${linkButtonClass} w-full text-primary hover:bg-secondary sm:w-auto`}
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          {t("backToSignIn")}
        </Link>
      </AuthStatusPanel>
    );
  }

  const isPending = mutation.isPending || isSubmitting;
  const passwordError = errors.password?.message;
  const confirmError = errors.confirmPassword?.message;

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    mutation.mutate(values.password);
  });

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-bold tracking-tight text-foreground">
          {t("resetPassword.title")}
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {t("resetPassword.description")}
        </p>
      </div>

      <Card className="shadow-card">
        <CardContent className="p-6 sm:p-8">
          <form noValidate onSubmit={onSubmit} className="space-y-5" aria-busy={isPending || undefined}>
            {formError ? (
              <AuthErrorAlert title={t("resetPassword.errorTitle")} description={formError} />
            ) : null}

            <div className="space-y-1.5">
              <FormField
                htmlFor="reset-password"
                label={t("resetPassword.passwordLabel")}
                required
                error={passwordError}
              >
                <PasswordInput
                  id="reset-password"
                  autoComplete="new-password"
                  placeholder={t("resetPassword.passwordPlaceholder")}
                  showLabel={t("resetPassword.showPassword")}
                  hideLabel={t("resetPassword.hidePassword")}
                  aria-invalid={passwordError ? true : undefined}
                  aria-describedby={fieldDescribedBy("reset-password", passwordError)}
                  disabled={isPending}
                  {...register("password")}
                />
              </FormField>
              <PasswordStrengthMeter password={passwordValue} />
            </div>

            <FormField
              htmlFor="reset-confirm-password"
              label={t("resetPassword.confirmLabel")}
              required
              error={confirmError}
            >
              <PasswordInput
                id="reset-confirm-password"
                autoComplete="new-password"
                placeholder={t("resetPassword.confirmPlaceholder")}
                showLabel={t("resetPassword.showPassword")}
                hideLabel={t("resetPassword.hidePassword")}
                aria-invalid={confirmError ? true : undefined}
                aria-describedby={fieldDescribedBy("reset-confirm-password", confirmError)}
                disabled={isPending}
                {...register("confirmPassword")}
              />
            </FormField>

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
                <KeyRound aria-hidden="true" />
              )}
              {isPending ? t("resetPassword.submitting") : t("resetPassword.submit")}
            </Button>
          </form>
        </CardContent>
      </Card>

      <p className="text-center text-sm">
        <Link
          href="/login"
          className="rounded-sm font-semibold text-primary underline-offset-4 transition-colors outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          {t("backToSignIn")}
        </Link>
      </p>
    </div>
  );
}
