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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { FormField, fieldDescribedBy } from "@/components/shared/form-field";
import { updateOrganization } from "@/lib/api/organization";
import { queryKeys } from "@/lib/queries/keys";
import { resolveOrganizationError } from "./organization-errors";
import {
  createOrganizationProfileSchema,
  type OrganizationProfileFormValues,
} from "./organization-schemas";
import { organizationToProfileValues, profileValuesToUpdateInput } from "./organization-utils";
import type { Organization } from "@/types/api";

interface OrganizationProfileCardProps {
  organization: Organization;
  canEdit: boolean;
}

export function OrganizationProfileCard({ organization, canEdit }: OrganizationProfileCardProps) {
  const t = useTranslations("organization");
  const queryClient = useQueryClient();
  const [saveError, setSaveError] = useState<string | null>(null);

  const schema = useMemo(() => createOrganizationProfileSchema(t), [t]);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<OrganizationProfileFormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    defaultValues: organizationToProfileValues(organization),
  });

  const mutation = useMutation({
    mutationFn: (values: OrganizationProfileFormValues) =>
      updateOrganization(profileValuesToUpdateInput(values)),
    onSuccess: async () => {
      setSaveError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.organization.detail }),
        queryClient.invalidateQueries({ queryKey: queryKeys.auth.me }),
      ]);
      toast.success(t("profile.saved"));
    },
    onError: (error) => {
      setSaveError(resolveOrganizationError(error, t));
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
        <CardTitle>{t("profile.title")}</CardTitle>
        <CardDescription>{t("profile.description")}</CardDescription>
      </CardHeader>
      <CardContent>
        {!canEdit ? (
          <Alert tone="neutral" className="mb-5">
            <AlertDescription>{t("profile.readOnly")}</AlertDescription>
          </Alert>
        ) : null}

        {saveError ? (
          <Alert tone="danger" className="mb-5">
            <AlertTitle>{t("profile.errorTitle")}</AlertTitle>
            <AlertDescription>{saveError}</AlertDescription>
          </Alert>
        ) : null}

        <form noValidate onSubmit={onSubmit} className="space-y-4" aria-busy={isPending || undefined}>
          <FormField
            htmlFor="organization-profile-name"
            label={t("profile.nameLabel")}
            required
            error={nameError}
          >
            <Input
              id="organization-profile-name"
              autoComplete="organization"
              placeholder={t("profile.namePlaceholder")}
              disabled={!canEdit || isPending}
              aria-invalid={nameError ? true : undefined}
              aria-describedby={fieldDescribedBy("organization-profile-name", nameError)}
              {...register("name")}
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              htmlFor="organization-profile-email"
              label={t("profile.emailLabel")}
              error={emailError}
            >
              <Input
                id="organization-profile-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder={t("profile.emailPlaceholder")}
                disabled={!canEdit || isPending}
                aria-invalid={emailError ? true : undefined}
                aria-describedby={fieldDescribedBy("organization-profile-email", emailError)}
                {...register("email")}
              />
            </FormField>

            <FormField
              htmlFor="organization-profile-phone"
              label={t("profile.phoneLabel")}
              error={phoneError}
            >
              <Input
                id="organization-profile-phone"
                type="tel"
                autoComplete="tel"
                placeholder={t("profile.phonePlaceholder")}
                disabled={!canEdit || isPending}
                aria-invalid={phoneError ? true : undefined}
                aria-describedby={fieldDescribedBy("organization-profile-phone", phoneError)}
                {...register("phone")}
              />
            </FormField>
          </div>

          <FormField
            htmlFor="organization-profile-website"
            label={t("profile.websiteLabel")}
            error={websiteError}
          >
            <Input
              id="organization-profile-website"
              type="url"
              inputMode="url"
              autoComplete="url"
              placeholder={t("profile.websitePlaceholder")}
              disabled={!canEdit || isPending}
              aria-invalid={websiteError ? true : undefined}
              aria-describedby={fieldDescribedBy("organization-profile-website", websiteError)}
              {...register("website")}
            />
          </FormField>

          <FormField
            htmlFor="organization-profile-address"
            label={t("profile.addressLabel")}
            error={addressError}
          >
            <Textarea
              id="organization-profile-address"
              autoComplete="street-address"
              placeholder={t("profile.addressPlaceholder")}
              rows={3}
              disabled={!canEdit || isPending}
              aria-invalid={addressError ? true : undefined}
              aria-describedby={fieldDescribedBy("organization-profile-address", addressError)}
              {...register("address")}
            />
          </FormField>

          {canEdit ? (
            <div className="flex justify-end border-t border-border pt-5">
              <Button type="submit" disabled={isPending} aria-busy={isPending || undefined}>
                {isPending ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <Save aria-hidden="true" />
                )}
                {isPending ? t("profile.saving") : t("profile.submit")}
              </Button>
            </div>
          ) : null}
        </form>
      </CardContent>
    </Card>
  );
}
