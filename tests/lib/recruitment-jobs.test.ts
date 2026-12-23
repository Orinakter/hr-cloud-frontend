import { describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";
import enMessages from "../../messages/en.json";
import { ApiError, NetworkError } from "@/lib/api/errors";
import { queryKeys } from "@/lib/queries/keys";
import { formatCents } from "@/lib/utils/format";
import type { JobOpening } from "@/types/api";
import {
  EMPLOYMENT_TYPE_FILTER_VALUES,
  EMPLOYMENT_TYPE_VALUES,
  HIRING_STAGE_VALUES,
  JOB_OPENING_SORT_BY_VALUES,
  JOB_STATUS_FILTER_VALUES,
  JOB_STATUS_VALUES,
  RECRUITMENT_PAGE_SIZE,
  isEmploymentType,
  isEmploymentTypeFilter,
  isHiringStage,
  isJobOpeningSortBy,
  isJobStatus,
  isJobStatusFilter,
} from "@/features/recruitment/recruitment-config";
import { resolveRecruitmentError } from "@/features/recruitment/recruitment-errors";
import { createJobOpeningSchema } from "@/features/recruitment/jobs/job-opening-schemas";
import {
  EMPTY_JOB_OPENING_FILTERS,
  buildJobOpeningListQuery,
  defaultJobOpeningFormValues,
  formatJobOpeningSalary,
  getJobOpeningInvalidationKeys,
  hasJobOpeningFilters,
  isValidJobDateOnly,
  jobOpeningFormValuesToInput,
  jobOpeningToFormValues,
} from "@/features/recruitment/jobs/job-opening-utils";

const t = createTranslator<Record<string, unknown>, "recruitment">({
  locale: "en",
  messages: enMessages,
  namespace: "recruitment",
});

const jobFixture: JobOpening = {
  id: "job-1",
  title: "Senior Backend Engineer",
  departmentId: "dep-1",
  department: { id: "dep-1", name: "Engineering" },
  designationId: "des-1",
  designation: { id: "des-1", title: "Senior Engineer" },
  location: "Remote",
  employmentType: "FULL_TIME",
  description: "Build and scale APIs.",
  requirements: "5+ years TypeScript",
  salaryMinCents: 6000000,
  salaryMaxCents: 9000000,
  currency: "USD",
  vacancies: 2,
  status: "OPEN",
  closingDate: "2026-06-30",
  openedByUserId: "user-1",
  openedBy: { id: "user-1", name: "Sara Admin", email: "sara@example.com" },
  applicantCount: 4,
  createdAt: "2026-01-10T10:00:00.000Z",
  updatedAt: "2026-01-12T10:00:00.000Z",
};

describe("recruitment config", () => {
  it("exposes valid enums, filters and sort values", () => {
    expect(JOB_STATUS_VALUES).toEqual(["OPEN", "CLOSED", "ON_HOLD"]);
    expect(EMPLOYMENT_TYPE_VALUES).toEqual(["FULL_TIME", "PART_TIME", "CONTRACT", "INTERN"]);
    expect(HIRING_STAGE_VALUES).toEqual([
      "APPLIED",
      "SCREENING",
      "INTERVIEW",
      "OFFER",
      "HIRED",
      "REJECTED",
    ]);
    expect(JOB_OPENING_SORT_BY_VALUES).toEqual([
      "createdAt",
      "title",
      "closingDate",
      "status",
    ]);
    expect(JOB_STATUS_FILTER_VALUES).toEqual(["all", "OPEN", "CLOSED", "ON_HOLD"]);
    expect(EMPLOYMENT_TYPE_FILTER_VALUES).toEqual([
      "all",
      "FULL_TIME",
      "PART_TIME",
      "CONTRACT",
      "INTERN",
    ]);

    expect(isJobStatus("OPEN")).toBe(true);
    expect(isJobStatus("open")).toBe(false);
    expect(isJobStatusFilter("all")).toBe(true);
    expect(isJobStatusFilter("CLOSED")).toBe(true);
    expect(isJobStatusFilter("CLOSED_DONE")).toBe(false);
    expect(isEmploymentType("CONTRACT")).toBe(true);
    expect(isEmploymentType("TEMPORARY")).toBe(false);
    expect(isEmploymentTypeFilter("all")).toBe(true);
    expect(isEmploymentTypeFilter("INTERN")).toBe(true);
    expect(isHiringStage("HIRED")).toBe(true);
    expect(isHiringStage("OFFERED")).toBe(false);
    expect(isJobOpeningSortBy("status")).toBe(true);
    expect(isJobOpeningSortBy("updatedAt")).toBe(false);
  });
});

describe("job opening schema", () => {
  const schema = createJobOpeningSchema(t);

  it("accepts valid minimal and full form values", () => {
    const minimal = {
      ...defaultJobOpeningFormValues(),
      title: "Backend Engineer",
      description: "Build APIs",
    };
    expect(schema.safeParse(minimal).success).toBe(true);

    const full = {
      ...minimal,
      title: "  Senior Backend Engineer  ",
      location: "Remote",
      employmentType: "CONTRACT",
      requirements: "5+ years experience",
      salaryMin: "60000",
      salaryMax: "90000.50",
      currency: "usd",
      vacancies: "3",
      status: "ON_HOLD",
      closingDate: "2026-12-31",
    };
    expect(schema.safeParse(full).success).toBe(true);
  });

  it("validates required text fields and their length limits", () => {
    const empty = schema.safeParse({
      ...defaultJobOpeningFormValues(),
      title: "",
      description: "",
    });
    expect(empty.success).toBe(false);
    if (!empty.success) {
      const messages = empty.error.issues.map((issue) => issue.message);
      expect(messages).toContain(enMessages.recruitment.validation.titleRequired);
      expect(messages).toContain(enMessages.recruitment.validation.descriptionRequired);
    }

    const shortTitle = schema.safeParse({
      ...defaultJobOpeningFormValues(),
      title: "A",
      description: "Build APIs",
    });
    expect(shortTitle.success).toBe(false);
    if (!shortTitle.success) {
      expect(shortTitle.error.issues.map((issue) => issue.message)).toContain(
        enMessages.recruitment.validation.titleTooShort.replace("{min}", "2"),
      );
    }

    const longTitle = schema.safeParse({
      ...defaultJobOpeningFormValues(),
      title: "A".repeat(151),
      description: "Build APIs",
    });
    expect(longTitle.success).toBe(false);
    if (!longTitle.success) {
      expect(longTitle.error.issues.map((issue) => issue.message)).toContain(
        enMessages.recruitment.validation.titleTooLong.replace("{max}", "150"),
      );
    }

    const longDescription = schema.safeParse({
      ...defaultJobOpeningFormValues(),
      title: "Backend Engineer",
      description: "A".repeat(5001),
    });
    expect(longDescription.success).toBe(false);
    if (!longDescription.success) {
      expect(longDescription.error.issues.map((issue) => issue.message)).toContain(
        enMessages.recruitment.validation.descriptionTooLong.replace("{max}", "5000"),
      );
    }

    const longLocation = schema.safeParse({
      ...defaultJobOpeningFormValues(),
      title: "Backend Engineer",
      description: "Build APIs",
      location: "A".repeat(201),
    });
    expect(longLocation.success).toBe(false);
    if (!longLocation.success) {
      expect(longLocation.error.issues.map((issue) => issue.message)).toContain(
        enMessages.recruitment.validation.locationTooLong.replace("{max}", "200"),
      );
    }

    const longRequirements = schema.safeParse({
      ...defaultJobOpeningFormValues(),
      title: "Backend Engineer",
      description: "Build APIs",
      requirements: "A".repeat(5001),
    });
    expect(longRequirements.success).toBe(false);
    if (!longRequirements.success) {
      expect(longRequirements.error.issues.map((issue) => issue.message)).toContain(
        enMessages.recruitment.validation.requirementsTooLong.replace("{max}", "5000"),
      );
    }
  });

  it("validates salary amounts, salary ranges, currency, vacancies and closing dates", () => {
    const base = {
      ...defaultJobOpeningFormValues(),
      title: "Backend Engineer",
      description: "Build APIs",
    };

    for (const salaryMin of ["abc", "-10", "20000000.01"]) {
      const result = schema.safeParse({ ...base, salaryMin });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.map((issue) => issue.message)).toContain(
          enMessages.recruitment.validation.salaryInvalid.replace("{max}", "20000000.00"),
        );
      }
    }

    const inverted = schema.safeParse({
      ...base,
      salaryMin: "90000",
      salaryMax: "60000",
    });
    expect(inverted.success).toBe(false);
    if (!inverted.success) {
      expect(inverted.error.issues.map((issue) => issue.message)).toContain(
        enMessages.recruitment.validation.salaryRangeInvalid,
      );
    }

    const invalidCurrency = schema.safeParse({ ...base, currency: "US" });
    expect(invalidCurrency.success).toBe(false);
    if (!invalidCurrency.success) {
      expect(invalidCurrency.error.issues.map((issue) => issue.message)).toContain(
        enMessages.recruitment.validation.currencyInvalid,
      );
    }

    const missingCurrency = schema.safeParse({ ...base, currency: "" });
    expect(missingCurrency.success).toBe(false);
    if (!missingCurrency.success) {
      expect(missingCurrency.error.issues.map((issue) => issue.message)).toContain(
        enMessages.recruitment.validation.currencyRequired,
      );
    }

    const missingVacancies = schema.safeParse({ ...base, vacancies: "" });
    expect(missingVacancies.success).toBe(false);
    if (!missingVacancies.success) {
      expect(missingVacancies.error.issues.map((issue) => issue.message)).toContain(
        enMessages.recruitment.validation.vacanciesRequired,
      );
    }

    for (const vacancies of ["0", "1001", "1.5", "abc"]) {
      const result = schema.safeParse({ ...base, vacancies });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.map((issue) => issue.message)).toContain(
          enMessages.recruitment.validation.vacanciesInvalid
            .replace("{min}", "1")
            .replace("{max}", "1000"),
        );
      }
    }

    for (const closingDate of ["2026-02-30", "2026/02/01", "next week"]) {
      const result = schema.safeParse({ ...base, closingDate });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.map((issue) => issue.message)).toContain(
          enMessages.recruitment.validation.closingDateInvalid,
        );
      }
    }

    expect(schema.safeParse({ ...base, closingDate: "" }).success).toBe(true);
    expect(schema.safeParse({ ...base, closingDate: "2026-12-31" }).success).toBe(true);
    expect(schema.safeParse({ ...base, employmentType: "TEMPORARY" }).success).toBe(false);
    expect(schema.safeParse({ ...base, status: "ARCHIVED" }).success).toBe(false);
  });

  it("validates date-only strings including calendar boundaries", () => {
    expect(isValidJobDateOnly("2026-12-31")).toBe(true);
    expect(isValidJobDateOnly("2024-02-29")).toBe(true);
    expect(isValidJobDateOnly("2026-02-29")).toBe(false);
    expect(isValidJobDateOnly("2026-1-1")).toBe(false);
    expect(isValidJobDateOnly("not-a-date")).toBe(false);
  });
});

