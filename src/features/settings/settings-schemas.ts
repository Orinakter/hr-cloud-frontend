import { z } from "zod";
import type { useTranslations } from "next-intl";
import {
  ASSIGNABLE_ROLE_VALUES,
  SETTINGS_USER_EMAIL_MAX_LENGTH,
  SETTINGS_USER_NAME_MAX_LENGTH,
  SETTINGS_USER_NAME_MIN_LENGTH,
} from "./settings-config";

type SettingsTranslator = ReturnType<typeof useTranslations<"settings">>;

const nameSchema = (t: SettingsTranslator) =>
  z
    .string()
    .trim()
    .min(1, t("validation.nameRequired"))
    .min(SETTINGS_USER_NAME_MIN_LENGTH, t("validation.nameTooShort"))
    .max(SETTINGS_USER_NAME_MAX_LENGTH, t("validation.nameTooLong"));

const emailSchema = (t: SettingsTranslator) =>
  z
    .string()
    .trim()
    .min(1, t("validation.emailRequired"))
    .max(SETTINGS_USER_EMAIL_MAX_LENGTH, t("validation.emailTooLong"))
    .email(t("validation.emailInvalid"));

const roleSchema = (t: SettingsTranslator) =>
  z.enum(ASSIGNABLE_ROLE_VALUES, {
    error: t("validation.roleInvalid"),
  });

export function createInviteUserSchema(t: SettingsTranslator) {
  return z.object({
    name: nameSchema(t),
    email: emailSchema(t),
    role: roleSchema(t),
  });
}

export type InviteUserFormValues = z.infer<ReturnType<typeof createInviteUserSchema>>;

export function createEditUserSchema(t: SettingsTranslator) {
  return z.object({
    name: nameSchema(t),
    role: roleSchema(t),
    isActive: z.boolean(),
  });
}

export type EditUserFormValues = z.infer<ReturnType<typeof createEditUserSchema>>;
