"use client";

import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { z } from "zod";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { FormField, fieldDescribedBy } from "@/components/shared/form-field";
import { resendVerification } from "@/lib/api/auth";
import { resolveAuthError } from "./auth-errors";
import { AuthErrorAlert } from "./auth-error-alert";
import { normalizeEmail } from "./auth-utils";

function createSchema(t: ReturnType<typeof useTranslations<"auth">>) {
  return z.object({
    email: z
      .string()
      .trim()
      .min(1, t("validation.emailRequired"))
      .max(255, t("validation.emailTooLong"))
      .email(t("validation.emailInvalid")),
  });
}

type FormValues = z.infer<ReturnType<typeof createSchema>>;

/** Backend-contracted resend form: always resolves to a generic success notice. */
export function ResendVerificationForm() {
  const t = useTranslations("auth");
  const [sent, setSent] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createSchema(t), [t]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: "" },
    mode: "onSubmit",
  });

  const translateCode = (code: string) => {
    const key = `errors.codes.${code}`;
    return t.has(key) ? t(key) : undefined;
  };

  const mutation = useMutation({
    mutationFn: (email: string) => resendVerification(email),
    onSuccess: () => {
      setFormError(null);
      setSent(true);
    },
    onError: (error) => {
      setFormError(
        resolveAuthError(error, {
          translateCode,
          networkMessage: t("errors.network"),
          fallbackMessage: t("errors.generic"),
        }),
      );
    },
  });

  const isPending = mutation.isPending || isSubmitting;
  const emailError = errors.email?.message;

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    mutation.mutate(normalizeEmail(values.email));
  });

  return (
    <Card className="shadow-card">
      <CardContent className="p-6 sm:p-8">
        <h2 className="font-display text-lg font-semibold tracking-tight text-foreground">
          {t("verifyEmail.resendTitle")}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
          {t("verifyEmail.resendDescription")}
        </p>

        {sent ? (
          <Alert tone="success" className="mt-5">
            <CheckCircle2 aria-hidden="true" />
            <div className="min-w-0 space-y-0.5">
              <AlertTitle>{t("verifyEmail.resendSuccessTitle")}</AlertTitle>
              <AlertDescription>{t("verifyEmail.resendSuccessDescription")}</AlertDescription>
            </div>
          </Alert>
        ) : (
          <form
            noValidate
            onSubmit={onSubmit}
            className="mt-5 space-y-4"
            aria-busy={isPending || undefined}
          >
            {formError ? (
              <AuthErrorAlert
                title={t("verifyEmail.resendErrorTitle")}
                description={formError}
              />
            ) : null}

            <FormField
              htmlFor="resend-email"
              label={t("verifyEmail.resendEmailLabel")}
              required
              error={emailError}
            >
              <Input
                id="resend-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                placeholder={t("verifyEmail.resendEmailPlaceholder")}
                aria-invalid={emailError ? true : undefined}
                aria-describedby={fieldDescribedBy("resend-email", emailError)}
                disabled={isPending}
                {...register("email")}
              />
            </FormField>

            <Button
              type="submit"
              variant="outline"
              className="w-full"
              disabled={isPending}
              aria-busy={isPending || undefined}
            >
              {isPending ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Send aria-hidden="true" />
              )}
              {isPending
                ? t("verifyEmail.resendSubmitting")
                : t("verifyEmail.resendSubmit")}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
