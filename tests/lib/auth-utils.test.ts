import { describe, expect, it } from "vitest";
import {
  buildLocalizedRedirectPath,
  buildOnboardingPath,
  normalizeEmail,
  normalizePlanCode,
  resolveOAuthRedirectTarget,
  resolvePostLoginPath,
} from "@/features/auth/auth-utils";
import {
  isDuplicateEmailError,
  resolveAuthError,
  resolveOAuthCodeMessage,
} from "@/features/auth/auth-errors";
import { getPasswordStrength } from "@/features/auth/password-strength";
import { ApiError, NetworkError } from "@/lib/api/errors";

describe("resolvePostLoginPath", () => {
  it("returns safe internal paths after stripping locale prefixes", () => {
    expect(resolvePostLoginPath("/en/dashboard")).toBe("/dashboard");
    expect(resolvePostLoginPath("/bn/employees/42?tab=documents")).toBe(
      "/employees/42?tab=documents",
    );
    expect(resolvePostLoginPath("/hi/settings")).toBe("/settings");
    expect(resolvePostLoginPath("/dashboard")).toBe("/dashboard");
    expect(resolvePostLoginPath("/en")).toBe("/");
  });

  it("rejects external, protocol-relative, control-character and auth-loop paths", () => {
    expect(resolvePostLoginPath("https://evil.example.com")).toBe("/dashboard");
    expect(resolvePostLoginPath("//evil.example.com")).toBe("/dashboard");
    expect(resolvePostLoginPath("/\\evil.example.com")).toBe("/dashboard");
    expect(resolvePostLoginPath("/en//evil.example.com")).toBe("/dashboard");
    expect(resolvePostLoginPath("/dashboard\r\nLocation: x")).toBe("/dashboard");
    expect(resolvePostLoginPath("/en/login?next=/en/dashboard")).toBe("/dashboard");
    expect(resolvePostLoginPath("/register")).toBe("/dashboard");
    expect(resolvePostLoginPath("/forgot-password")).toBe("/dashboard");
    expect(resolvePostLoginPath("")).toBe("/dashboard");
    expect(resolvePostLoginPath(undefined)).toBe("/dashboard");
    expect(resolvePostLoginPath(null)).toBe("/dashboard");
  });

  it("supports a custom fallback", () => {
    expect(resolvePostLoginPath("javascript:alert(1)", "/home")).toBe("/home");
  });
});

describe("OAuth redirect helpers", () => {
  it("builds locale-prefixed redirect targets for the backend", () => {
    expect(buildLocalizedRedirectPath("bn", "/dashboard")).toBe("/bn/dashboard");
    expect(buildLocalizedRedirectPath("hi", "/")).toBe("/hi");
    expect(resolveOAuthRedirectTarget("en", "/en/leave?tab=requests")).toBe(
      "/en/leave?tab=requests",
    );
    expect(resolveOAuthRedirectTarget("en", "https://evil.example.com")).toBe(
      "/en/dashboard",
    );
  });

  it("normalizes emails for the login payload", () => {
    expect(normalizeEmail("  Alice@Example.COM ")).toBe("alice@example.com");
  });

  it("builds onboarding paths only from valid plan codes", () => {
    expect(normalizePlanCode(" growth ")).toBe("GROWTH");
    expect(normalizePlanCode("enterprise")).toBe("ENTERPRISE");
    expect(normalizePlanCode("bad code!")).toBeNull();
    expect(normalizePlanCode(undefined)).toBeNull();
    expect(buildOnboardingPath("growth")).toBe("/onboarding?plan=GROWTH");
    expect(buildOnboardingPath("")).toBe("/onboarding");
    expect(buildOnboardingPath("<script>")).toBe("/onboarding");
  });
});

describe("auth error helpers", () => {
  const options = {
    translateCode: (code: string) =>
      code === "AUTH_INVALID_CREDENTIALS" ? "Localized invalid credentials" : undefined,
    networkMessage: "Localized network",
    fallbackMessage: "Localized fallback",
  };

  it("uses localized copy for known API codes", () => {
    const error = new ApiError({
      status: 401,
      code: "AUTH_INVALID_CREDENTIALS",
      message: "Invalid email or password",
    });
    expect(resolveAuthError(error, options)).toBe("Localized invalid credentials");
  });

  it("falls back to the backend message for unknown API codes", () => {
    const error = new ApiError({
      status: 423,
      code: "SOMETHING_NEW",
      message: "Server explanation",
    });
    expect(resolveAuthError(error, options)).toBe("Server explanation");
  });

  it("maps network failures and unknown errors", () => {
    expect(resolveAuthError(new NetworkError(), options)).toBe("Localized network");
    expect(resolveAuthError(new Error("boom"), options)).toBe("Localized fallback");
  });

  it("checks password constraints and classifies duplicates", () => {
    expect(getPasswordStrength("")).toEqual({ score: 0, level: null });
    expect(getPasswordStrength("abc")).toEqual({ score: 1, level: "weak" });
    expect(getPasswordStrength("abcdefg1")).toEqual({ score: 2, level: "fair" });
    expect(getPasswordStrength("Abcdefg1")).toEqual({ score: 3, level: "good" });
    expect(getPasswordStrength("Abcdefg1!longer")).toEqual({ score: 4, level: "strong" });

    const duplicate = new ApiError({
      status: 409,
      code: "EMAIL_ALREADY_REGISTERED",
      message: "exists",
    });
    expect(isDuplicateEmailError(duplicate)).toBe(true);
    expect(isDuplicateEmailError(new NetworkError())).toBe(false);
    expect(
      isDuplicateEmailError(
        new ApiError({ status: 400, code: "VALIDATION_ERROR", message: "bad" }),
      ),
    ).toBe(false);
  });

  it("resolves OAuth codes with a localized fallback", () => {
    const translateCode = (code: string) =>
      code === "GOOGLE_ACCOUNT_CONFLICT" ? "Conflict copy" : undefined;
    expect(resolveOAuthCodeMessage("GOOGLE_ACCOUNT_CONFLICT", translateCode, "Fallback")).toBe(
      "Conflict copy",
    );
    expect(resolveOAuthCodeMessage("UNKNOWN", translateCode, "Fallback")).toBe("Fallback");
    expect(resolveOAuthCodeMessage(null, translateCode, "Fallback")).toBe("Fallback");
  });
});
