import { z } from "zod";
import type { useTranslations } from "next-intl";

type DesignationsTranslator = ReturnType<typeof useTranslations<"designations">>;

export function createDesignationSchema(t: DesignationsTranslator) {
  return z.object({
    title: z
      .string()
      .trim()
      .min(1, t("validation.titleRequired"))
      .min(2, t("validation.titleTooShort"))
      .max(100, t("validation.titleTooLong")),
    level: z.string().trim().max(60, t("validation.levelTooLong")),
    description: z.string().trim().max(1000, t("validation.descriptionTooLong")),
  });
}

export type DesignationFormValues = z.infer<ReturnType<typeof createDesignationSchema>>;
