import { z } from "zod";
import type { useTranslations } from "next-intl";
import { parseDateTimeInput } from "./applicant-utils";
import {
  APPLICANT_EMAIL_MAX_LENGTH,
  APPLICANT_NAME_MAX_LENGTH,
  APPLICANT_NOTES_MAX_LENGTH,
  APPLICANT_PHONE_MAX_LENGTH,
  APPLICANT_RATING_MAX,
  APPLICANT_RATING_MIN,
  APPLICANT_SOURCE_MAX_LENGTH,
} from "../recruitment-config";

type RecruitmentTranslator = ReturnType<typeof useTranslations<"recruitment">>;

function isValidRating(value: string): boolean {
  if (!/^\d+$/.test(value)) {
    return false;
  }
  const rating = Number(value);
  return rating >= APPLICANT_RATING_MIN && rating <= APPLICANT_RATING_MAX;
}

export function createApplicantFormSchema(t: RecruitmentTranslator) {
  return z.object({
    jobOpeningId: z.string().trim().min(1, t("applicantValidation.jobRequired")),
    firstName: z
      .string()
      .trim()
      .min(1, t("applicantValidation.firstNameRequired"))
      .max(
        APPLICANT_NAME_MAX_LENGTH,
        t("applicantValidation.firstNameTooLong", { max: APPLICANT_NAME_MAX_LENGTH }),
      ),
    lastName: z
      .string()
      .trim()
      .min(1, t("applicantValidation.lastNameRequired"))
      .max(
        APPLICANT_NAME_MAX_LENGTH,
        t("applicantValidation.lastNameTooLong", { max: APPLICANT_NAME_MAX_LENGTH }),
      ),
    email: z
      .string()
      .trim()
      .min(1, t("applicantValidation.emailRequired"))
      .max(
        APPLICANT_EMAIL_MAX_LENGTH,
        t("applicantValidation.emailTooLong", { max: APPLICANT_EMAIL_MAX_LENGTH }),
      )
      .refine((value) => z.email().safeParse(value).success, {
        message: t("applicantValidation.emailInvalid"),
      }),
    phone: z
      .string()
      .trim()
      .max(
        APPLICANT_PHONE_MAX_LENGTH,
        t("applicantValidation.phoneTooLong", { max: APPLICANT_PHONE_MAX_LENGTH }),
      ),
    source: z
      .string()
      .trim()
      .max(
        APPLICANT_SOURCE_MAX_LENGTH,
        t("applicantValidation.sourceTooLong", { max: APPLICANT_SOURCE_MAX_LENGTH }),
      ),
    rating: z
      .string()
      .trim()
      .refine(
        (value) => value === "" || isValidRating(value),
        t("applicantValidation.ratingInvalid", {
          min: APPLICANT_RATING_MIN,
          max: APPLICANT_RATING_MAX,
        }),
      ),
    notes: z
      .string()
      .trim()
      .max(
        APPLICANT_NOTES_MAX_LENGTH,
        t("applicantValidation.notesTooLong", { max: APPLICANT_NOTES_MAX_LENGTH }),
      ),
    appliedAt: z
      .string()
      .trim()
      .refine(
        (value) => value === "" || parseDateTimeInput(value) !== null,
        t("applicantValidation.appliedAtInvalid"),
      ),
  });
}

export type ApplicantFormValues = z.infer<ReturnType<typeof createApplicantFormSchema>>;
