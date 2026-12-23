import type { useTranslations } from "next-intl";
import type {
  ApplicantListQuery,
} from "@/lib/api/recruitment";
import { queryKeys } from "@/lib/queries/keys";
import { formatNumber } from "@/lib/utils/format";
import type {
  Applicant,
  CreateApplicantInput,
  HiringStage,
  SortOrder,
  UpdateApplicantInput,
} from "@/types/api";
import {
  getAllowedApplicantStageTransitions,
  isHiringStage,
  RECRUITMENT_PAGE_SIZE,
  type ApplicantSortBy,
  type ApplicantStageFilter,
} from "../recruitment-config";
import type { ApplicantFormValues } from "./applicant-schemas";

type RecruitmentTranslator = ReturnType<typeof useTranslations<"recruitment">>;

export interface ApplicantFilters {
  search: string;
  jobOpeningId: string;
  stageFilter: ApplicantStageFilter;
  source: string;
}

export const EMPTY_APPLICANT_FILTERS: ApplicantFilters = {
  search: "",
  jobOpeningId: "",
  stageFilter: "all",
  source: "",
};

export interface ApplicantListQueryInput {
  page: number;
  search: string;
  jobOpeningId: string;
  stageFilter: ApplicantStageFilter;
  source: string;
  sortBy: ApplicantSortBy;
  sortOrder: SortOrder;
}

export function buildApplicantListQuery(input: ApplicantListQueryInput): ApplicantListQuery {
  const page = Number.isFinite(input.page) && input.page >= 1 ? Math.floor(input.page) : 1;
  const search = input.search.trim();
  const source = input.source.trim();
  return {
    page,
    limit: RECRUITMENT_PAGE_SIZE,
    ...(search ? { search } : {}),
    ...(input.jobOpeningId ? { jobOpeningId: input.jobOpeningId } : {}),
    ...(input.stageFilter !== "all" ? { stage: input.stageFilter } : {}),
    ...(source ? { source } : {}),
    sortBy: input.sortBy,
    sortOrder: input.sortOrder,
  };
}

/** Builds a lightweight count query for the pipeline stage totals. */
export function buildApplicantStageCountQuery(input: {
  jobOpeningId: string;
  source: string;
  search: string;
  stage: HiringStage;
}): ApplicantListQuery {
  const search = input.search.trim();
  const source = input.source.trim();
  return {
    page: 1,
    limit: 1,
    stage: input.stage,
    ...(search ? { search } : {}),
    ...(input.jobOpeningId ? { jobOpeningId: input.jobOpeningId } : {}),
    ...(source ? { source } : {}),
  };
}

export function hasApplicantFilters(filters: ApplicantFilters): boolean {
  return (
    filters.search.trim().length > 0 ||
    filters.jobOpeningId !== "" ||
    filters.source.trim().length > 0 ||
    filters.stageFilter !== "all"
  );
}

export function isApplicantStageValue(value: string): value is HiringStage {
  return isHiringStage(value);
}

/** Parses an HTML datetime-local value into an ISO timestamp, or returns null if invalid. */
export function parseDateTimeInput(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return parsed.toISOString();
}

export function defaultApplicantFormValues(): ApplicantFormValues {
  return {
    jobOpeningId: "",
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    source: "",
    rating: "",
    notes: "",
    appliedAt: "",
  };
}

export function applicantToFormValues(applicant: Applicant): ApplicantFormValues {
  return {
    jobOpeningId: applicant.jobOpeningId,
    firstName: applicant.firstName,
    lastName: applicant.lastName,
    email: applicant.email,
    phone: applicant.phone ?? "",
    source: applicant.source ?? "",
    rating: applicant.rating === null ? "" : String(applicant.rating),
    notes: applicant.notes ?? "",
    appliedAt: "",
  };
}

function normalizeOptionalText(value: string): string | null {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function normalizeRating(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  const rating = Number(trimmed);
  return Number.isInteger(rating) ? rating : null;
}

function baseApplicantPayload(values: ApplicantFormValues) {
  return {
    firstName: values.firstName.trim(),
    lastName: values.lastName.trim(),
    email: values.email.trim().toLowerCase(),
    phone: normalizeOptionalText(values.phone),
    source: normalizeOptionalText(values.source),
    rating: normalizeRating(values.rating),
    notes: normalizeOptionalText(values.notes),
  };
}

/** Converts validated form values to the `POST /recruitment/applicants` payload. */
export function applicantFormValuesToCreateInput(
  values: ApplicantFormValues,
): CreateApplicantInput {
  const appliedAt = parseDateTimeInput(values.appliedAt);
  return {
    jobOpeningId: values.jobOpeningId.trim(),
    ...baseApplicantPayload(values),
    ...(appliedAt ? { appliedAt } : {}),
  };
}

/** Converts validated form values to the `PATCH /recruitment/applicants/{id}` payload. */
export function applicantFormValuesToUpdateInput(
  values: ApplicantFormValues,
): UpdateApplicantInput {
  return baseApplicantPayload(values);
}

export function getApplicantInvalidationKeys(options?: {
  jobOpeningId?: string | null;
  applicantId?: string | null;
}) {
  return [
    queryKeys.recruitment.applicantsAll,
    queryKeys.recruitment.jobsAll,
    ...(options?.jobOpeningId
      ? [queryKeys.recruitment.funnel(options.jobOpeningId)]
      : []),
    ...(options?.applicantId
      ? [queryKeys.recruitment.applicant(options.applicantId)]
      : []),
    queryKeys.analytics.dashboard,
    queryKeys.analytics.recruitmentAll,
  ] as const;
}

export function getApplicantNextStages(stage: HiringStage): readonly HiringStage[] {
  return getAllowedApplicantStageTransitions(stage);
}

/** Formats an applicant rating or a localized unrated placeholder. */
export function formatApplicantRating(
  rating: number | null,
  locale: string,
  t: RecruitmentTranslator,
): string {
  if (rating === null) {
    return t("applicants.ratingUnrated");
  }
  return t("applicants.ratingValue", {
    rating: formatNumber(rating, locale),
    max: formatNumber(5, locale),
  });
}