describe("job opening form utilities", () => {
  it("builds default values and converts existing jobs to form values", () => {
    expect(defaultJobOpeningFormValues()).toEqual({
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
    });

    expect(jobOpeningToFormValues(jobFixture)).toEqual({
      title: "Senior Backend Engineer",
      departmentId: "dep-1",
      designationId: "des-1",
      location: "Remote",
      employmentType: "FULL_TIME",
      description: "Build and scale APIs.",
      requirements: "5+ years TypeScript",
      salaryMin: "60000.00",
      salaryMax: "90000.00",
      currency: "USD",
      vacancies: "2",
      status: "OPEN",
      closingDate: "2026-06-30",
    });

    expect(
      jobOpeningToFormValues({
        ...jobFixture,
        departmentId: null,
        designationId: null,
        location: null,
        requirements: null,
        salaryMinCents: null,
        salaryMaxCents: null,
        closingDate: null,
      }),
    ).toEqual(
      expect.objectContaining({
        departmentId: "",
        designationId: "",
        location: "",
        requirements: "",
        salaryMin: "",
        salaryMax: "",
        closingDate: "",
      }),
    );
  });

  it("converts form values to the create/update API payload", () => {
    const values = {
      ...defaultJobOpeningFormValues(),
      title: "  Senior Backend Engineer  ",
      location: "  Remote  ",
      description: "  Build APIs  ",
      requirements: "   ",
      salaryMin: "60000",
      salaryMax: "90000.50",
      currency: "usd",
      vacancies: "3",
      closingDate: "2026-12-31",
    };
    expect(jobOpeningFormValuesToInput(values)).toEqual({
      title: "Senior Backend Engineer",
      departmentId: null,
      designationId: null,
      location: "Remote",
      employmentType: "FULL_TIME",
      description: "Build APIs",
      requirements: null,
      salaryMinCents: 6000000,
      salaryMaxCents: 9000050,
      currency: "USD",
      vacancies: 3,
      status: "OPEN",
      closingDate: "2026-12-31",
    });

    expect(
      jobOpeningFormValuesToInput({
        ...defaultJobOpeningFormValues(),
        title: "Designer",
        description: "Design",
        departmentId: "dep-1",
        designationId: "des-1",
      }),
    ).toEqual(
      expect.objectContaining({
        departmentId: "dep-1",
        designationId: "des-1",
        location: null,
        requirements: null,
        salaryMinCents: null,
        salaryMaxCents: null,
        closingDate: null,
      }),
    );
  });
});

