import type { useTranslations } from "next-intl";
import type { JobOpeningListQuery } from "@/lib/api/recruitment";
import { queryKeys } from "@/lib/queries/keys";
import { centsToAmountInput, formatCents, parseAmountToCents } from "@/lib/utils/format";
import type { CreateJobOpeningInput, JobOpening, SortOrder } from "@/types/api";
import {
  JOB_DATE_ONLY_PATTERN,
  JOB_SALARY_MAX_CENTS,
  JOB_SALARY_MIN_CENTS,
  RECRUITMENT_PAGE_SIZE,
  type JobOpeningSortBy,
  type JobStatusFilter,
  type EmploymentTypeFilter,
} from "../recruitment-config";
import type { JobOpeningFormValues } from "./job-opening-schemas";

type RecruitmentTranslator = ReturnType<typeof useTranslations<"recruitment">>;

export interface JobOpeningFilters {
  search: string;
  departmentId: string;
  designationId: string;
  statusFilter: JobStatusFilter;
  employmentTypeFilter: EmploymentTypeFilter;
}

export const EMPTY_JOB_OPENING_FILTERS: JobOpeningFilters = {
  search: "",
  departmentId: "",
  designationId: "",
  statusFilter: "all",
  employmentTypeFilter: "all",
};

export interface JobOpeningListQueryInput {
  page: number;
  search: string;
  departmentId: string;
  designationId: string;
  statusFilter: JobStatusFilter;
  employmentTypeFilter: EmploymentTypeFilter;
  sortBy: JobOpeningSortBy;
  sortOrder: SortOrder;
}

/** Builds a backend-compatible `/recruitment/jobs` query, omitting empty filters. */
export function buildJobOpeningListQuery(input: JobOpeningListQueryInput): JobOpeningListQuery {
  const page = Number.isFinite(input.page) && input.page >= 1 ? Math.floor(input.page) : 1;
  const search = input.search.trim();
  return {
    page,
    limit: RECRUITMENT_PAGE_SIZE,
    ...(search ? { search } : {}),
    ...(input.departmentId ? { departmentId: input.departmentId } : {}),
    ...(input.designationId ? { designationId: input.designationId } : {}),
    ...(input.statusFilter !== "all" ? { status: input.statusFilter } : {}),
    ...(input.employmentTypeFilter !== "all"
      ? { employmentType: input.employmentTypeFilter }
      : {}),
    sortBy: input.sortBy,
    sortOrder: input.sortOrder,
  };
}

export function hasJobOpeningFilters(filters: JobOpeningFilters): boolean {
  return (
    filters.search.trim().length > 0 ||
    filters.departmentId !== "" ||
    filters.designationId !== "" ||
    filters.statusFilter !== "all" ||
    filters.employmentTypeFilter !== "all"
  );
}

export function isValidJobDateOnly(value: string): boolean {
  if (!JOB_DATE_ONLY_PATTERN.test(value)) {
    return false;
  }
  const [year, month, day] = value.split("-").map(Number);
  if (year === undefined || month === undefined || day === undefined) {
    return false;
  }
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

export function defaultJobOpeningFormValues(): JobOpeningFormValues {
  return {
    title: "",
    departmentId: "",
    designationId: "",
    location: "",
    employmentType: "FULL_TIME",
    description: "",
    requirements: "",
    salaryMin: "",
    salaryMax: "",
    currency: "USD",
    vacancies: "1",
    status: "OPEN",
    closingDate: "",
  };
}

export function jobOpeningToFormValues(job: JobOpening): JobOpeningFormValues {
  return {
    title: job.title,
    departmentId: job.departmentId ?? "",
    designationId: job.designationId ?? "",
    location: job.location ?? "",
    employmentType: job.employmentType,
    description: job.description,
    requirements: job.requirements ?? "",
    salaryMin: centsToAmountInput(job.salaryMinCents),
    salaryMax: centsToAmountInput(job.salaryMaxCents),
    currency: job.currency || "USD",
    vacancies: String(job.vacancies),
    status: job.status,
    closingDate: job.closingDate ?? "",
  };
}

function parseOptionalSalaryCents(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  const cents = parseAmountToCents(trimmed);
  if (cents === null || cents < JOB_SALARY_MIN_CENTS || cents > JOB_SALARY_MAX_CENTS) {
    return null;
  }
  return cents;
}

/** Converts validated form values to the `/recruitment/jobs` create/update payload. */
export function jobOpeningFormValuesToInput(
  values: JobOpeningFormValues,
): CreateJobOpeningInput {
  const location = values.location.trim();
  const requirements = values.requirements.trim();
  const closingDate = values.closingDate.trim();
  return {
    title: values.title.trim(),
    departmentId: values.departmentId.trim() || null,
    designationId: values.designationId.trim() || null,
    location: location || null,
    employmentType: values.employmentType,
    description: values.description.trim(),
    requirements: requirements || null,
    salaryMinCents: parseOptionalSalaryCents(values.salaryMin),
    salaryMaxCents: parseOptionalSalaryCents(values.salaryMax),
    currency: values.currency.trim().toUpperCase(),
    vacancies: Number(values.vacancies.trim()),
    status: values.status,
    closingDate: closingDate || null,
  };
}

export function getJobOpeningInvalidationKeys() {
  return [
    queryKeys.recruitment.jobsAll,
    queryKeys.recruitment.applicantsAll,
    queryKeys.analytics.dashboard,
    queryKeys.analytics.recruitmentAll,
  ] as const;
}

/** Formats a job opening salary range in the job currency, or a placeholder when unset. */
export function formatJobOpeningSalary(
  salary: {
    salaryMinCents: number | null;
    salaryMaxCents: number | null;
    currency: string;
  },
  locale: string,
  t: RecruitmentTranslator,
): string {
  const { salaryMinCents, salaryMaxCents, currency } = salary;
  if (salaryMinCents === null && salaryMaxCents === null) {
    return t("placeholders.notSpecified");
  }
  if (salaryMinCents !== null && salaryMaxCents !== null) {
    return t("salaryRange.range", {
      min: formatCents(salaryMinCents, currency, locale),
      max: formatCents(salaryMaxCents, currency, locale),
    });
  }
  if (salaryMinCents !== null) {
    return t("salaryRange.from", {
      min: formatCents(salaryMinCents, currency, locale),
    });
  }
  return t("salaryRange.to", {
    max: formatCents(salaryMaxCents, currency, locale),
  });
}
