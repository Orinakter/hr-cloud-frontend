import { z } from "zod";
import type { useTranslations } from "next-intl";
import { LOCALES } from "@/i18n/routing";
import { DATE_FORMATS, isValidTimeZone, WEEKDAYS } from "@/features/onboarding/onboarding-config";

type OrganizationTranslator = ReturnType<typeof useTranslations<"organization">>;

function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function createOrganizationProfileSchema(t: OrganizationTranslator) {
  return z.object({
    name: z
      .string()
      .trim()
      .min(1, t("validation.nameRequired"))
      .min(2, t("validation.nameTooShort"))
      .max(120, t("validation.nameTooLong")),
    email: z
      .string()
      .trim()
      .max(255, t("validation.emailTooLong"))
      .refine((value) => value === "" || z.email().safeParse(value).success, t("validation.emailInvalid")),
    phone: z.string().trim().max(40, t("validation.phoneTooLong")),
    website: z
      .string()
      .trim()
      .max(255, t("validation.websiteTooLong"))
      .refine((value) => value === "" || isValidHttpUrl(value), t("validation.websiteInvalid")),
    address: z.string().trim().max(500, t("validation.addressTooLong")),
  });
}

export type OrganizationProfileFormValues = z.infer<
  ReturnType<typeof createOrganizationProfileSchema>
>;

export function createOrganizationSettingsSchema(t: OrganizationTranslator) {
  return z.object({
    currency: z
      .string()
      .trim()
      .refine((value) => /^[A-Z]{3}$/.test(value), t("validation.currencyInvalid")),
    timezone: z
      .string()
      .trim()
      .refine((value) => isValidTimeZone(value), t("validation.timezoneInvalid")),
    locale: z.enum(LOCALES),
    dateFormat: z.enum(DATE_FORMATS),
    weekStartDay: z
      .number()
      .int()
      .refine((value) => WEEKDAYS.includes(value), t("validation.weekStartInvalid")),
    fiscalYearStartMonth: z
      .number()
      .int()
      .min(1, t("validation.fiscalMonthInvalid"))
      .max(12, t("validation.fiscalMonthInvalid")),
    workingDays: z
      .array(z.number().int().refine((value) => WEEKDAYS.includes(value), t("validation.workingDaysInvalid")))
      .min(1, t("validation.workingDaysRequired")),
  });
}

export type OrganizationSettingsFormValues = z.infer<
  ReturnType<typeof createOrganizationSettingsSchema>
>;