describe("job opening list query helpers", () => {
  it("builds query parameters for filters, sorting and pagination", () => {
    expect(
      buildJobOpeningListQuery({
        page: 0,
        search: "   ",
        departmentId: "",
        designationId: "",
        statusFilter: "all",
        employmentTypeFilter: "all",
        sortBy: "createdAt",
        sortOrder: "desc",
      }),
    ).toEqual({
      page: 1,
      limit: RECRUITMENT_PAGE_SIZE,
      sortBy: "createdAt",
      sortOrder: "desc",
    });

    expect(
      buildJobOpeningListQuery({
        page: 3,
        search: "  engineer  ",
        departmentId: "dep-1",
        designationId: "des-1",
        statusFilter: "OPEN",
        employmentTypeFilter: "CONTRACT",
        sortBy: "closingDate",
        sortOrder: "asc",
      }),
    ).toEqual({
      page: 3,
      limit: RECRUITMENT_PAGE_SIZE,
      search: "engineer",
      departmentId: "dep-1",
      designationId: "des-1",
      status: "OPEN",
      employmentType: "CONTRACT",
      sortBy: "closingDate",
      sortOrder: "asc",
    });
  });

  it("detects active filters", () => {
    expect(hasJobOpeningFilters(EMPTY_JOB_OPENING_FILTERS)).toBe(false);
    expect(hasJobOpeningFilters({ ...EMPTY_JOB_OPENING_FILTERS, search: "engineer" })).toBe(true);
    expect(hasJobOpeningFilters({ ...EMPTY_JOB_OPENING_FILTERS, departmentId: "dep-1" })).toBe(true);
    expect(hasJobOpeningFilters({ ...EMPTY_JOB_OPENING_FILTERS, designationId: "des-1" })).toBe(
      true,
    );
    expect(hasJobOpeningFilters({ ...EMPTY_JOB_OPENING_FILTERS, statusFilter: "OPEN" })).toBe(true);
    expect(
      hasJobOpeningFilters({ ...EMPTY_JOB_OPENING_FILTERS, employmentTypeFilter: "INTERN" }),
    ).toBe(true);
  });

  it("lists invalidation keys for mutations", () => {
    expect(getJobOpeningInvalidationKeys()).toEqual([
      queryKeys.recruitment.jobsAll,
      queryKeys.recruitment.applicantsAll,
      queryKeys.analytics.dashboard,
      queryKeys.analytics.recruitmentAll,
    ]);
  });

  it("formats salary ranges with localized currency", () => {
    expect(
      formatJobOpeningSalary(
        { salaryMinCents: 6000000, salaryMaxCents: 9000000, currency: "USD" },
        "en",
        t,
      ),
    ).toBe(
      enMessages.recruitment.salaryRange.range
        .replace("{min}", formatCents(6000000, "USD", "en"))
        .replace("{max}", formatCents(9000000, "USD", "en")),
    );
    expect(
      formatJobOpeningSalary(
        { salaryMinCents: 6000000, salaryMaxCents: null, currency: "USD" },
        "en",
        t,
      ),
    ).toBe(
      enMessages.recruitment.salaryRange.from.replace(
        "{min}",
        formatCents(6000000, "USD", "en"),
      ),
    );
    expect(
      formatJobOpeningSalary(
        { salaryMinCents: null, salaryMaxCents: 9000000, currency: "USD" },
        "en",
        t,
      ),
    ).toBe(
      enMessages.recruitment.salaryRange.to.replace(
        "{max}",
        formatCents(9000000, "USD", "en"),
      ),
    );
    expect(
      formatJobOpeningSalary(
        { salaryMinCents: null, salaryMaxCents: null, currency: "USD" },
        "en",
        t,
      ),
    ).toBe(enMessages.recruitment.placeholders.notSpecified);
  });
});

