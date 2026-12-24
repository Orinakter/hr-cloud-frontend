import { afterEach, describe, expect, it, vi } from "vitest";
import { createTranslator } from "next-intl";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import {
  ASSIGNABLE_ROLE_VALUES,
  getRolePermissionEntries,
  getRolePermissionGroups,
  isAssignableRole,
  isUserRoleFilter,
  isUserSortBy,
  isUserStatusFilter,
  ROLE_LABEL_KEYS,
  ROLE_PERMISSION_ENTRIES,
  ROLE_PERMISSIONS,
  ROLE_REFERENCE_ORDER,
  SETTINGS_USER_EMAIL_MAX_LENGTH,
  SETTINGS_USER_NAME_MAX_LENGTH,
  SETTINGS_USER_NAME_MIN_LENGTH,
  SETTINGS_USERS_PAGE_SIZE,
  USER_SORT_BY_VALUES,
  USER_SORT_KEYS,
  USER_STATUS_FILTER_KEYS,
  USER_STATUS_FILTER_VALUES,
} from "@/features/settings/settings-config";
import { resolveSettingsError } from "@/features/settings/settings-errors";
import {
  createEditUserSchema,
  createInviteUserSchema,
} from "@/features/settings/settings-schemas";
import {
  buildInviteUserInput,
  buildUpdateUserInput,
  buildUsersListQuery,
  resolveSessionDevice,
  userToEditFormValues,
} from "@/features/settings/settings-utils";
import { deactivateUser } from "@/lib/api/users";
import { ApiError, NetworkError } from "@/lib/api/errors";
import { PERMISSIONS } from "@/lib/auth/permissions";
import type { PublicUser, UserRecord } from "@/types/api";

const t = createTranslator<Record<string, unknown>, "settings">({
  locale: "en",
  messages: enMessages,
  namespace: "settings",
});

const tBn = createTranslator<Record<string, unknown>, "settings">({
  locale: "bn",
  messages: bnMessages,
  namespace: "settings",
});

const tHi = createTranslator<Record<string, unknown>, "settings">({
  locale: "hi",
  messages: hiMessages,
  namespace: "settings",
});

const userFixture: PublicUser = {
  id: "user-1",
  email: "ayesha@example.com",
  name: "Ayesha Rahman",
  role: "COMPANY_ADMIN",
  organizationId: "org-1",
  locale: "en",
  avatarUrl: null,
  emailVerified: true,
  isActive: true,
  employeeId: null,
  departmentId: null,
  createdAt: "2025-03-15T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const recordFixture: UserRecord = {
  ...userFixture,
  id: "user-2",
  role: "HR_MANAGER",
  isActive: false,
};

