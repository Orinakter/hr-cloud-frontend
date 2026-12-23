import type { ApplicantListQuery, JobOpeningListQuery } from "@/lib/api/recruitment";
import type { DepartmentListQuery, DesignationListQuery } from "@/lib/api/departments";
import type { EmploymentType, HiringStage, JobStatus } from "@/types/api";

export const RECRUITMENT_PAGE_SIZE = 10;
export const RECRUITMENT_LOOKUP_PAGE_SIZE = 100;

export const JOB_STATUS_VALUES = [
  "OPEN",
  "CLOSED",
  "ON_HOLD",
] as const satisfies readonly JobStatus[];

export const EMPLOYMENT_TYPE_VALUES = [
  "FULL_TIME",
  "PART_TIME",
  "CONTRACT",
  "INTERN",
] as const satisfies readonly EmploymentType[];

export const HIRING_STAGE_VALUES = [
  "APPLIED",
  "SCREENING",
  "INTERVIEW",
  "OFFER",
  "HIRED",
  "REJECTED",
] as const satisfies readonly HiringStage[];

export const JOB_STATUS_FILTER_VALUES = ["all", ...JOB_STATUS_VALUES] as const;
export type JobStatusFilter = (typeof JOB_STATUS_FILTER_VALUES)[number];

export const EMPLOYMENT_TYPE_FILTER_VALUES = ["all", ...EMPLOYMENT_TYPE_VALUES] as const;
export type EmploymentTypeFilter = (typeof EMPLOYMENT_TYPE_FILTER_VALUES)[number];

export const JOB_OPENING_SORT_BY_VALUES = [
  "createdAt",
  "title",
  "closingDate",
  "status",
] as const satisfies readonly NonNullable<JobOpeningListQuery["sortBy"]>[];

export type JobOpeningSortBy = (typeof JOB_OPENING_SORT_BY_VALUES)[number];

export const APPLICANT_SORT_BY_VALUES = [
  "createdAt",
  "appliedAt",
  "rating",
  "stage",
] as const satisfies readonly NonNullable<ApplicantListQuery["sortBy"]>[];

export type ApplicantSortBy = (typeof APPLICANT_SORT_BY_VALUES)[number];

export const APPLICANT_STAGE_FILTER_VALUES = ["all", ...HIRING_STAGE_VALUES] as const;
export type ApplicantStageFilter = (typeof APPLICANT_STAGE_FILTER_VALUES)[number];

export const APPLICANT_NAME_MAX_LENGTH = 100;
export const APPLICANT_EMAIL_MAX_LENGTH = 255;
export const APPLICANT_PHONE_MAX_LENGTH = 40;
export const APPLICANT_SOURCE_MAX_LENGTH = 100;
export const APPLICANT_NOTES_MAX_LENGTH = 2000;
export const APPLICANT_STAGE_NOTE_MAX_LENGTH = 1000;
export const APPLICANT_RATING_MIN = 1;
export const APPLICANT_RATING_MAX = 5;

export const APPLICANT_STAGE_TRANSITIONS: Record<HiringStage, readonly HiringStage[]> = {
  APPLIED: ["SCREENING", "REJECTED"],
  SCREENING: ["INTERVIEW", "REJECTED"],
  INTERVIEW: ["OFFER", "REJECTED"],
  OFFER: ["HIRED", "REJECTED"],
  HIRED: [],
  REJECTED: [],
};

export const HIRING_STAGE_BADGE: Record<
  HiringStage,
  "info" | "default" | "teal" | "warning" | "success" | "danger"
> = {
  APPLIED: "info",
  SCREENING: "default",
  INTERVIEW: "teal",
  OFFER: "warning",
  HIRED: "success",
  REJECTED: "danger",
};

