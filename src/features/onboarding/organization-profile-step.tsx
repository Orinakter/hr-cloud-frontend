"use client";

import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Save } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { FormField, fieldDescribedBy } from "@/components/shared/form-field";
import { updateOrganization } from "@/lib/api/organization";
import { queryKeys } from "@/lib/queries/keys";
import { resolveOnboardingError } from "./onboarding-errors";
import { createProfileSchema, type ProfileFormValues } from "./onboarding-schemas";
import type { Organization } from "@/types/api";

interface OrganizationProfileStepProps {
  organization: Organization;
  canEdit: boolean;
  onSaved: () => void;
  onSkip: () => void;
}

function nullIfEmpty(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function OrganizationProfileStep({
  organization,
  canEdit,
  onSaved,
  onSkip,
}: OrganizationProfileStepProps) {
  const t = useTranslations("onboarding");
  const queryClient = useQueryClient();
  const [saveError, setSaveError] = useState<string | null>(null);

  const schema = useMemo(() => createProfileSchema(t), [t]);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    defaultValues: {
      name: organization.name,
      email: organization.email ?? "",
      phone: organization.phone ?? "",
      website: organization.website ?? "",
      address: organization.address ?? "",
    },
  });

  const mutation = useMutation({
    mutationFn: (values: ProfileFormValues) =>
      updateOrganization({
        name: values.name.trim(),
        email: nullIfEmpty(values.email),
        phone: nullIfEmpty(values.phone),
        website: nullIfEmpty(values.website),
        address: nullIfEmpty(values.address),
      }),
    onSuccess: async () => {
      setSaveError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.organization.detail }),
        queryClient.invalidateQueries({ queryKey: queryKeys.auth.me }),
      ]);
      toast.success(t("profile.saved"));
      onSaved();
    },
    onError: (error) => {
      setSaveError(resolveOnboardingError(error, t));
    },
  });

  const isPending = mutation.isPending || isSubmitting;

  const onSubmit = handleSubmit((values) => {
    setSaveError(null);
    mutation.mutate(values);
  });

  const nameError = errors.name?.message;
  const emailError = errors.email?.message;
  const phoneError = errors.phone?.message;
  const websiteError = errors.website?.message;
  const addressError = errors.address?.message;

  return (
    <Card>
      <CardHeader>
        <h2 className="font-display text-lg font-bold tracking-tight text-foreground">
          {t("profile.title")}
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground">{t("profile.description")}</p>
      </CardHeader>
      <CardContent>
        {!canEdit ? (
          <Alert tone="neutral" className="mb-5">
            <AlertDescription>{t("readOnly.profile")}</AlertDescription>
          </Alert>
        ) : null}

        {saveError ? (
          <Alert tone="danger" className="mb-5">
            <AlertTitle>{t("profile.errorTitle")}</AlertTitle>
            <AlertDescription>{saveError}</AlertDescription>
          </Alert>
        ) : null}

        <form noValidate onSubmit={onSubmit} className="space-y-4" aria-busy={isPending || undefined}>
          <FormField htmlFor="onboarding-organization-name" label={t("profile.nameLabel")} required error={nameError}>
            <Input
              id="onboarding-organization-name"
              autoComplete="organization"
              placeholder={t("profile.namePlaceholder")}
              disabled={!canEdit || isPending}
              aria-invalid={nameError ? true : undefined}
              aria-describedby={fieldDescribedBy("onboarding-organization-name", nameError)}
              {...register("name")}
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField htmlFor="onboarding-organization-email" label={t("profile.emailLabel")} error={emailError}>
              <Input
                id="onboarding-organization-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder={t("profile.emailPlaceholder")}
                disabled={!canEdit || isPending}
                aria-invalid={emailError ? true : undefined}
                aria-describedby={fieldDescribedBy("onboarding-organization-email", emailError)}
                {...register("email")}
              />
            </FormField>

            <FormField htmlFor="onboarding-organization-phone" label={t("profile.phoneLabel")} error={phoneError}>
              <Input
                id="onboarding-organization-phone"
                type="tel"
                autoComplete="tel"
                placeholder={t("profile.phonePlaceholder")}
                disabled={!canEdit || isPending}
                aria-invalid={phoneError ? true : undefined}
                aria-describedby={fieldDescribedBy("onboarding-organization-phone", phoneError)}
                {...register("phone")}
              />
            </FormField>
          </div>

          <FormField htmlFor="onboarding-organization-website" label={t("profile.websiteLabel")} error={websiteError}>
            <Input
              id="onboarding-organization-website"
              type="url"
              inputMode="url"
              autoComplete="url"
              placeholder={t("profile.websitePlaceholder")}
              disabled={!canEdit || isPending}
              aria-invalid={websiteError ? true : undefined}
              aria-describedby={fieldDescribedBy("onboarding-organization-website", websiteError)}
              {...register("website")}
            />
          </FormField>

          <FormField htmlFor="onboarding-organization-address" label={t("profile.addressLabel")} error={addressError}>
            <Textarea
              id="onboarding-organization-address"
              autoComplete="street-address"
              placeholder={t("profile.addressPlaceholder")}
              rows={3}
              disabled={!canEdit || isPending}
              aria-invalid={addressError ? true : undefined}
              aria-describedby={fieldDescribedBy("onboarding-organization-address", addressError)}
              {...register("address")}
            />
          </FormField>

          <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
            {canEdit ? (
              <Button type="button" variant="ghost" onClick={onSkip} disabled={isPending}>
                {t("actions.skip")}
              </Button>
            ) : (
              <span />
            )}
            {canEdit ? (
              <Button type="submit" disabled={isPending} aria-busy={isPending || undefined}>
                {isPending ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <Save aria-hidden="true" />
                )}
                {isPending ? t("actions.saving") : t("actions.saveAndContinue")}
              </Button>
            ) : (
              <Button type="button" onClick={onSkip}>
                {t("actions.continue")}
              </Button>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