describe("settings config", () => {
  it("defines user directory limits, filters, sort values and labels", () => {
    expect(SETTINGS_USERS_PAGE_SIZE).toBe(20);
    expect(SETTINGS_USER_NAME_MIN_LENGTH).toBe(2);
    expect(SETTINGS_USER_NAME_MAX_LENGTH).toBe(100);
    expect(SETTINGS_USER_EMAIL_MAX_LENGTH).toBe(255);
    expect(ASSIGNABLE_ROLE_VALUES).toEqual([
      "COMPANY_ADMIN",
      "HR_MANAGER",
      "DEPARTMENT_MANAGER",
      "EMPLOYEE",
    ]);
    expect(ROLE_REFERENCE_ORDER).toEqual([
      "PLATFORM_OWNER",
      "COMPANY_ADMIN",
      "HR_MANAGER",
      "DEPARTMENT_MANAGER",
      "EMPLOYEE",
    ]);
    expect(USER_SORT_BY_VALUES).toEqual(["createdAt", "name", "email", "role"]);
    expect(USER_SORT_KEYS).toEqual({
      createdAt: "users.directory.sort.createdAt",
      name: "users.directory.sort.name",
      email: "users.directory.sort.email",
      role: "users.directory.sort.role",
    });
    expect(USER_STATUS_FILTER_VALUES).toEqual(["all", "active", "inactive"]);
    expect(USER_STATUS_FILTER_KEYS).toEqual({
      all: "users.directory.allStatuses",
      active: "users.directory.statusActive",
      inactive: "users.directory.statusInactive",
    });
    expect(ROLE_LABEL_KEYS.COMPANY_ADMIN).toBe("roles.companyAdmin");
  });

  it("narrows assignable roles, sort fields, status and role filters", () => {
    expect(isAssignableRole("EMPLOYEE")).toBe(true);
    expect(isAssignableRole("COMPANY_ADMIN")).toBe(true);
    expect(isAssignableRole("PLATFORM_OWNER")).toBe(false);
    expect(isAssignableRole("")).toBe(false);

    expect(isUserSortBy("createdAt")).toBe(true);
    expect(isUserSortBy("role")).toBe(true);
    expect(isUserSortBy("lastLoginAt")).toBe(false);
    expect(isUserSortBy("")).toBe(false);

    expect(isUserStatusFilter("all")).toBe(true);
    expect(isUserStatusFilter("active")).toBe(true);
    expect(isUserStatusFilter("inactive")).toBe(true);
    expect(isUserStatusFilter("true")).toBe(false);

    expect(isUserRoleFilter("all")).toBe(true);
    expect(isUserRoleFilter("HR_MANAGER")).toBe(true);
    expect(isUserRoleFilter("PLATFORM_OWNER")).toBe(true);
    expect(isUserRoleFilter("ADMIN")).toBe(false);
  });

  it("mirrors the backend role permission matrix", () => {
    expect(ROLE_PERMISSIONS.PLATFORM_OWNER).toEqual([PERMISSIONS.PLATFORM_MANAGE]);
    expect(ROLE_PERMISSIONS.HR_MANAGER).toHaveLength(44);
    expect(ROLE_PERMISSIONS.DEPARTMENT_MANAGER).toHaveLength(24);
    expect(ROLE_PERMISSIONS.EMPLOYEE).toHaveLength(18);

    const orgPermissions = ROLE_PERMISSION_ENTRIES.map((entry) => entry.permission).filter(
      (permission) => permission !== PERMISSIONS.PLATFORM_MANAGE,
    );
    expect(new Set(ROLE_PERMISSIONS.COMPANY_ADMIN)).toEqual(new Set(orgPermissions));
    expect(ROLE_PERMISSIONS.COMPANY_ADMIN).toHaveLength(orgPermissions.length);
    expect(ROLE_PERMISSIONS.COMPANY_ADMIN).not.toContain(PERMISSIONS.PLATFORM_MANAGE);

    expect(ROLE_PERMISSIONS.HR_MANAGER).toContain(PERMISSIONS.USER_READ);
    expect(ROLE_PERMISSIONS.HR_MANAGER).toContain(PERMISSIONS.SUBSCRIPTION_READ);
    expect(ROLE_PERMISSIONS.HR_MANAGER).not.toContain(PERMISSIONS.USER_MANAGE);
    expect(ROLE_PERMISSIONS.HR_MANAGER).not.toContain(PERMISSIONS.BILLING_MANAGE);
    expect(ROLE_PERMISSIONS.DEPARTMENT_MANAGER).not.toContain(PERMISSIONS.USER_READ);
    expect(ROLE_PERMISSIONS.EMPLOYEE).toContain(PERMISSIONS.PAYROLL_SELF);
    expect(ROLE_PERMISSIONS.EMPLOYEE).not.toContain(PERMISSIONS.EMPLOYEE_READ);
  });

  it("groups permissions by resource group in catalog order", () => {
    const employeeGroups = getRolePermissionGroups("EMPLOYEE");
    expect(employeeGroups.map((group) => group.key)).toEqual([
      "organization",
      "people",
      "time",
      "work",
      "insights",
    ]);
    expect(employeeGroups[0]?.entries.map((entry) => entry.permission)).toEqual([
      PERMISSIONS.ORG_READ,
      PERMISSIONS.SETTINGS_READ,
    ]);
    const platformEntries = getRolePermissionEntries("PLATFORM_OWNER");
    expect(platformEntries).toHaveLength(1);
    expect(platformEntries[0]?.group).toBe("platform");
    expect(getRolePermissionGroups("PLATFORM_OWNER")).toHaveLength(1);
  });
});