describe("recruitment error resolver", () => {
  it("interpolates applicant counts for in-use conflicts", () => {
    const error = new ApiError({
      status: 409,
      code: "JOB_OPENING_IN_USE",
      message: "Job opening cannot be deleted while applicants reference it",
      errors: { applicantCount: 3 },
    });
    expect(resolveRecruitmentError(error, t)).toBe(
      enMessages.recruitment.errors.jobInUse.replace("{count}", "3"),
    );
  });

  it("maps network, known codes and unknown errors", () => {
    expect(resolveRecruitmentError(new NetworkError(), t)).toBe(
      enMessages.recruitment.errors.network,
    );
    expect(resolveRecruitmentError(new Error("unexpected"), t)).toBe(
      enMessages.recruitment.errors.generic,
    );
    expect(
      resolveRecruitmentError(
        new ApiError({
          status: 404,
          code: "JOB_OPENING_NOT_FOUND",
          message: "Job opening not found",
        }),
        t,
      ),
    ).toBe(enMessages.recruitment.errors.codes.JOB_OPENING_NOT_FOUND);
    expect(
      resolveRecruitmentError(
        new ApiError({
          status: 400,
          code: "SOME_UNKNOWN_CODE",
          message: "Backend message",
        }),
        t,
      ),
    ).toBe("Backend message");
  });
});
