import { describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import { ApiError, NetworkError } from "@/lib/api/errors";
import { queryKeys } from "@/lib/queries/keys";
import type { Workflow } from "@/types/api";
import {
  WORKFLOW_ACTIVE_FILTER_KEYS,
  WORKFLOW_ACTIVE_FILTER_VALUES,
  WORKFLOW_MODULE_KEYS,
  WORKFLOW_MODULE_VALUES,
  WORKFLOW_NAME_MAX_LENGTH,
  WORKFLOW_NAME_MIN_LENGTH,
  WORKFLOW_PAGE_SIZE,
  WORKFLOW_ROLE_KEYS,
  WORKFLOW_ROLE_VALUES,
  WORKFLOW_SEARCH_MAX_LENGTH,
  WORKFLOW_SORT_BY_VALUES,
  WORKFLOW_SORT_KEYS,
  WORKFLOW_STEP_NAME_MAX_LENGTH,
  WORKFLOW_STEPS_MAX,
  WORKFLOW_STEPS_MIN,
  isWorkflowActiveFilter,
  isWorkflowRole,
  isWorkflowSortBy,
  isWorkflowSortOrder,
} from "@/features/workflows/workflows-config";
import { resolveWorkflowError } from "@/features/workflows/workflows-errors";
import { createWorkflowSchema } from "@/features/workflows/workflows-schemas";
import {
  buildWorkflowListQuery,
  defaultWorkflowFormValues,
  formatWorkflowStep,
  formatWorkflowSteps,
  getWorkflowInvalidationKeys,
  getWorkflowModuleLabel,
  getWorkflowRoleLabel,
  hasWorkflowFilters,
  workflowFormValuesToCreateInput,
  workflowFormValuesToSteps,
  workflowFormValuesToUpdateInput,
  workflowToFormValues,
} from "@/features/workflows/workflows-utils";

const t = createTranslator<Record<string, unknown>, "workflows">({
  locale: "en",
  messages: enMessages,
  namespace: "workflows",
});

const tBn = createTranslator<Record<string, unknown>, "workflows">({
  locale: "bn",
  messages: bnMessages,
  namespace: "workflows",
});

const tHi = createTranslator<Record<string, unknown>, "workflows">({
  locale: "hi",
  messages: hiMessages,
  namespace: "workflows",
});

function flattenKeys(value: unknown, prefix = ""): Record<string, string> {
  if (typeof value === "string") {
    return { [prefix]: value };
  }
  if (!value || typeof value !== "object") {
    return {};
  }
  const result: Record<string, string> = {};
  for (const [key, child] of Object.entries(value)) {
    const nextPrefix = prefix ? `${prefix}.${key}` : key;
    Object.assign(result, flattenKeys(child, nextPrefix));
  }
  return result;
}

function placeholdersFor(value: string): string[] {
  return [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "").sort();
}

const workflowFixture: Workflow = {
  id: "workflow-1",
  name: "Standard Leave Approval",
  module: "LEAVE",
  steps: [
    { role: "DEPARTMENT_MANAGER", name: "Team lead review" },
    { role: "HR_MANAGER" },
  ],
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-10T10:00:00.000Z",
};

describe("workflows message catalogs", () => {
  it("keeps identical keys and placeholders across en, bn and hi", () => {
    const en = flattenKeys(enMessages.workflows);
    const bn = flattenKeys(bnMessages.workflows);
    const hi = flattenKeys(hiMessages.workflows);

    expect(Object.keys(bn).sort()).toEqual(Object.keys(en).sort());
    expect(Object.keys(hi).sort()).toEqual(Object.keys(en).sort());

    for (const key of Object.keys(en)) {
      const expected = placeholdersFor(en[key] ?? "");
      expect(placeholdersFor(bn[key] ?? "")).toEqual(expected);
      expect(placeholdersFor(hi[key] ?? "")).toEqual(expected);
    }

    for (const locale of [enMessages, bnMessages, hiMessages]) {
      expect(Object.keys(locale.meta.pages.workflows).sort()).toEqual([
        "description",
        "title",
      ]);
    }
  });
});

describe("workflows config", () => {
  it("matches the backend workflow contract limits and values", () => {
    expect(WORKFLOW_PAGE_SIZE).toBe(10);
    expect(WORKFLOW_SEARCH_MAX_LENGTH).toBe(100);
    expect(WORKFLOW_NAME_MIN_LENGTH).toBe(2);
    expect(WORKFLOW_NAME_MAX_LENGTH).toBe(100);
    expect(WORKFLOW_STEPS_MIN).toBe(1);
    expect(WORKFLOW_STEPS_MAX).toBe(5);
    expect(WORKFLOW_STEP_NAME_MAX_LENGTH).toBe(80);
    expect(WORKFLOW_ROLE_VALUES).toEqual([
      "DEPARTMENT_MANAGER",
      "HR_MANAGER",
      "COMPANY_ADMIN",
    ]);
    expect(WORKFLOW_ROLE_KEYS).toEqual({
      DEPARTMENT_MANAGER: "roles.DEPARTMENT_MANAGER",
      HR_MANAGER: "roles.HR_MANAGER",
      COMPANY_ADMIN: "roles.COMPANY_ADMIN",
    });
    expect(WORKFLOW_MODULE_VALUES).toEqual(["LEAVE"]);
    expect(WORKFLOW_MODULE_KEYS).toEqual({ LEAVE: "modules.LEAVE" });
    expect(WORKFLOW_SORT_BY_VALUES).toEqual([
      "name",
      "createdAt",
      "updatedAt",
    ]);
    expect(WORKFLOW_SORT_KEYS).toEqual({
      name: "directory.sort.name",
      createdAt: "directory.sort.createdAt",
      updatedAt: "directory.sort.updatedAt",
    });
    expect(WORKFLOW_ACTIVE_FILTER_VALUES).toEqual([
      "all",
      "active",
      "inactive",
    ]);
    expect(WORKFLOW_ACTIVE_FILTER_KEYS).toEqual({
      all: "directory.statusAll",
      active: "directory.statusActive",
      inactive: "directory.statusInactive",
    });
  });

  it("narrows supported roles, sorts and active filters", () => {
    expect(isWorkflowRole("DEPARTMENT_MANAGER")).toBe(true);
    expect(isWorkflowRole("HR_MANAGER")).toBe(true);
    expect(isWorkflowRole("COMPANY_ADMIN")).toBe(true);
    expect(isWorkflowRole("EMPLOYEE")).toBe(false);
    expect(isWorkflowRole("department_manager")).toBe(false);

    expect(isWorkflowSortBy("name")).toBe(true);
    expect(isWorkflowSortBy("createdAt")).toBe(true);
    expect(isWorkflowSortBy("updatedAt")).toBe(true);
    expect(isWorkflowSortBy("isActive")).toBe(false);

    expect(isWorkflowActiveFilter("all")).toBe(true);
    expect(isWorkflowActiveFilter("active")).toBe(true);
    expect(isWorkflowActiveFilter("inactive")).toBe(true);
    expect(isWorkflowActiveFilter("true")).toBe(false);

    expect(isWorkflowSortOrder("asc")).toBe(true);
    expect(isWorkflowSortOrder("desc")).toBe(true);
    expect(isWorkflowSortOrder("ascending")).toBe(false);
  });
});

describe("workflow schemas", () => {
  const schema = createWorkflowSchema(t);
  const validValues = {
    name: "  Standard Leave Approval  ",
    steps: [{ role: "DEPARTMENT_MANAGER", name: "  Team lead review  " }],
    isActive: true,
  };

  it("accepts valid workflows at boundary lengths", () => {
    expect(schema.safeParse(validValues).success).toBe(true);
    expect(
      schema.safeParse({
        name: "AB",
        steps: [
          { role: "DEPARTMENT_MANAGER", name: "" },
          { role: "HR_MANAGER", name: "   " },
          { role: "COMPANY_ADMIN", name: "A".repeat(WORKFLOW_STEP_NAME_MAX_LENGTH) },
          { role: "DEPARTMENT_MANAGER", name: "Second review" },
          { role: "HR_MANAGER", name: "Final review" },
        ],
        isActive: false,
      }).success,
    ).toBe(true);
    expect(
      schema.safeParse({
        ...validValues,
        name: "N".repeat(WORKFLOW_NAME_MAX_LENGTH),
      }).success,
    ).toBe(true);
  });

  it("rejects missing, short and long names", () => {
    const required = schema.safeParse({ ...validValues, name: "   " });
    expect(required.success).toBe(false);
    if (!required.success) {
      expect(required.error.issues[0]?.path).toEqual(["name"]);
      expect(required.error.issues[0]?.message).toBe(
        enMessages.workflows.form.validation.nameRequired,
      );
    }

    const short = schema.safeParse({ ...validValues, name: "A" });
    expect(short.success).toBe(false);
    if (!short.success) {
      expect(short.error.issues[0]?.message).toBe(
        enMessages.workflows.form.validation.nameTooShort.replace(
          "{min}",
          String(WORKFLOW_NAME_MIN_LENGTH),
        ),
      );
    }

    const tooLong = schema.safeParse({
      ...validValues,
      name: "N".repeat(WORKFLOW_NAME_MAX_LENGTH + 1),
    });
    expect(tooLong.success).toBe(false);
    if (!tooLong.success) {
      expect(tooLong.error.issues[0]?.message).toBe(
        enMessages.workflows.form.validation.nameTooLong.replace(
          "{max}",
          String(WORKFLOW_NAME_MAX_LENGTH),
        ),
      );
    }
  });

  it("rejects empty and oversized step lists", () => {
    const required = schema.safeParse({ ...validValues, steps: [] });
    expect(required.success).toBe(false);
    if (!required.success) {
      expect(required.error.issues[0]?.path).toEqual(["steps"]);
      expect(required.error.issues[0]?.message).toBe(
        enMessages.workflows.form.validation.stepsRequired,
      );
    }

    const tooMany = schema.safeParse({
      ...validValues,
      steps: Array.from({ length: WORKFLOW_STEPS_MAX + 1 }, () => ({
        role: "HR_MANAGER",
        name: "",
      })),
    });
    expect(tooMany.success).toBe(false);
    if (!tooMany.success) {
      expect(tooMany.error.issues[0]?.path).toEqual(["steps"]);
      expect(tooMany.error.issues[0]?.message).toBe(
        enMessages.workflows.form.validation.stepsTooMany.replace(
          "{max}",
          String(WORKFLOW_STEPS_MAX),
        ),
      );
    }
  });

  it("rejects invalid roles and overlong step names", () => {
    const invalidRole = schema.safeParse({
      ...validValues,
      steps: [{ role: "EMPLOYEE", name: "" }],
    });
    expect(invalidRole.success).toBe(false);
    if (!invalidRole.success) {
      expect(invalidRole.error.issues[0]?.path).toEqual(["steps", 0, "role"]);
      expect(invalidRole.error.issues[0]?.message).toBe(
        enMessages.workflows.form.validation.stepRoleInvalid,
      );
    }

    const tooLongStepName = schema.safeParse({
      ...validValues,
      steps: [
        {
          role: "HR_MANAGER",
          name: "S".repeat(WORKFLOW_STEP_NAME_MAX_LENGTH + 1),
        },
      ],
    });
    expect(tooLongStepName.success).toBe(false);
    if (!tooLongStepName.success) {
      expect(tooLongStepName.error.issues[0]?.path).toEqual([
        "steps",
        0,
        "name",
      ]);
      expect(tooLongStepName.error.issues[0]?.message).toBe(
        enMessages.workflows.form.validation.stepNameTooLong.replace(
          "{max}",
          String(WORKFLOW_STEP_NAME_MAX_LENGTH),
        ),
      );
    }
  });
});

describe("workflow utils", () => {
  it("builds list queries with trimmed search and optional active filters", () => {
    expect(
      buildWorkflowListQuery({
        page: 2,
        search: "  executive  ",
        activeFilter: "active",
        sortBy: "name",
        sortOrder: "asc",
      }),
    ).toEqual({
      page: 2,
      limit: WORKFLOW_PAGE_SIZE,
      search: "executive",
      isActive: true,
      sortBy: "name",
      sortOrder: "asc",
    });

    expect(
      buildWorkflowListQuery({
        page: 0,
        search: "   ",
        activeFilter: "inactive",
        sortBy: "updatedAt",
        sortOrder: "desc",
      }),
    ).toEqual({
      page: 1,
      limit: WORKFLOW_PAGE_SIZE,
      isActive: false,
      sortBy: "updatedAt",
      sortOrder: "desc",
    });

    expect(
      buildWorkflowListQuery({
        page: 2.9,
        search: "",
        activeFilter: "all",
        sortBy: "createdAt",
        sortOrder: "desc",
      }),
    ).toEqual({
      page: 2,
      limit: WORKFLOW_PAGE_SIZE,
      sortBy: "createdAt",
      sortOrder: "desc",
    });
  });

  it("detects active filters and computes invalidation keys", () => {
    expect(
      hasWorkflowFilters({ search: "   ", activeFilter: "all" }),
    ).toBe(false);
    expect(
      hasWorkflowFilters({ search: "executive", activeFilter: "all" }),
    ).toBe(true);
    expect(
      hasWorkflowFilters({ search: "", activeFilter: "inactive" }),
    ).toBe(true);

    expect(getWorkflowInvalidationKeys()).toEqual([queryKeys.workflows.all]);
    expect(getWorkflowInvalidationKeys("workflow-1")).toEqual([
      queryKeys.workflows.all,
      queryKeys.workflows.detail("workflow-1"),
    ]);
  });

  it("maps form values to create and update payloads", () => {
    expect(defaultWorkflowFormValues()).toEqual({
      name: "",
      steps: [{ role: "DEPARTMENT_MANAGER", name: "" }],
      isActive: true,
    });

    expect(workflowToFormValues(workflowFixture)).toEqual({
      name: "Standard Leave Approval",
      steps: [
        { role: "DEPARTMENT_MANAGER", name: "Team lead review" },
        { role: "HR_MANAGER", name: "" },
      ],
      isActive: true,
    });

    expect(workflowToFormValues(null)).toEqual(defaultWorkflowFormValues());
    expect(
      workflowToFormValues({
        ...workflowFixture,
        steps: [],
        isActive: false,
      }),
    ).toEqual({
      name: "Standard Leave Approval",
      steps: [{ role: "DEPARTMENT_MANAGER", name: "" }],
      isActive: false,
    });

    expect(
      workflowFormValuesToSteps({
        name: "Standard Leave Approval",
        steps: [
          { role: "DEPARTMENT_MANAGER", name: "  Team lead review  " },
          { role: "HR_MANAGER", name: "   " },
          { role: "COMPANY_ADMIN", name: "" },
        ],
        isActive: true,
      }),
    ).toEqual([
      { role: "DEPARTMENT_MANAGER", name: "Team lead review" },
      { role: "HR_MANAGER" },
      { role: "COMPANY_ADMIN" },
    ]);

    const formValues = {
      name: "  Field Leave Approval  ",
      steps: [
        { role: "DEPARTMENT_MANAGER" as const, name: "  Manager review  " },
        { role: "HR_MANAGER" as const, name: "   " },
      ],
      isActive: false,
    };

    expect(workflowFormValuesToCreateInput(formValues)).toEqual({
      name: "Field Leave Approval",
      module: "LEAVE",
      steps: [{ role: "DEPARTMENT_MANAGER", name: "Manager review" }, { role: "HR_MANAGER" }],
      isActive: false,
    });

    const updateInput = workflowFormValuesToUpdateInput(formValues);
    expect(updateInput).toEqual({
      name: "Field Leave Approval",
      steps: [{ role: "DEPARTMENT_MANAGER", name: "Manager review" }, { role: "HR_MANAGER" }],
      isActive: false,
    });
    expect(updateInput).not.toHaveProperty("module");
  });

  it("formats role, module and ordered step labels in all locales", () => {
    expect(getWorkflowRoleLabel("HR_MANAGER", t)).toBe(
      enMessages.workflows.roles.HR_MANAGER,
    );
    expect(getWorkflowModuleLabel("LEAVE", t)).toBe(
      enMessages.workflows.modules.LEAVE,
    );
    expect(formatWorkflowStep(workflowFixture.steps[0]!, t)).toBe(
      enMessages.workflows.directory.stepWithName
        .replace("{role}", enMessages.workflows.roles.DEPARTMENT_MANAGER)
        .replace("{name}", "Team lead review"),
    );
    expect(formatWorkflowStep(workflowFixture.steps[1]!, t)).toBe(
      enMessages.workflows.roles.HR_MANAGER,
    );
    expect(formatWorkflowSteps(workflowFixture.steps, t)).toBe(
      `${formatWorkflowStep(workflowFixture.steps[0]!, t)} → ${formatWorkflowStep(workflowFixture.steps[1]!, t)}`,
    );
    expect(formatWorkflowSteps([], t)).toBe(
      enMessages.workflows.directory.noSteps,
    );
    expect(formatWorkflowSteps(workflowFixture.steps, tBn)).toBe(
      `${formatWorkflowStep(workflowFixture.steps[0]!, tBn)} → ${formatWorkflowStep(workflowFixture.steps[1]!, tBn)}`,
    );
    expect(formatWorkflowSteps(workflowFixture.steps, tHi)).toBe(
      `${formatWorkflowStep(workflowFixture.steps[0]!, tHi)} → ${formatWorkflowStep(workflowFixture.steps[1]!, tHi)}`,
    );
  });
});

describe("workflow error resolution", () => {
  it("localizes known workflow conflict and not-found codes", () => {
    expect(
      resolveWorkflowError(
        new ApiError({
          status: 409,
          code: "WORKFLOW_NAME_TAKEN",
          message: "Workflow name already exists",
        }),
        t,
      ),
    ).toBe(enMessages.workflows.errors.codes.WORKFLOW_NAME_TAKEN);

    expect(
      resolveWorkflowError(
        new ApiError({
          status: 404,
          code: "WORKFLOW_NOT_FOUND",
          message: "Workflow not found",
        }),
        t,
      ),
    ).toBe(enMessages.workflows.errors.codes.WORKFLOW_NOT_FOUND);
  });

  it("interpolates the request count for in-use conflicts in all locales", () => {
    const conflict = new ApiError({
      status: 409,
      code: "WORKFLOW_IN_USE",
      message: "Workflow is in use",
      errors: { requestCount: 7 },
    });
    expect(resolveWorkflowError(conflict, t)).toBe(
      enMessages.workflows.errors.workflowInUse.replace("{count}", "7"),
    );
    expect(resolveWorkflowError(conflict, tBn)).toBe(
      bnMessages.workflows.errors.workflowInUse.replace("{count}", "7"),
    );
    expect(resolveWorkflowError(conflict, tHi)).toBe(
      hiMessages.workflows.errors.workflowInUse.replace("{count}", "7"),
    );
  });

  it("falls back to the code message when the count payload is missing or invalid", () => {
    expect(
      resolveWorkflowError(
        new ApiError({
          status: 409,
          code: "WORKFLOW_IN_USE",
          message: "Workflow is in use",
          errors: { requestCount: "7" },
        }),
        t,
      ),
    ).toBe(enMessages.workflows.errors.codes.WORKFLOW_IN_USE);

    expect(
      resolveWorkflowError(
        new ApiError({
          status: 409,
          code: "WORKFLOW_IN_USE",
          message: "Workflow is in use",
        }),
        t,
      ),
    ).toBe(enMessages.workflows.errors.codes.WORKFLOW_IN_USE);
  });

  it("handles network, generic and unmapped backend errors", () => {
    expect(resolveWorkflowError(new NetworkError(), t)).toBe(
      enMessages.workflows.errors.network,
    );
    expect(resolveWorkflowError(new Error("unexpected"), t)).toBe(
      enMessages.workflows.errors.generic,
    );
    expect(
      resolveWorkflowError(
        new ApiError({
          status: 400,
          code: "SOME_NEW_CODE",
          message: "Backend detail message",
        }),
        t,
      ),
    ).toBe("Backend detail message");
  });
});