describe("settings schemas", () => {
  const inviteSchema = createInviteUserSchema(t);
  const editSchema = createEditUserSchema(t);

  it("accepts valid invite and edit values", () => {
    expect(
      inviteSchema.safeParse({
        name: "  Bob Smith  ",
        email: "  bob@company.com  ",
        role: "EMPLOYEE",
      }).success,
    ).toBe(true);
    expect(
      inviteSchema.safeParse({
        name: "A".repeat(SETTINGS_USER_NAME_MAX_LENGTH),
        email: "admin@company.com",
        role: "COMPANY_ADMIN",
      }).success,
    ).toBe(true);
    expect(
      editSchema.safeParse({
        name: "Bob Smith",
        role: "HR_MANAGER",
        isActive: false,
      }).success,
    ).toBe(true);
  });

  it("rejects invalid invite fields with localized messages", () => {
    const missing = inviteSchema.safeParse({ name: "  ", email: "", role: "EMPLOYEE" });
    expect(missing.success).toBe(false);
    if (!missing.success) {
      const firstFor = (field: string) =>
        missing.error.issues.find((issue) => issue.path[0] === field)?.message;
      expect(firstFor("name")).toBe(enMessages.settings.validation.nameRequired);
      expect(firstFor("email")).toBe(enMessages.settings.validation.emailRequired);
    }

    const shortName = inviteSchema.safeParse({
      name: "A",
      email: "a@b.com",
      role: "EMPLOYEE",
    });
    expect(shortName.success).toBe(false);
    if (!shortName.success) {
      expect(shortName.error.issues[0]?.message).toBe(
        enMessages.settings.validation.nameTooShort,
      );
    }

    const invalid = inviteSchema.safeParse({
      name: "A".repeat(SETTINGS_USER_NAME_MAX_LENGTH + 1),
      email: "not-an-email",
      role: "PLATFORM_OWNER",
    });
    expect(invalid.success).toBe(false);
    if (!invalid.success) {
      const fields = Object.fromEntries(
        invalid.error.issues.map((issue) => [issue.path[0], issue.message]),
      );
      expect(fields.name).toBe(enMessages.settings.validation.nameTooLong);
      expect(fields.email).toBe(enMessages.settings.validation.emailInvalid);
      expect(fields.role).toBe(enMessages.settings.validation.roleInvalid);
    }
  });

  it("validates edit schema role and active flag", () => {
    const invalidRole = editSchema.safeParse({
      name: "Bob Smith",
      role: "PLATFORM_OWNER",
      isActive: true,
    });
    expect(invalidRole.success).toBe(false);
    const missingActive = editSchema.safeParse({
      name: "Bob Smith",
      role: "EMPLOYEE",
    });
    expect(missingActive.success).toBe(false);
    const longEmail = inviteSchema.safeParse({
      name: "Bob Smith",
      email: `${"a".repeat(SETTINGS_USER_EMAIL_MAX_LENGTH)}@example.com`,
      role: "EMPLOYEE",
    });
    expect(longEmail.success).toBe(false);
  });
});

