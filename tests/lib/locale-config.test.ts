import { describe, expect, it } from "vitest";
import { LOCALES } from "@/i18n/routing";
import { isLocale, resolveLocaleOrDefault } from "@/lib/i18n/config";

describe("locale config", () => {
  it("supports en, bn and hi", () => {
    expect(LOCALES).toEqual(["en", "bn", "hi"]);
  });

  it("validates locale values", () => {
    expect(isLocale("en")).toBe(true);
    expect(isLocale("bn")).toBe(true);
    expect(isLocale("hi")).toBe(true);
    expect(isLocale("fr")).toBe(false);
    expect(isLocale(null)).toBe(false);
  });

  it("falls back to English for unsupported values", () => {
    expect(resolveLocaleOrDefault("bn")).toBe("bn");
    expect(resolveLocaleOrDefault("de")).toBe("en");
    expect(resolveLocaleOrDefault(undefined)).toBe("en");
  });
});
