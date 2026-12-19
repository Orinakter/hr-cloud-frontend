import { describe, expect, it } from "vitest";
import en from "../../messages/en.json";
import bn from "../../messages/bn.json";
import hi from "../../messages/hi.json";

type Catalog = Record<string, unknown>;

function flattenKeys(value: Catalog, prefix = ""): string[] {
  return Object.entries(value)
    .flatMap(([key, child]) => {
      const path = prefix ? `${prefix}.${key}` : key;
      if (child && typeof child === "object" && !Array.isArray(child)) {
        return flattenKeys(child as Catalog, path);
      }
      return [path];
    })
    .sort();
}

function flattenEntries(value: Catalog, prefix = ""): Array<[string, string]> {
  return Object.entries(value).flatMap(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (child && typeof child === "object" && !Array.isArray(child)) {
      return flattenEntries(child as Catalog, path);
    }
    return [[path, String(child)] as [string, string]];
  });
}

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{([a-zA-Z0-9_]+)\}/g)].map((match) => match[1] ?? "").sort();
}

const catalogs = { en, bn, hi };

describe("message catalogs", () => {
  const enKeys = flattenKeys(en);

  it.each(["bn", "hi"] as const)("%s has exactly the same keys as en", (locale) => {
    expect(flattenKeys(catalogs[locale])).toEqual(enKeys);
  });

  it.each(["bn", "hi"] as const)("%s preserves interpolation placeholders", (locale) => {
    const base = new Map(flattenEntries(en));
    const localized = new Map(flattenEntries(catalogs[locale]));

    for (const [key, english] of base) {
      const translated = localized.get(key) ?? "";
      expect(placeholders(translated), `placeholders differ for ${key}`).toEqual(
        placeholders(english),
      );
    }
  });

  it("contains no empty translation values", () => {
    for (const [locale, catalog] of Object.entries(catalogs)) {
      for (const [key, value] of flattenEntries(catalog)) {
        expect(value.trim().length, `${locale}:${key} is empty`).toBeGreaterThan(0);
      }
    }
  });
});