describe("settings utils", () => {
  it("builds user list queries matching the backend contract", () => {
    expect(
      buildUsersListQuery({
        page: 2,
        search: "  jane  ",
        roleFilter: "HR_MANAGER",
        statusFilter: "active",
        sortBy: "email",
        sortOrder: "asc",
      }),
    ).toEqual({
      page: 2,
      limit: 20,
      search: "jane",
      role: "HR_MANAGER",
      isActive: true,
      sortBy: "email",
      sortOrder: "asc",
    });

    expect(
      buildUsersListQuery({
        page: 1,
        search: "   ",
        roleFilter: "all",
        statusFilter: "inactive",
        sortBy: "createdAt",
        sortOrder: "desc",
      }),
    ).toEqual({
      page: 1,
      limit: 20,
      isActive: false,
      sortBy: "createdAt",
      sortOrder: "desc",
    });

    expect(
      buildUsersListQuery({
        page: 3,
        search: "",
        roleFilter: "all",
        statusFilter: "all",
        sortBy: "name",
        sortOrder: "asc",
      }),
    ).toEqual({
      page: 3,
      limit: 20,
      sortBy: "name",
      sortOrder: "asc",
    });
  });

  it("builds trimmed invite and update payloads", () => {
    expect(
      buildInviteUserInput({
        name: "  Bob Smith  ",
        email: "  BOB@Company.com ",
        role: "DEPARTMENT_MANAGER",
      }),
    ).toEqual({
      name: "Bob Smith",
      email: "bob@company.com",
      role: "DEPARTMENT_MANAGER",
    });

    expect(
      buildUpdateUserInput(
        { name: "  Ayesha Rahman ", role: "HR_MANAGER", isActive: false },
        true,
      ),
    ).toEqual({ name: "Ayesha Rahman" });

    expect(
      buildUpdateUserInput(
        { name: "  Bob Smith ", role: "HR_MANAGER", isActive: false },
        false,
      ),
    ).toEqual({ name: "Bob Smith", role: "HR_MANAGER", isActive: false });
  });

  it("maps user records into editable values", () => {
    expect(userToEditFormValues(recordFixture)).toEqual({
      name: "Ayesha Rahman",
      role: "HR_MANAGER",
      isActive: false,
    });
    expect(userToEditFormValues({ ...recordFixture, role: "PLATFORM_OWNER" })).toEqual({
      name: "Ayesha Rahman",
      role: "EMPLOYEE",
      isActive: false,
    });
  });

  it("falls back to a localized device label when user agent is empty", () => {
    expect(resolveSessionDevice(null, "Unknown device")).toBe("Unknown device");
    expect(resolveSessionDevice("   ", "Unknown device")).toBe("Unknown device");
    expect(resolveSessionDevice("  Chrome 120  ", "Unknown device")).toBe(
      "Chrome 120",
    );
  });
});

describe("settings errors", () => {
  it("maps settings API codes to localized messages", () => {
    const selfError = new ApiError({
      status: 409,
      code: "USER_SELF_MODIFICATION",
      message: "Backend message",
    });
    expect(resolveSettingsError(selfError, t)).toBe(
      enMessages.settings.errors.codes.USER_SELF_MODIFICATION,
    );
    expect(resolveSettingsError(selfError, tBn)).toBe(
      bnMessages.settings.errors.codes.USER_SELF_MODIFICATION,
    );
    expect(resolveSettingsError(selfError, tHi)).toBe(
      hiMessages.settings.errors.codes.USER_SELF_MODIFICATION,
    );

    for (const code of [
      "USER_EMAIL_TAKEN",
      "USER_NOT_FOUND",
      "USER_LAST_ADMIN",
      "SESSION_NOT_FOUND",
      "PLAN_LIMIT_REACHED",
      "FORBIDDEN",
    ] as const) {
      const error = new ApiError({ status: 400, code, message: "raw" });
      expect(resolveSettingsError(error, t)).toBe(
        enMessages.settings.errors.codes[code],
      );
    }
  });

  it("falls back to backend messages and network/generic errors", () => {
    expect(
      resolveSettingsError(
        new ApiError({ status: 400, code: "UNKNOWN_CODE", message: "Backend detail" }),
        t,
      ),
    ).toBe("Backend detail");
    expect(resolveSettingsError(new NetworkError(), t)).toBe(
      enMessages.settings.errors.network,
    );
    expect(resolveSettingsError(new NetworkError(), tBn)).toBe(
      bnMessages.settings.errors.network,
    );
    expect(resolveSettingsError(new Error("boom"), t)).toBe(
      enMessages.settings.errors.generic,
    );
  });
});

describe("users API", () => {
  const fetchMock = vi.fn<typeof fetch>();

  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  it("parses the deactivated user returned by DELETE /users/:id", async () => {
    vi.stubGlobal("fetch", fetchMock);
    const deactivated = { ...userFixture, id: "user-2", isActive: false };
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          statusCode: 200,
          message: "User deactivated",
          data: deactivated,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    await expect(deactivateUser("user-2")).resolves.toEqual(deactivated);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(String(url)).toMatch(/\/api\/v1\/users\/user-2$/);
    expect(init?.method).toBe("DELETE");
    expect(init?.credentials).toBe("include");
  });
});
