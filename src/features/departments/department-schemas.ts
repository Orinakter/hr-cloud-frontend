import { z } from "zod";
import type { useTranslations } from "next-intl";

type DepartmentsTranslator = ReturnType<typeof useTranslations<"departments">>;

export function createDepartmentSchema(t: DepartmentsTranslator) {
  return z.object({
    name: z
      .string()
      .trim()
      .min(1, t("validation.nameRequired"))
      .min(2, t("validation.nameTooShort"))
      .max(100, t("validation.nameTooLong")),
    description: z.string().trim().max(1000, t("validation.descriptionTooLong")),
    managerId: z.string().trim().max(100, t("validation.managerInvalid")),
  });
}

export type DepartmentFormValues = z.infer<ReturnType<typeof createDepartmentSchema>>;
