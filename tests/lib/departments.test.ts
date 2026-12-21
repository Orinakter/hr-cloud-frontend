import { describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import {
  DEPARTMENT_MANAGER_OPTIONS_QUERY,
  DEPARTMENT_PAGE_SIZE,
  DEPARTMENT_SORT_BY_VALUES,
  DEPARTMENT_SORT_KEYS,
  isDepartmentSortBy,
} from "@/features/departments/department-config";
import { resolveDepartmentError } from "@/features/departments/department-errors";
import { createDepartmentSchema } from "@/features/departments/department-schemas";
import {
  departmentManagerLabel,
  departmentToFormValues,
  formValuesToDepartmentInput,
  formValuesToUpdateDepartmentInput,
} from "@/features/departments/department-utils";
import { ApiError, NetworkError } from "@/lib/api/errors";
import type { Department, DepartmentManager } from "@/types/api";

const t = createTranslator<Record<string, unknown>, "departments">({
  locale: "en",
  messages: enMessages,
  namespace: "departments",
});

const tBn = createTranslator<Record<string, unknown>, "departments">({
  locale: "bn",
  messages: bnMessages,
  namespace: "departments",
});

const tHi = createTranslator<Record<string, unknown>, "departments">({
  locale: "hi",
  messages: hiMessages,
  namespace: "departments",
});

const manager: DepartmentManager = {
  id: "emp-1",
  firstName: "Ayesha",
  lastName: "Rahman",
  employeeCode: "EMP-001",
};

const departmentFixture: Department = {
  id: "dep-1",
  name: "Engineering",
  description: "Builds the product",
  managerId: "emp-1",
  manager,
  employeeCount: 12,
  createdAt: "2024-01-01T00:00:00.000Z",
  updatedAt: "2026-01-10T10:00:00.000Z",
};

describe("department config", () => {
  it("defines page size, sort values and manager lookup query", () => {
    expect(DEPARTMENT_PAGE_SIZE).toBe(10);
    expect(DEPARTMENT_SORT_BY_VALUES).toEqual(["name", "createdAt", "updatedAt"]);
    expect(DEPARTMENT_SORT_KEYS).toEqual({
      name: "directory.sort.name",
      createdAt: "directory.sort.createdAt",
      updatedAt: "directory.sort.updatedAt",
    });
    expect(DEPARTMENT_MANAGER_OPTIONS_QUERY).toEqual({
      page: 1,
      limit: 100,
      sortBy: "firstName",
      sortOrder: "asc",
    });
  });

  it("narrows supported sort fields", () => {
    expect(isDepartmentSortBy("name")).toBe(true);
    expect(isDepartmentSortBy("createdAt")).toBe(true);
    expect(isDepartmentSortBy("updatedAt")).toBe(true);
    expect(isDepartmentSortBy("employeeCount")).toBe(false);
    expect(isDepartmentSortBy("")).toBe(false);
  });
});

describe("department schemas", () => {
  const schema = createDepartmentSchema(t);

  it("accepts valid department input with optional fields blank", () => {
    expect(schema.safeParse({ name: "  Engineering  ", description: "", managerId: "" }).success).toBe(
      true,
    );
    expect(
      schema.safeParse({
        name: "Engineering",
        description: "x".repeat(1000),
        managerId: "emp-1",
      }).success,
    ).toBe(true);
  });

  it("rejects missing, short and long names", () => {
    const required = schema.safeParse({ name: "   ", description: "", managerId: "" });
    expect(required.success).toBe(false);
    if (!required.success) {
      expect(required.error.issues[0]?.message).toBe(
        enMessages.departments.validation.nameRequired,
      );
    }

    const short = schema.safeParse({ name: "A", description: "", managerId: "" });
    expect(short.success).toBe(false);
    if (!short.success) {
      expect(short.error.issues[0]?.message).toBe(
        enMessages.departments.validation.nameTooShort,
      );
    }

    const tooLong = schema.safeParse({ name: "x".repeat(101), description: "", managerId: "" });
    expect(tooLong.success).toBe(false);
    if (!tooLong.success) {
      expect(tooLong.error.issues[0]?.message).toBe(
        enMessages.departments.validation.nameTooLong,
      );
    }
  });

  it("rejects description and manager values beyond backend limits", () => {
    const description = schema.safeParse({
      name: "Engineering",
      description: "x".repeat(1001),
      managerId: "",
    });
    expect(description.success).toBe(false);
    if (!description.success) {
      expect(description.error.issues[0]?.path).toEqual(["description"]);
      expect(description.error.issues[0]?.message).toBe(
        enMessages.departments.validation.descriptionTooLong,
      );
    }

    const managerId = schema.safeParse({
      name: "Engineering",
      description: "",
      managerId: "x".repeat(101),
    });
    expect(managerId.success).toBe(false);
    if (!managerId.success) {
      expect(managerId.error.issues[0]?.path).toEqual(["managerId"]);
      expect(managerId.error.issues[0]?.message).toBe(
        enMessages.departments.validation.managerInvalid,
      );
    }
  });
});

describe("department form serialization", () => {
  it("formats manager labels with employee code", () => {
    expect(departmentManagerLabel(manager)).toBe("Ayesha Rahman (EMP-001)");
  });

  it("maps a department to form values", () => {
    expect(departmentToFormValues(departmentFixture)).toEqual({
      name: "Engineering",
      description: "Builds the product",
      managerId: "emp-1",
    });
    expect(departmentToFormValues(null)).toEqual({
      name: "",
      description: "",
      managerId: "",
    });
  });

  it("trims values and converts blank optional fields to null", () => {
    expect(
      formValuesToDepartmentInput({
        name: "  Product Design  ",
        description: "  Design systems  ",
        managerId: "  emp-2  ",
      }),
    ).toEqual({
      name: "Product Design",
      description: "Design systems",
      managerId: "emp-2",
    });

    expect(
      formValuesToDepartmentInput({
        name: "Product Design",
        description: "   ",
        managerId: "",
      }),
    ).toEqual({
      name: "Product Design",
      description: null,
      managerId: null,
    });

    expect(
      formValuesToUpdateDepartmentInput({
        name: " Product Design ",
        description: "",
        managerId: "emp-1",
      }),
    ).toEqual({
      name: "Product Design",
      description: null,
      managerId: "emp-1",
    });
  });
});

describe("department error resolution", () => {
  it("localizes department conflict codes", () => {
    expect(
      resolveDepartmentError(
        new ApiError({
          status: 409,
          code: "DEPARTMENT_NAME_TAKEN",
          message: "Department name already taken",
        }),
        t,
      ),
    ).toBe(enMessages.departments.errors.codes.DEPARTMENT_NAME_TAKEN);

    expect(
      resolveDepartmentError(
        new ApiError({
          status: 404,
          code: "EMPLOYEE_NOT_FOUND",
          message: "Manager not found",
        }),
        t,
      ),
    ).toBe(enMessages.departments.errors.codes.EMPLOYEE_NOT_FOUND);
  });

  it("interpolates the employee count for in-use conflicts", () => {
    const conflict = new ApiError({
      status: 409,
      code: "DEPARTMENT_IN_USE",
      message: "Department has employees",
      errors: { employeeCount: 5 },
    });
    const expectedEn = enMessages.departments.errors.departmentInUse.replace("{count}", "5");
    expect(resolveDepartmentError(conflict, t)).toBe(expectedEn);
    expect(resolveDepartmentError(conflict, tBn)).toBe(
      bnMessages.departments.errors.departmentInUse.replace("{count}", "5"),
    );
    expect(resolveDepartmentError(conflict, tHi)).toBe(
      hiMessages.departments.errors.departmentInUse.replace("{count}", "5"),
    );
  });

  it("falls back to the code message when the count payload is missing or invalid", () => {
    expect(
      resolveDepartmentError(
        new ApiError({
          status: 409,
          code: "DEPARTMENT_IN_USE",
          message: "Department has employees",
          errors: { employeeCount: "5" },
        }),
        t,
      ),
    ).toBe(enMessages.departments.errors.codes.DEPARTMENT_IN_USE);

    expect(
      resolveDepartmentError(
        new ApiError({
          status: 409,
          code: "DEPARTMENT_IN_USE",
          message: "Department has employees",
        }),
        t,
      ),
    ).toBe(enMessages.departments.errors.codes.DEPARTMENT_IN_USE);
  });

  it("handles network, generic and unmapped backend errors", () => {
    expect(resolveDepartmentError(new NetworkError(), t)).toBe(
      enMessages.departments.errors.network,
    );
    expect(resolveDepartmentError(new Error("unexpected"), t)).toBe(
      enMessages.departments.errors.generic,
    );
    const custom = new ApiError({
      status: 400,
      code: "SOME_NEW_CODE",
      message: "Backend detail message",
    });
    expect(resolveDepartmentError(custom, t)).toBe("Backend detail message");
  });
});
