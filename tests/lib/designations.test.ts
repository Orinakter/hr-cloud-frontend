import { describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import {
  DESIGNATION_PAGE_SIZE,
  DESIGNATION_SORT_BY_VALUES,
  DESIGNATION_SORT_KEYS,
  isDesignationSortBy,
} from "@/features/designations/designation-config";
import { resolveDesignationError } from "@/features/designations/designation-errors";
import { createDesignationSchema } from "@/features/designations/designation-schemas";
import {
  designationToFormValues,
  formValuesToDesignationInput,
  formValuesToUpdateDesignationInput,
} from "@/features/designations/designation-utils";
import { ApiError, NetworkError } from "@/lib/api/errors";
import type { Designation } from "@/types/api";

const t = createTranslator<Record<string, unknown>, "designations">({
  locale: "en",
  messages: enMessages,
  namespace: "designations",
});

const tBn = createTranslator<Record<string, unknown>, "designations">({
  locale: "bn",
  messages: bnMessages,
  namespace: "designations",
});

const tHi = createTranslator<Record<string, unknown>, "designations">({
  locale: "hi",
  messages: hiMessages,
  namespace: "designations",
});

const designationFixture: Designation = {
  id: "des-1",
  title: "Senior Software Engineer",
  description: "Leads product engineering",
  level: "Senior",
  employeeCount: 5,
  createdAt: "2024-01-01T00:00:00.000Z",
  updatedAt: "2026-01-10T10:00:00.000Z",
};

describe("designation config", () => {
  it("defines page size and sort options", () => {
    expect(DESIGNATION_PAGE_SIZE).toBe(10);
    expect(DESIGNATION_SORT_BY_VALUES).toEqual(["title", "createdAt", "updatedAt"]);
    expect(DESIGNATION_SORT_KEYS).toEqual({
      title: "directory.sort.title",
      createdAt: "directory.sort.createdAt",
      updatedAt: "directory.sort.updatedAt",
    });
  });

  it("narrows supported sort fields", () => {
    expect(isDesignationSortBy("title")).toBe(true);
    expect(isDesignationSortBy("createdAt")).toBe(true);
    expect(isDesignationSortBy("updatedAt")).toBe(true);
    expect(isDesignationSortBy("level")).toBe(false);
    expect(isDesignationSortBy("")).toBe(false);
  });
});

describe("designation schemas", () => {
  const schema = createDesignationSchema(t);

  it("accepts valid designation input with optional fields blank", () => {
    expect(
      schema.safeParse({
        title: "  Software Engineer  ",
        level: "",
        description: "",
      }).success,
    ).toBe(true);
    expect(
      schema.safeParse({
        title: "Software Engineer",
        level: "x".repeat(60),
        description: "x".repeat(1000),
      }).success,
    ).toBe(true);
  });

  it("rejects missing, short and long titles", () => {
    const required = schema.safeParse({ title: "   ", level: "", description: "" });
    expect(required.success).toBe(false);
    if (!required.success) {
      expect(required.error.issues[0]?.message).toBe(
        enMessages.designations.validation.titleRequired,
      );
    }

    const short = schema.safeParse({ title: "A", level: "", description: "" });
    expect(short.success).toBe(false);
    if (!short.success) {
      expect(short.error.issues[0]?.message).toBe(
        enMessages.designations.validation.titleTooShort,
      );
    }

    const tooLong = schema.safeParse({
      title: "x".repeat(101),
      level: "",
      description: "",
    });
    expect(tooLong.success).toBe(false);
    if (!tooLong.success) {
      expect(tooLong.error.issues[0]?.message).toBe(
        enMessages.designations.validation.titleTooLong,
      );
    }
  });

  it("rejects level and description values beyond backend limits", () => {
    const level = schema.safeParse({
      title: "Software Engineer",
      level: "x".repeat(61),
      description: "",
    });
    expect(level.success).toBe(false);
    if (!level.success) {
      expect(level.error.issues[0]?.path).toEqual(["level"]);
      expect(level.error.issues[0]?.message).toBe(
        enMessages.designations.validation.levelTooLong,
      );
    }

    const description = schema.safeParse({
      title: "Software Engineer",
      level: "",
      description: "x".repeat(1001),
    });
    expect(description.success).toBe(false);
    if (!description.success) {
      expect(description.error.issues[0]?.path).toEqual(["description"]);
      expect(description.error.issues[0]?.message).toBe(
        enMessages.designations.validation.descriptionTooLong,
      );
    }
  });
});

describe("designation form serialization", () => {
  it("maps a designation to form values", () => {
    expect(designationToFormValues(designationFixture)).toEqual({
      title: "Senior Software Engineer",
      level: "Senior",
      description: "Leads product engineering",
    });
    expect(designationToFormValues(null)).toEqual({
      title: "",
      level: "",
      description: "",
    });
  });

  it("trims values and converts blank optional fields to null", () => {
    expect(
      formValuesToDesignationInput({
        title: "  Product Manager  ",
        level: "  Lead  ",
        description: "  Owns the roadmap  ",
      }),
    ).toEqual({
      title: "Product Manager",
      level: "Lead",
      description: "Owns the roadmap",
    });

    expect(
      formValuesToDesignationInput({
        title: "Product Manager",
        level: "   ",
        description: "",
      }),
    ).toEqual({
      title: "Product Manager",
      level: null,
      description: null,
    });

    expect(
      formValuesToUpdateDesignationInput({
        title: " Product Manager ",
        level: "",
        description: "Updates",
      }),
    ).toEqual({
      title: "Product Manager",
      level: null,
      description: "Updates",
    });
  });
});

describe("designation error resolution", () => {
  it("localizes designation conflict and not-found codes", () => {
    expect(
      resolveDesignationError(
        new ApiError({
          status: 409,
          code: "DESIGNATION_TITLE_TAKEN",
          message: "Designation title already taken",
        }),
        t,
      ),
    ).toBe(enMessages.designations.errors.codes.DESIGNATION_TITLE_TAKEN);

    expect(
      resolveDesignationError(
        new ApiError({
          status: 404,
          code: "DESIGNATION_NOT_FOUND",
          message: "Designation not found",
        }),
        t,
      ),
    ).toBe(enMessages.designations.errors.codes.DESIGNATION_NOT_FOUND);
  });

  it("interpolates the employee count for in-use conflicts", () => {
    const conflict = new ApiError({
      status: 409,
      code: "DESIGNATION_IN_USE",
      message: "Designation has employees",
      errors: { employeeCount: 4 },
    });
    const expectedEn = enMessages.designations.errors.designationInUse.replace("{count}", "4");
    expect(resolveDesignationError(conflict, t)).toBe(expectedEn);
    expect(resolveDesignationError(conflict, tBn)).toBe(
      bnMessages.designations.errors.designationInUse.replace("{count}", "4"),
    );
    expect(resolveDesignationError(conflict, tHi)).toBe(
      hiMessages.designations.errors.designationInUse.replace("{count}", "4"),
    );
  });

  it("falls back to the code message when the count payload is missing or invalid", () => {
    expect(
      resolveDesignationError(
        new ApiError({
          status: 409,
          code: "DESIGNATION_IN_USE",
          message: "Designation has employees",
          errors: { employeeCount: "4" },
        }),
        t,
      ),
    ).toBe(enMessages.designations.errors.codes.DESIGNATION_IN_USE);

    expect(
      resolveDesignationError(
        new ApiError({
          status: 409,
          code: "DESIGNATION_IN_USE",
          message: "Designation has employees",
        }),
        t,
      ),
    ).toBe(enMessages.designations.errors.codes.DESIGNATION_IN_USE);
  });

  it("handles network, generic and unmapped backend errors", () => {
    expect(resolveDesignationError(new NetworkError(), t)).toBe(
      enMessages.designations.errors.network,
    );
    expect(resolveDesignationError(new Error("unexpected"), t)).toBe(
      enMessages.designations.errors.generic,
    );
    const custom = new ApiError({
      status: 400,
      code: "SOME_NEW_CODE",
      message: "Backend detail message",
    });
    expect(resolveDesignationError(custom, t)).toBe("Backend detail message");
  });
});
