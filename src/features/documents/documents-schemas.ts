import { z } from "zod";
import type { useTranslations } from "next-intl";
import {
  DOCUMENT_CATEGORY_VALUES,
  DOCUMENT_NAME_MAX_LENGTH,
  DOCUMENT_VISIBILITY_VALUES,
} from "./documents-config";

type DocumentsTranslator = ReturnType<typeof useTranslations<"documents">>;

export const DOCUMENT_CATEGORY_AUTO = "__auto__" as const;

export const DOCUMENT_CATEGORY_FORM_VALUES = [
  DOCUMENT_CATEGORY_AUTO,
  ...DOCUMENT_CATEGORY_VALUES,
] as const;

export const DOCUMENT_TARGET_TYPE_VALUES = [
  "organization",
  "employee",
  "applicant",
] as const;
export type DocumentTargetType = (typeof DOCUMENT_TARGET_TYPE_VALUES)[number];

export function createDocumentUploadSchema(t: DocumentsTranslator) {
  return z
    .object({
      name: z
        .string()
        .trim()
        .max(
          DOCUMENT_NAME_MAX_LENGTH,
          t("form.validation.nameTooLong", {
            max: DOCUMENT_NAME_MAX_LENGTH,
          }),
        ),
      category: z.enum(DOCUMENT_CATEGORY_FORM_VALUES, {
        error: t("form.validation.categoryInvalid"),
      }),
      visibility: z.enum(DOCUMENT_VISIBILITY_VALUES, {
        error: t("form.validation.visibilityInvalid"),
      }),
      targetType: z.enum(DOCUMENT_TARGET_TYPE_VALUES),
      employeeId: z.string().trim(),
      applicantId: z.string().trim(),
    })
    .superRefine((values, ctx) => {
      if (values.targetType === "employee" && !values.employeeId) {
        ctx.addIssue({
          code: "custom",
          path: ["employeeId"],
          message: t("form.validation.employeeRequired"),
        });
      }
      if (values.targetType === "applicant" && !values.applicantId) {
        ctx.addIssue({
          code: "custom",
          path: ["applicantId"],
          message: t("form.validation.applicantRequired"),
        });
      }
    });
}

export type DocumentUploadFormValues = z.infer<
  ReturnType<typeof createDocumentUploadSchema>
>;

export function createDocumentEditSchema(t: DocumentsTranslator) {
  return z.object({
    name: z
      .string()
      .trim()
      .min(1, t("edit.validation.nameRequired"))
      .max(
        DOCUMENT_NAME_MAX_LENGTH,
        t("edit.validation.nameTooLong", {
          max: DOCUMENT_NAME_MAX_LENGTH,
        }),
      ),
    category: z.enum(DOCUMENT_CATEGORY_VALUES, {
      error: t("edit.validation.categoryInvalid"),
    }),
  });
}

export type DocumentEditFormValues = z.infer<
  ReturnType<typeof createDocumentEditSchema>
>;
