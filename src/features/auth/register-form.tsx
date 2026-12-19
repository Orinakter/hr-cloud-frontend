"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { z } from "zod";
import { Loader2, UserPlus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { LOCALE_LABELS, LOCALES, type Locale } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FormField, fieldDescribedBy } from "@/components/shared/form-field";
import { useAuth } from "@/lib/auth/auth-context";
import { register as apiRegister } from "@/lib/api/auth";
import { resolveAuthError, isDuplicateEmailError } from "./auth-errors";
import { AuthErrorAlert } from "./auth-error-alert";
import { GoogleOAuthButton } from "./google-oauth-button";
import { PasswordInput } from "./password-input";
import { PasswordStrengthMeter } from "./password-strength-meter";
import {
  buildLocalizedRedirectPath,
  buildOnboardingPath,
  normalizeEmail,
} from "./auth-utils";
import type { RegisterInput } from "@/types/api";

interface RegisterFormProps {
  /** Optional plan code passed from pricing (e.g. `GROWTH`) and forwarded to onboarding. */
  plan?: string;
}

function createRegisterSchema(t: ReturnType<typeof useTranslations<"auth">>) {
  return z.object({
    name: z
      .string()
      .trim()
      .min(1, t("validation.nameRequired"))
      .min(2, t("validation.nameTooShort"))
      .max(100, t("validation.nameTooLong")),
    email: z
      .string()
      .trim()
      .min(1, t("validation.emailRequired"))
      .max(255, t("validation.emailTooLong"))
      .email(t("validation.emailInvalid")),
    organizationName: z
      .string()
      .trim()
      .min(1, t("validation.organizationRequired"))
      .min(2, t("validation.organizationTooShort"))
      .max(120, t("validation.organizationTooLong")),
    password: z
      .string()
      .min(1, t("validation.passwordRequired"))
      .max(128, t("validation.passwordTooLong"))
      .min(8, t("validation.passwordTooShort"))
      .regex(/[A-Za-z]/, t("validation.passwordMissingLetter"))
      .regex(/[0-9]/, t("validation.passwordMissingNumber")),
    locale: z.enum(LOCALES),
  });
}

type RegisterFormValues = z.infer<ReturnType<typeof createRegisterSchema>>;

