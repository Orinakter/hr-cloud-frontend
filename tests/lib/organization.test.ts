import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTranslator } from "next-intl";
import enMessages from "../../messages/en.json";
import {
  createOrganizationProfileSchema,
  createOrganizationSettingsSchema,
} from "@/features/organization/organization-schemas";
import {
  departmentHeadcountShare,
  organizationToProfileValues,
  profileValuesToUpdateInput,
  settingsFormToUpdateInput,
  settingsToFormValues,
  sortDepartmentsByHeadcount,
  summarizeDepartments,
} from "@/features/organization/organization-utils";
import { resolveOrganizationError } from "@/features/organization/organization-errors";
import { getAllDepartments } from "@/features/organization/organization-api";
import { getDepartments } from "@/lib/api/departments";
import { ApiError, NetworkError } from "@/lib/api/errors";
import type { Department, Organization } from "@/types/api";

vi.mock("@/lib/api/departments", () => ({
  getDepartments: vi.fn(),
}));

const mockedGetDepartments = vi.mocked(getDepartments);

const t = createTranslator<Record<string, unknown>, "organization">({
  locale: "en",
  messages: enMessages,
  namespace: "organization",
});

const validProfile = {
  name: "Acme Corp",
  email: "people@acme.com",
  phone: "+1 555 0100",
  website: "https://acme.com",
  address: "123 Main Street",
};

const validSettings = {
  currency: "USD",
  timezone: "Asia/Dhaka",
  locale: "en" as const,
  dateFormat: "YYYY-MM-DD" as const,
  weekStartDay: 1,
  fiscalYearStartMonth: 1,
  workingDays: [1, 2, 3, 4, 5],
};

