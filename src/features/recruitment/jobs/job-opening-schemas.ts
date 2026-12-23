import { z } from "zod";
import type { useTranslations } from "next-intl";
import { parseAmountToCents } from "@/lib/utils/format";
import {
  EMPLOYMENT_TYPE_VALUES,
  JOB_CURRENCY_PATTERN,
  JOB_DESCRIPTION_MAX_LENGTH,
  JOB_LOCATION_MAX_LENGTH,
  JOB_REQUIREMENTS_MAX_LENGTH,
  JOB_SALARY_MAX_AMOUNT,
  JOB_SALARY_MAX_CENTS,
  JOB_SALARY_MIN_CENTS,
  JOB_STATUS_VALUES,
  JOB_TITLE_MAX_LENGTH,
  JOB_TITLE_MIN_LENGTH,
  JOB_VACANCIES_MAX,
  JOB_VACANCIES_MIN,
} from "../recruitment-config";
import { isValidJobDateOnly } from "./job-opening-utils";

type RecruitmentTranslator = ReturnType<typeof useTranslations<"recruitment">>;

function isValidSalaryInput(value: string): boolean {
  if (!value) {
    return false;
  }
  const cents = parseAmountToCents(value);
  return (
    cents !== null && cents >= JOB_SALARY_MIN_CENTS && cents <= JOB_SALARY_MAX_CENTS
  );
}

export function createJobOpeningSchema(t: RecruitmentTranslator) {
  return z
    .object({
      title: z
        .string()
        .trim()
        .min(1, t("validation.titleRequired"))
        .min(JOB_TITLE_MIN_LENGTH, t("validation.titleTooShort", { min: JOB_TITLE_MIN_LENGTH }))
        .max(JOB_TITLE_MAX_LENGTH, t("validation.titleTooLong", { max: JOB_TITLE_MAX_LENGTH })),
      departmentId: z.string(),
      designationId: z.string(),
      location: z
        .string()
        .trim()
        .max(JOB_LOCATION_MAX_LENGTH, t("validation.locationTooLong", { max: JOB_LOCATION_MAX_LENGTH })),
      employmentType: z.enum(EMPLOYMENT_TYPE_VALUES, {
        error: t("validation.employmentTypeInvalid"),
      }),
      description: z
        .string()
        .trim()
        .min(1, t("validation.descriptionRequired"))
        .max(
          JOB_DESCRIPTION_MAX_LENGTH,
          t("validation.descriptionTooLong", { max: JOB_DESCRIPTION_MAX_LENGTH }),
        ),
      requirements: z
        .string()
        .trim()
        .max(
          JOB_REQUIREMENTS_MAX_LENGTH,
          t("validation.requirementsTooLong", { max: JOB_REQUIREMENTS_MAX_LENGTH }),
        ),
      salaryMin: z.string(),
      salaryMax: z.string(),
      currency: z
        .string()
        .trim()
        .min(1, t("validation.currencyRequired"))
        .refine((value) => JOB_CURRENCY_PATTERN.test(value), t("validation.currencyInvalid")),
      vacancies: z
        .string()
        .trim()
        .min(1, t("validation.vacanciesRequired"))
        .refine(
          (value) => {
            if (!/^\d+$/.test(value)) {
              return false;
            }
            const parsed = Number(value);
            return parsed >= JOB_VACANCIES_MIN && parsed <= JOB_VACANCIES_MAX;
          },
          t("validation.vacanciesInvalid", {
            min: JOB_VACANCIES_MIN,
            max: JOB_VACANCIES_MAX,
          }),
        ),
      status: z.enum(JOB_STATUS_VALUES, { error: t("validation.statusInvalid") }),
      closingDate: z
        .string()
        .trim()
        .refine(
          (value) => value === "" || isValidJobDateOnly(value),
          t("validation.closingDateInvalid"),
        ),
    })
    .superRefine((values, ctx) => {
      const salaryMin = values.salaryMin.trim();
      const salaryMax = values.salaryMax.trim();
      const invalidMessage = t("validation.salaryInvalid", { max: JOB_SALARY_MAX_AMOUNT });

      if (salaryMin && !isValidSalaryInput(salaryMin)) {
        ctx.addIssue({
          code: "custom",
          path: ["salaryMin"],
          message: invalidMessage,
        });
      }
      if (salaryMax && !isValidSalaryInput(salaryMax)) {
        ctx.addIssue({
          code: "custom",
          path: ["salaryMax"],
          message: invalidMessage,
        });
      }

      if (salaryMin && salaryMax && isValidSalaryInput(salaryMin) && isValidSalaryInput(salaryMax)) {
        const minCents = parseAmountToCents(salaryMin);
        const maxCents = parseAmountToCents(salaryMax);
        if (minCents !== null && maxCents !== null && maxCents < minCents) {
          ctx.addIssue({
            code: "custom",
            path: ["salaryMax"],
            message: t("validation.salaryRangeInvalid"),
          });
        }
      }
    });
}

export type JobOpeningFormValues = z.infer<ReturnType<typeof createJobOpeningSchema>>;