export const JOB_TITLE_MIN_LENGTH = 2;
export const JOB_TITLE_MAX_LENGTH = 150;
export const JOB_DESCRIPTION_MAX_LENGTH = 5000;
export const JOB_LOCATION_MAX_LENGTH = 200;
export const JOB_REQUIREMENTS_MAX_LENGTH = 5000;
export const JOB_VACANCIES_MIN = 1;
export const JOB_VACANCIES_MAX = 1000;
export const JOB_SALARY_MIN_CENTS = 0;
export const JOB_SALARY_MAX_CENTS = 2_000_000_000;
export const JOB_SALARY_MAX_AMOUNT = "20000000.00";
export const JOB_CURRENCY_PATTERN = /^[A-Za-z]{3}$/;
export const JOB_DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isJobStatus(value: string): value is JobStatus {
  return (JOB_STATUS_VALUES as readonly string[]).includes(value);
}

export function isJobStatusFilter(value: string): value is JobStatusFilter {
  return (JOB_STATUS_FILTER_VALUES as readonly string[]).includes(value);
}

export function isEmploymentType(value: string): value is EmploymentType {
  return (EMPLOYMENT_TYPE_VALUES as readonly string[]).includes(value);
}

export function isEmploymentTypeFilter(value: string): value is EmploymentTypeFilter {
  return (EMPLOYMENT_TYPE_FILTER_VALUES as readonly string[]).includes(value);
}

export function isHiringStage(value: string): value is HiringStage {
  return (HIRING_STAGE_VALUES as readonly string[]).includes(value);
}

export function isJobOpeningSortBy(value: string): value is JobOpeningSortBy {
  return (JOB_OPENING_SORT_BY_VALUES as readonly string[]).includes(value);
}

export function isApplicantSortBy(value: string): value is ApplicantSortBy {
  return (APPLICANT_SORT_BY_VALUES as readonly string[]).includes(value);
}

export function isApplicantStageFilter(value: string): value is ApplicantStageFilter {
  return (APPLICANT_STAGE_FILTER_VALUES as readonly string[]).includes(value);
}

export function getAllowedApplicantStageTransitions(
  stage: HiringStage,
): readonly HiringStage[] {
  return APPLICANT_STAGE_TRANSITIONS[stage];
}

export const JOB_STATUS_KEYS: Record<JobStatus, string> = {
  OPEN: "statuses.open",
  CLOSED: "statuses.closed",
  ON_HOLD: "statuses.onHold",
};

export const JOB_STATUS_BADGE: Record<JobStatus, "success" | "muted" | "warning"> = {
  OPEN: "success",
  CLOSED: "muted",
  ON_HOLD: "warning",
};

export const EMPLOYMENT_TYPE_KEYS: Record<EmploymentType, string> = {
  FULL_TIME: "employmentTypes.fullTime",
  PART_TIME: "employmentTypes.partTime",
  CONTRACT: "employmentTypes.contract",
  INTERN: "employmentTypes.intern",
};

export const HIRING_STAGE_KEYS: Record<HiringStage, string> = {
  APPLIED: "stages.applied",
  SCREENING: "stages.screening",
  INTERVIEW: "stages.interview",
  OFFER: "stages.offer",
  HIRED: "stages.hired",
  REJECTED: "stages.rejected",
};

export const JOB_OPENING_SORT_KEYS: Record<JobOpeningSortBy, string> = {
  createdAt: "jobs.sort.createdAt",
  title: "jobs.sort.title",
  closingDate: "jobs.sort.closingDate",
  status: "jobs.sort.status",
};

export const APPLICANT_SORT_KEYS: Record<ApplicantSortBy, string> = {
  createdAt: "applicants.sort.createdAt",
  appliedAt: "applicants.sort.appliedAt",
  rating: "applicants.sort.rating",
  stage: "applicants.sort.stage",
};

export const JOB_OPENING_OPTIONS_QUERY = {
  page: 1,
  limit: RECRUITMENT_LOOKUP_PAGE_SIZE,
  sortBy: "createdAt",
  sortOrder: "desc",
} as const satisfies JobOpeningListQuery;

export const DEPARTMENT_OPTIONS_QUERY = {
  page: 1,
  limit: RECRUITMENT_LOOKUP_PAGE_SIZE,
  sortBy: "name",
  sortOrder: "asc",
} as const satisfies DepartmentListQuery;

export const DESIGNATION_OPTIONS_QUERY = {
  page: 1,
  limit: RECRUITMENT_LOOKUP_PAGE_SIZE,
  sortBy: "title",
  sortOrder: "asc",
} as const satisfies DesignationListQuery;