function makeDepartment(overrides: Partial<Department> & Pick<Department, "id" | "name" | "employeeCount">): Department {
  return {
    description: null,
    managerId: null,
    manager: null,
    createdAt: "2024-01-01T00:00:00.000Z",
    updatedAt: "2024-01-01T00:00:00.000Z",
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("organization schemas", () => {
  it("validates the organization profile constraints", () => {
    const schema = createOrganizationProfileSchema(t);
    expect(schema.safeParse(validProfile).success).toBe(true);
    expect(
      schema.safeParse({ ...validProfile, email: "", phone: "", website: "", address: "" }).success,
    ).toBe(true);

    const invalid = schema.safeParse({
      name: "A",
      email: "not-an-email",
      phone: "1".repeat(41),
      website: "ftp://acme.com",
      address: "x".repeat(501),
    });
    expect(invalid.success).toBe(false);
    if (!invalid.success) {
      const paths = invalid.error.issues.map((issue) => issue.path.join("."));
      expect(paths).toEqual(
        expect.arrayContaining(["name", "email", "phone", "website", "address"]),
      );
    }

    expect(schema.safeParse({ ...validProfile, name: "" }).success).toBe(false);
    expect(schema.safeParse({ ...validProfile, name: "x".repeat(121) }).success).toBe(false);
    expect(schema.safeParse({ ...validProfile, website: "acme.com" }).success).toBe(false);
  });

  it("validates localization and work-week settings", () => {
    const schema = createOrganizationSettingsSchema(t);
    expect(schema.safeParse(validSettings).success).toBe(true);

    const invalid = schema.safeParse({
      ...validSettings,
      currency: "US",
      timezone: "Mars/Olympus",
      locale: "fr",
      dateFormat: "YYYY/MM/DD",
      weekStartDay: 9,
      fiscalYearStartMonth: 13,
      workingDays: [],
    });
    expect(invalid.success).toBe(false);
    if (!invalid.success) {
      const paths = invalid.error.issues.map((issue) => issue.path.join("."));
      expect(paths).toEqual(
        expect.arrayContaining([
          "currency",
          "timezone",
          "locale",
          "dateFormat",
          "weekStartDay",
          "fiscalYearStartMonth",
          "workingDays",
        ]),
      );
    }
  });
});

describe("organization form serialization", () => {
  it("maps organization fields to and from profile form values", () => {
    const org = {
      name: "Acme Corp",
      email: "people@acme.com",
      phone: null,
      website: "https://acme.com",
      address: null,
    } satisfies Pick<Organization, "name" | "email" | "phone" | "website" | "address">;
    expect(organizationToProfileValues(org)).toEqual({
      name: "Acme Corp",
      email: "people@acme.com",
      phone: "",
      website: "https://acme.com",
      address: "",
    });

    expect(
      profileValuesToUpdateInput({
        name: "  Acme Updated  ",
        email: "  ",
        phone: " +1 555 0100 ",
        website: "",
        address: " 123 Main Street ",
      }),
    ).toEqual({
      name: "Acme Updated",
      email: null,
      phone: "+1 555 0100",
      website: null,
      address: "123 Main Street",
    });
  });

  it("normalizes settings defaults, sorting and deduplication", () => {
    expect(
      settingsToFormValues(
        {
          currency: "usd",
          timezone: "UTC",
          locale: "bn",
          dateFormat: "DD/MM/YYYY",
          weekStartDay: 0,
          fiscalYearStartMonth: 4,
          workingDays: [5, 1, 5, 3],
        },
        "en",
      ),
    ).toEqual({
      currency: "USD",
      timezone: "UTC",
      locale: "bn",
      dateFormat: "DD/MM/YYYY",
      weekStartDay: 0,
      fiscalYearStartMonth: 4,
      workingDays: [1, 3, 5],
    });

    expect(
      settingsToFormValues(
        {
          currency: "eur",
          timezone: "Asia/Dhaka",
          locale: "en",
          dateFormat: "YYYY-MM-DD",
          weekStartDay: 1,
          fiscalYearStartMonth: 1,
          workingDays: [],
        },
        "hi",
      ),
    ).toMatchObject({ currency: "EUR", locale: "en", workingDays: [1, 2, 3, 4, 5] });

    expect(
      settingsFormToUpdateInput({
        currency: " eur ",
        timezone: " Asia/Dhaka ",
        locale: "hi",
        dateFormat: "DD-MM-YYYY",
        weekStartDay: 0,
        fiscalYearStartMonth: 7,
        workingDays: [6, 0, 6, 2],
      }),
    ).toEqual({
      currency: "EUR",
      timezone: "Asia/Dhaka",
      locale: "hi",
      dateFormat: "DD-MM-YYYY",
      weekStartDay: 0,
      fiscalYearStartMonth: 7,
      workingDays: [0, 2, 6],
    });
  });
});

describe("department headcount helpers", () => {
  const engineering = makeDepartment({ id: "dep-1", name: "Engineering", employeeCount: 12 });
  const people = makeDepartment({ id: "dep-2", name: "People Operations", employeeCount: 4 });
  const finance = makeDepartment({ id: "dep-3", name: "Finance", employeeCount: 0 });

  it("summarizes real department counts and largest department", () => {
    expect(summarizeDepartments([engineering, people, finance])).toEqual({
      departmentCount: 3,
      assignedEmployees: 16,
      largestDepartment: engineering,
    });
    expect(summarizeDepartments([])).toEqual({
      departmentCount: 0,
      assignedEmployees: 0,
      largestDepartment: null,
    });
  });

  it("sorts departments by headcount then name", () => {
    const sorted = sortDepartmentsByHeadcount([finance, people, engineering]);
    expect(sorted.map((department) => department.name)).toEqual([
      "Engineering",
      "People Operations",
      "Finance",
    ]);

    const tieA = makeDepartment({ id: "a", name: "Alpha", employeeCount: 2 });
    const tieB = makeDepartment({ id: "b", name: "Beta", employeeCount: 2 });
    expect(sortDepartmentsByHeadcount([tieB, tieA]).map((department) => department.name)).toEqual([
      "Alpha",
      "Beta",
    ]);
  });

  it("computes bounded headcount shares", () => {
    expect(departmentHeadcountShare(12, 16)).toBe(75);
    expect(departmentHeadcountShare(0, 16)).toBe(0);
    expect(departmentHeadcountShare(5, 0)).toBe(0);
    expect(departmentHeadcountShare(30, 16)).toBe(100);
  });

  it("loads all department pages for accurate totals", async () => {
    mockedGetDepartments
      .mockResolvedValueOnce({
        data: [engineering, people],
        meta: { page: 1, limit: 100, total: 3, totalPages: 2 },
      })
      .mockResolvedValueOnce({
        data: [finance],
        meta: { page: 2, limit: 100, total: 3, totalPages: 2 },
      });

    const result = await getAllDepartments();
    expect(result.map((department) => department.id)).toEqual(["dep-1", "dep-2", "dep-3"]);
    expect(mockedGetDepartments).toHaveBeenNthCalledWith(1, {
      page: 1,
      limit: 100,
      sortBy: "name",
      sortOrder: "asc",
    });
    expect(mockedGetDepartments).toHaveBeenNthCalledWith(2, {
      page: 2,
      limit: 100,
      sortBy: "name",
      sortOrder: "asc",
    });
  });
});

describe("organization error resolution", () => {
  it("localizes mapped API codes", () => {
    const error = new ApiError({
      status: 404,
      code: "ORGANIZATION_NOT_FOUND",
      message: "Organization not found",
    });
    expect(resolveOrganizationError(error, t)).toBe(
      enMessages.organization.errors.codes.ORGANIZATION_NOT_FOUND,
    );
  });

  it("handles network, feature and unknown errors", () => {
    expect(resolveOrganizationError(new NetworkError(), t)).toBe(
      enMessages.organization.errors.network,
    );
    const feature = new ApiError({
      status: 403,
      code: "FEATURE_NOT_AVAILABLE",
      message: "Feature not available",
    });
    expect(resolveOrganizationError(feature, t)).toBe(
      enMessages.organization.errors.codes.FEATURE_NOT_AVAILABLE,
    );
    expect(resolveOrganizationError(new Error("unexpected"), t)).toBe(
      enMessages.organization.errors.generic,
    );
  });

  it("falls back to the authoritative backend message", () => {
    const custom = new ApiError({
      status: 400,
      code: "SOME_NEW_CODE",
      message: "Backend detail message",
    });
    expect(resolveOrganizationError(custom, t)).toBe("Backend detail message");
  });
});