export function RegisterForm({ plan }: RegisterFormProps) {
  const t = useTranslations("auth");
  const locale = useLocale();
  const router = useRouter();
  const { isAuthenticated, reloadSession } = useAuth();
  const redirectedRef = useRef(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [duplicateEmail, setDuplicateEmail] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);

  const schema = useMemo(() => createRegisterSchema(t), [t]);
  const onboardingPath = useMemo(() => buildOnboardingPath(plan), [plan]);
  const oauthRedirectPath = useMemo(
    () => buildLocalizedRedirectPath(locale, onboardingPath),
    [locale, onboardingPath],
  );

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      email: "",
      organizationName: "",
      password: "",
      locale: (LOCALES as readonly string[]).includes(locale)
        ? (locale as Locale)
        : "en",
    },
    mode: "onSubmit",
  });

  const passwordValue = useWatch({ control, name: "password" });
  const organizationValue = useWatch({ control, name: "organizationName" });

  useEffect(() => {
    if (isAuthenticated && !redirectedRef.current) {
      redirectedRef.current = true;
      router.replace("/dashboard");
    }
  }, [isAuthenticated, router]);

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

  const mutation = useMutation({
    mutationFn: (input: RegisterInput) => apiRegister(input),
    onSuccess: async () => {
      setFormError(null);
      setDuplicateEmail(false);
      await reloadSession();
      redirectedRef.current = true;
      router.replace(onboardingPath);
    },
    onError: (error) => {
      setDuplicateEmail(isDuplicateEmailError(error));
      setFormError(toMessage(error));
    },
  });

  const isPending = mutation.isPending || isSubmitting;

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    setDuplicateEmail(false);
    setGoogleError(null);
    mutation.mutate({
      name: values.name.trim(),
      email: normalizeEmail(values.email),
      password: values.password,
      organizationName: values.organizationName.trim(),
      locale: values.locale,
    });
  });

  const nameError = errors.name?.message;
  const emailError = errors.email?.message;
  const organizationError = errors.organizationName?.message;
  const passwordError = errors.password?.message;
  const localeError = errors.locale?.message;
  const trimmedOrganization = organizationValue.trim();

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-bold tracking-tight text-foreground">
          {t("register.title")}
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {t("register.description")}
        </p>
      </div>

      <Card className="shadow-card">
        <CardContent className="p-6 sm:p-8">
          <form noValidate onSubmit={onSubmit} className="space-y-4" aria-busy={isPending || undefined}>
            {formError ? (
              <AuthErrorAlert
                title={t("register.errorTitle")}
                description={formError}
                action={
                  duplicateEmail ? (
                    <Link
                      href="/login"
                      className="text-sm font-semibold text-danger-strong underline underline-offset-4 outline-none hover:no-underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-danger-subtle"
                    >
                      {t("register.goToSignIn")}
                    </Link>
                  ) : undefined
                }
              />
            ) : null}

            <FormField
              htmlFor="register-name"
              label={t("register.nameLabel")}
              required
              error={nameError}
            >
              <Input
                id="register-name"
                autoComplete="name"
                placeholder={t("register.namePlaceholder")}
                aria-invalid={nameError ? true : undefined}
                aria-describedby={fieldDescribedBy("register-name", nameError)}
                disabled={isPending}
                {...register("name")}
              />
            </FormField>

            <FormField
              htmlFor="register-email"
              label={t("register.emailLabel")}
              required
              error={emailError}
            >
              <Input
                id="register-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                placeholder={t("register.emailPlaceholder")}
                aria-invalid={emailError ? true : undefined}
                aria-describedby={fieldDescribedBy("register-email", emailError)}
                disabled={isPending}
                {...register("email")}
              />
            </FormField>

            <FormField
              htmlFor="register-organization"
              label={t("register.organizationLabel")}
              required
              error={organizationError}
              hint={organizationError ? undefined : t("register.organizationHint")}
            >
              <Input
                id="register-organization"
                autoComplete="organization"
                placeholder={t("register.organizationPlaceholder")}
                aria-invalid={organizationError ? true : undefined}
                aria-describedby={fieldDescribedBy(
                  "register-organization",
                  organizationError,
                  t("register.organizationHint"),
                )}
                disabled={isPending}
                {...register("organizationName")}
              />
            </FormField>

            <div className="space-y-1.5">
              <FormField
                htmlFor="register-password"
                label={t("register.passwordLabel")}
                required
                error={passwordError}
                hint={passwordError ? undefined : t("register.passwordHint")}
              >
                <PasswordInput
                  id="register-password"
                  autoComplete="new-password"
                  placeholder={t("register.passwordPlaceholder")}
                  showLabel={t("register.showPassword")}
                  hideLabel={t("register.hidePassword")}
                  aria-invalid={passwordError ? true : undefined}
                  aria-describedby={fieldDescribedBy(
                    "register-password",
                    passwordError,
                    t("register.passwordHint"),
                  )}
                  disabled={isPending}
                  {...register("password")}
                />
              </FormField>
              <PasswordStrengthMeter password={passwordValue} />
            </div>

            <FormField
              htmlFor="register-locale"
              label={t("register.languageLabel")}
              error={localeError}
              hint={localeError ? undefined : t("register.languageHint")}
            >
              <Controller
                control={control}
                name="locale"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(value) => {
                      if ((LOCALES as readonly string[]).includes(value)) {
                        field.onChange(value as Locale);
                      }
                    }}
                    disabled={isPending}
                  >
                    <SelectTrigger
                      id="register-locale"
                      aria-label={t("register.languageLabel")}
                      aria-invalid={localeError ? true : undefined}
                      aria-describedby={fieldDescribedBy(
                        "register-locale",
                        localeError,
                        t("register.languageHint"),
                      )}
                      onBlur={field.onBlur}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {LOCALES.map((option) => (
                        <SelectItem key={option} value={option} lang={option}>
                          {LOCALE_LABELS[option]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </FormField>

            <Button
              type="submit"
              size="lg"
              className="mt-2 w-full"
              disabled={isPending}
              aria-busy={isPending || undefined}
            >
              {isPending ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <UserPlus aria-hidden="true" />
              )}
              {isPending ? t("register.submitting") : t("register.submit")}
            </Button>
          </form>

          <div className="relative my-6" role="separator" aria-label={t("register.orDivider")}>
            <div className="absolute inset-0 flex items-center" aria-hidden="true">
              <span className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center">
              <span className="bg-card px-3 text-xs font-medium uppercase tracking-wide text-subtle-foreground">
                {t("register.orDivider")}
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
            organizationName={
              trimmedOrganization.length >= 2 && trimmedOrganization.length <= 120
                ? trimmedOrganization
                : undefined
            }
            disabled={isPending}
            onError={(error) => setGoogleError(toMessage(error))}
          />
        </CardContent>
      </Card>

      <p className="text-center text-sm text-muted-foreground">
        {t("register.haveAccount")}{" "}
        <Link
          href="/login"
          className="rounded-sm font-semibold text-primary underline-offset-4 transition-colors outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          {t("register.signIn")}
        </Link>
      </p>
    </div>
  );
}
