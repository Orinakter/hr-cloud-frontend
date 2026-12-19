"use client";

import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { z } from "zod";
import { ArrowLeft, Loader2, MailCheck, Send } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { FormField, fieldDescribedBy } from "@/components/shared/form-field";
import { forgotPassword } from "@/lib/api/auth";
import { resolveAuthError } from "./auth-errors";
import { AuthErrorAlert } from "./auth-error-alert";
import { AuthStatusPanel } from "./auth-status-panel";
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

const linkButtonClass =
  "inline-flex h-10 items-center justify-center rounded-md px-4 text-sm font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export function ForgotPasswordForm() {
  const t = useTranslations("auth");
  const [sent, setSent] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createSchema(t), [t]);

  const {
    register,
    handleSubmit,
    reset,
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
    mutationFn: (email: string) => forgotPassword(email),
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

  if (sent) {
    return (
      <div className="space-y-6">
        <AuthStatusPanel
          tone="success"
          icon={<MailCheck className="size-6" />}
          title={t("forgotPassword.successTitle")}
          description={t("forgotPassword.successDescription")}
        >
          <Link href="/login" className={`${linkButtonClass} w-full bg-primary text-primary-foreground hover:bg-primary-hover sm:w-auto`}>
            <ArrowLeft className="mr-1.5 size-4" aria-hidden="true" />
            {t("backToSignIn")}
          </Link>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setSent(false);
              reset({ email: "" });
            }}
          >
            {t("forgotPassword.tryAgain")}
          </Button>
        </AuthStatusPanel>
      </div>
    );
  }

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    mutation.mutate(normalizeEmail(values.email));
  });

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-bold tracking-tight text-foreground">
          {t("forgotPassword.title")}
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {t("forgotPassword.description")}
        </p>
      </div>

      <Card className="shadow-card">
        <CardContent className="p-6 sm:p-8">
          <form noValidate onSubmit={onSubmit} className="space-y-5" aria-busy={isPending || undefined}>
            {formError ? (
              <AuthErrorAlert
                title={t("forgotPassword.errorTitle")}
                description={formError}
              />
            ) : null}

            <FormField
              htmlFor="forgot-email"
              label={t("forgotPassword.emailLabel")}
              required
              error={emailError}
            >
              <Input
                id="forgot-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                placeholder={t("forgotPassword.emailPlaceholder")}
                aria-invalid={emailError ? true : undefined}
                aria-describedby={fieldDescribedBy("forgot-email", emailError)}
                disabled={isPending}
                {...register("email")}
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
                <Send aria-hidden="true" />
              )}
              {isPending ? t("forgotPassword.submitting") : t("forgotPassword.submit")}
            </Button>
          </form>
        </CardContent>
      </Card>

      <p className="text-center text-sm text-muted-foreground">
        {t("forgotPassword.rememberPassword")}{" "}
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
