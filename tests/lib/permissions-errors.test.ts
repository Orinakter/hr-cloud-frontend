import { describe, expect, it } from "vitest";
import { PERMISSIONS, can, canAll, canAny } from "@/lib/auth/permissions";
import {
  ApiError,
  NetworkError,
  getErrorMessage,
  getFeatureUnavailableDetails,
  isFeatureUnavailableError,
} from "@/lib/api/errors";

describe("permissions", () => {
  const perms = [PERMISSIONS.EMPLOYEE_READ, PERMISSIONS.LEAVE_APPLY];

  it("checks a single permission", () => {
    expect(can(perms, PERMISSIONS.EMPLOYEE_READ)).toBe(true);
    expect(can(perms, PERMISSIONS.PAYROLL_MANAGE)).toBe(false);
  });

  it("checks any/all permissions", () => {
    expect(canAny(perms, [PERMISSIONS.PAYROLL_MANAGE, PERMISSIONS.LEAVE_APPLY])).toBe(true);
    expect(canAny(perms, [PERMISSIONS.PAYROLL_MANAGE])).toBe(false);
    expect(canAll(perms, [PERMISSIONS.EMPLOYEE_READ, PERMISSIONS.LEAVE_APPLY])).toBe(true);
    expect(canAll(perms, [PERMISSIONS.EMPLOYEE_READ, PERMISSIONS.PAYROLL_MANAGE])).toBe(false);
  });
});

describe("error helpers", () => {
  it("detects feature-unavailable errors and extracts details", () => {
    const error = new ApiError({
      status: 403,
      code: "FEATURE_NOT_AVAILABLE",
      message: "Upgrade required",
      errors: { feature: "payroll", planCode: "FREE" },
    });
    expect(isFeatureUnavailableError(error)).toBe(true);
    expect(getFeatureUnavailableDetails(error)).toEqual({ feature: "payroll", planCode: "FREE" });
  });

  it("localizes known codes and falls back to backend message", () => {
    const error = new ApiError({ status: 409, code: "EMAIL_EXISTS", message: "Email taken" });
    expect(getErrorMessage(error, (code) => (code === "EMAIL_EXISTS" ? "Localized" : undefined))).toBe(
      "Localized",
    );
    expect(getErrorMessage(error, () => undefined)).toBe("Email taken");
  });

  it("returns message for network and unknown errors", () => {
    expect(getErrorMessage(new NetworkError())).toContain("Network request failed");
    expect(getErrorMessage(new Error("boom"))).toBe("boom");
  });
});
