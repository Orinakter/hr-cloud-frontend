import { describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";
import enMessages from "../../messages/en.json";
import { ApiError, NetworkError } from "@/lib/api/errors";
import { queryKeys } from "@/lib/queries/keys";
import { formatNumber } from "@/lib/utils/format";
import type { Applicant } from "@/types/api";
import {
  APPLICANT_SORT_BY_VALUES,
  APPLICANT_STAGE_FILTER_VALUES,
  APPLICANT_STAGE_TRANSITIONS,
  JOB_OPENING_OPTIONS_QUERY,
  getAllowedApplicantStageTransitions,
  isApplicantSortBy,
  isApplicantStageFilter,
} from "@/features/recruitment/recruitment-config";
import { resolveRecruitmentError } from "@/features/recruitment/recruitment-errors";
import { createApplicantFormSchema } from "@/features/recruitment/applicants/applicant-schemas";
import {
  EMPTY_APPLICANT_FILTERS,
  applicantFormValuesToCreateInput,
  applicantFormValuesToUpdateInput,
  applicantToFormValues,
  buildApplicantListQuery,
  buildApplicantStageCountQuery,
  defaultApplicantFormValues,
  formatApplicantRating,
  getApplicantInvalidationKeys,
  getApplicantNextStages,
  hasApplicantFilters,
  parseDateTimeInput,
} from "@/features/recruitment/applicants/applicant-utils";

const t = createTranslator<Record<string, unknown>, "recruitment">({
  locale: "en",
  messages: enMessages,
  namespace: "recruitment",
});

const applicantFixture: Applicant = {
  id: "app-1",
  jobOpeningId: "job-1",
  jobOpening: {
    id: "job-1",
    title: "Senior Backend Engineer",
    status: "OPEN",
    departmentId: "dep-1",
    department: { id: "dep-1", name: "Engineering" },
  },
  firstName: "Diana",
  lastName: "Prince",
  fullName: "Diana Prince",
  email: "diana@example.com",
  phone: "+1-555-0120",
  stage: "SCREENING",
  source: "LinkedIn",
  rating: 4,
  notes: "Strong backend background",
  appliedAt: "2026-01-10T08:00:00.000Z",
  hiredAt: null,
  createdAt: "2026-01-15T09:30:00.000Z",
  updatedAt: "2026-01-15T09:30:00.000Z",
};

describe("applicant config and stage transitions", () => {
  it("exposes backend-aligned sort, filter, lookup and transition values", () => {
    expect(APPLICANT_SORT_BY_VALUES).toEqual([
      "createdAt",
      "appliedAt",
      "rating",
      "stage",
    ]);
    expect(APPLICANT_STAGE_FILTER_VALUES).toEqual([
      "all",
      "APPLIED",
      "SCREENING",
      "INTERVIEW",
      "OFFER",
      "HIRED",
      "REJECTED",
    ]);
    expect(isApplicantSortBy("rating")).toBe(true);
    expect(isApplicantSortBy("firstName")).toBe(false);
    expect(isApplicantStageFilter("all")).toBe(true);
    expect(isApplicantStageFilter("HIRED")).toBe(true);
    expect(isApplicantStageFilter("archived")).toBe(false);

    expect(APPLICANT_STAGE_TRANSITIONS.APPLIED).toEqual(["SCREENING", "REJECTED"]);
    expect(getAllowedApplicantStageTransitions("SCREENING")).toEqual([
      "INTERVIEW",
      "REJECTED",
    ]);
    expect(getApplicantNextStages("INTERVIEW")).toEqual(["OFFER", "REJECTED"]);
    expect(getAllowedApplicantStageTransitions("OFFER")).toEqual(["HIRED", "REJECTED"]);
    expect(getAllowedApplicantStageTransitions("HIRED")).toEqual([]);
    expect(getAllowedApplicantStageTransitions("REJECTED")).toEqual([]);
    expect(JOB_OPENING_OPTIONS_QUERY).toEqual({
      page: 1,
      limit: 100,
      sortBy: "createdAt",
      sortOrder: "desc",
    });
  });
});

describe("applicant form schema", () => {
  const schema = createApplicantFormSchema(t);

  it("accepts valid minimal and full values", () => {
    expect(
      schema.safeParse({
        ...defaultApplicantFormValues(),
        jobOpeningId: "job-1",
        firstName: "Diana",
        lastName: "Prince",
        email: "diana@example.com",
      }).success,
    ).toBe(true);

    expect(
      schema.safeParse({
        ...defaultApplicantFormValues(),
        jobOpeningId: "job-1",
        firstName: "  Diana  ",
        lastName: "  Prince  ",
        email: "  Diana@Example.com  ",
        phone: "+1-555-0120",
        source: "LinkedIn",
        rating: "5",
        notes: "Strong background",
        appliedAt: "2026-01-10T08:00",
      }).success,
    ).toBe(true);
  });

  it("validates required fields, email, rating, lengths and applied date", () => {
    const empty = schema.safeParse(defaultApplicantFormValues());
    expect(empty.success).toBe(false);
    if (!empty.success) {
      const messages = empty.error.issues.map((issue) => issue.message);
      expect(messages).toContain(enMessages.recruitment.applicantValidation.jobRequired);
      expect(messages).toContain(enMessages.recruitment.applicantValidation.firstNameRequired);
      expect(messages).toContain(enMessages.recruitment.applicantValidation.lastNameRequired);
      expect(messages).toContain(enMessages.recruitment.applicantValidation.emailRequired);
    }

    const base = {
      ...defaultApplicantFormValues(),
      jobOpeningId: "job-1",
      firstName: "Diana",
      lastName: "Prince",
      email: "diana@example.com",
    };

    expect(schema.safeParse({ ...base, email: "not-an-email" }).success).toBe(false);
    expect(schema.safeParse({ ...base, rating: "0" }).success).toBe(false);
    expect(schema.safeParse({ ...base, rating: "6" }).success).toBe(false);
    expect(schema.safeParse({ ...base, rating: "4.5" }).success).toBe(false);
    expect(schema.safeParse({ ...base, firstName: "A".repeat(101) }).success).toBe(false);
    expect(schema.safeParse({ ...base, phone: "1".repeat(41) }).success).toBe(false);
    expect(schema.safeParse({ ...base, source: "S".repeat(101) }).success).toBe(false);
    expect(schema.safeParse({ ...base, notes: "N".repeat(2001) }).success).toBe(false);
    expect(schema.safeParse({ ...base, appliedAt: "not-a-date" }).success).toBe(false);
  });
});

describe("applicant query and payload helpers", () => {
  it("builds list and stage count queries with backend params only", () => {
    expect(
      buildApplicantListQuery({
        page: 0,
        search: "  diana  ",
        jobOpeningId: "job-1",
        stageFilter: "SCREENING",
        source: "  LinkedIn ",
        sortBy: "rating",
        sortOrder: "asc",
      }),
    ).toEqual({
      page: 1,
      limit: 10,
      search: "diana",
      jobOpeningId: "job-1",
      stage: "SCREENING",
      source: "LinkedIn",
      sortBy: "rating",
      sortOrder: "asc",
    });

    expect(
      buildApplicantListQuery({
        page: 2,
        search: "",
        jobOpeningId: "",
        stageFilter: "all",
        source: "",
        sortBy: "createdAt",
        sortOrder: "desc",
      }),
    ).toEqual({
      page: 2,
      limit: 10,
      sortBy: "createdAt",
      sortOrder: "desc",
    });

    expect(
      buildApplicantStageCountQuery({
        jobOpeningId: "",
        source: "  Referral ",
        search: "  ",
        stage: "OFFER",
      }),
    ).toEqual({
      page: 1,
      limit: 1,
      stage: "OFFER",
      source: "Referral",
    });

    expect(hasApplicantFilters(EMPTY_APPLICANT_FILTERS)).toBe(false);
    expect(hasApplicantFilters({ ...EMPTY_APPLICANT_FILTERS, search: "a" })).toBe(true);
    expect(hasApplicantFilters({ ...EMPTY_APPLICANT_FILTERS, source: " " })).toBe(false);
    expect(
      hasApplicantFilters({ ...EMPTY_APPLICANT_FILTERS, stageFilter: "APPLIED" }),
    ).toBe(true);
  });

  it("maps form values to create and update payloads", () => {
    const values = {
      ...defaultApplicantFormValues(),
      jobOpeningId: "  job-1  ",
      firstName: "  Diana  ",
      lastName: "  Prince  ",
      email: "  Diana@Example.COM  ",
      phone: "  +1-555-0120  ",
      source: "  LinkedIn  ",
      rating: "4",
      notes: "  Strong background  ",
      appliedAt: "2026-01-10T08:00",
    };

    const appliedAtIso = parseDateTimeInput(values.appliedAt);
    expect(appliedAtIso).not.toBeNull();
    const createInput = applicantFormValuesToCreateInput(values);
    expect(createInput).toEqual({
      jobOpeningId: "job-1",
      firstName: "Diana",
      lastName: "Prince",
      email: "diana@example.com",
      phone: "+1-555-0120",
      source: "LinkedIn",
      rating: 4,
      notes: "Strong background",
      appliedAt: appliedAtIso,
    });
    expect(applicantFormValuesToUpdateInput(values)).toEqual({
      firstName: "Diana",
      lastName: "Prince",
      email: "diana@example.com",
      phone: "+1-555-0120",
      source: "LinkedIn",
      rating: 4,
      notes: "Strong background",
    });

    expect(
      applicantFormValuesToCreateInput({
        ...defaultApplicantFormValues(),
        jobOpeningId: "job-1",
        firstName: "Diana",
        lastName: "Prince",
        email: "diana@example.com",
      }),
    ).toEqual({
      jobOpeningId: "job-1",
      firstName: "Diana",
      lastName: "Prince",
      email: "diana@example.com",
      phone: null,
      source: null,
      rating: null,
      notes: null,
    });
    expect(parseDateTimeInput("")).toBeNull();
    expect(parseDateTimeInput("invalid")).toBeNull();
  });

  it("maps applicant rows to form values and builds invalidation keys", () => {
    expect(applicantToFormValues(applicantFixture)).toEqual({
      jobOpeningId: "job-1",
      firstName: "Diana",
      lastName: "Prince",
      email: "diana@example.com",
      phone: "+1-555-0120",
      source: "LinkedIn",
      rating: "4",
      notes: "Strong backend background",
      appliedAt: "",
    });
    expect(
      applicantToFormValues({
        ...applicantFixture,
        phone: null,
        source: null,
        rating: null,
        notes: null,
      }),
    ).toMatchObject({
      phone: "",
      source: "",
      rating: "",
      notes: "",
    });

    expect(getApplicantInvalidationKeys()).toEqual([
      queryKeys.recruitment.applicantsAll,
      queryKeys.recruitment.jobsAll,
      queryKeys.analytics.dashboard,
      queryKeys.analytics.recruitmentAll,
    ]);
    expect(
      getApplicantInvalidationKeys({ jobOpeningId: "job-1", applicantId: "app-1" }),
    ).toEqual([
      queryKeys.recruitment.applicantsAll,
      queryKeys.recruitment.jobsAll,
      queryKeys.recruitment.funnel("job-1"),
      queryKeys.recruitment.applicant("app-1"),
      queryKeys.analytics.dashboard,
      queryKeys.analytics.recruitmentAll,
    ]);
  });

  it("formats localized ratings and unrated placeholders", () => {
    expect(formatApplicantRating(4, "en", t)).toBe(
      enMessages.recruitment.applicants.ratingValue
        .replace("{rating}", formatNumber(4, "en"))
        .replace("{max}", formatNumber(5, "en")),
    );
    expect(formatApplicantRating(null, "en", t)).toBe(
      enMessages.recruitment.applicants.ratingUnrated,
    );
  });
});

describe("applicant-error localization", () => {
  it("interpolates document counts and invalid stage transitions", () => {
    const documents = new ApiError({
      status: 409,
      code: "APPLICANT_HAS_DOCUMENTS",
      message: "Applicant has documents",
      errors: { documentCount: 3 },
    });
    expect(resolveRecruitmentError(documents, t)).toBe(
      enMessages.recruitment.errors.applicantHasDocuments.replace("{count}", "3"),
    );

    const transition = new ApiError({
      status: 409,
      code: "APPLICANT_INVALID_STAGE_TRANSITION",
      message: "Cannot move applicant",
      errors: { from: "APPLIED", to: "HIRED", allowed: ["SCREENING", "REJECTED"] },
    });
    expect(resolveRecruitmentError(transition, t)).toBe(
      enMessages.recruitment.errors.invalidStageTransition
        .replace("{from}", enMessages.recruitment.stages.applied)
        .replace("{to}", enMessages.recruitment.stages.hired),
    );
  });

  it("falls back to coded, network and generic messages", () => {
    expect(
      resolveRecruitmentError(
        new ApiError({
          status: 409,
          code: "APPLICANT_EMAIL_TAKEN",
          message: "Duplicate email",
        }),
        t,
      ),
    ).toBe(enMessages.recruitment.errors.codes.APPLICANT_EMAIL_TAKEN);
    expect(resolveRecruitmentError(new NetworkError(), t)).toBe(
      enMessages.recruitment.errors.network,
    );
    expect(resolveRecruitmentError(new Error("boom"), t)).toBe(
      enMessages.recruitment.errors.generic,
    );
    expect(
      resolveRecruitmentError(
        new ApiError({
          status: 409,
          code: "APPLICANT_HAS_DOCUMENTS",
          message: "Applicant has documents",
        }),
        t,
      ),
    ).toBe(enMessages.recruitment.errors.codes.APPLICANT_HAS_DOCUMENTS);
  });
});
