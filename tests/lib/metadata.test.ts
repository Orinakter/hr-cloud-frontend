import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { buildLocalizedMetadata } from "@/lib/utils/metadata";

describe("localized metadata", () => {
  it("builds canonical, hreflang alternates and open graph fields", () => {
    const metadata = buildLocalizedMetadata({
      locale: "bn",
      path: "/pricing",
      title: "মূল্য",
      description: "Compare plans",
    });

    expect(metadata.title).toBe("মূল্য");
    expect(metadata.description).toBe("Compare plans");
    expect(metadata.alternates).toEqual({
      canonical: "/bn/pricing",
      languages: {
        en: "/en/pricing",
        bn: "/bn/pricing",
        hi: "/hi/pricing",
        "x-default": "/en/pricing",
      },
    });
    expect(metadata.openGraph).toMatchObject({
      url: "/bn/pricing",
      locale: "bn_BD",
      siteName: "HR Cloud",
      title: "মূল্য",
    });
    expect(metadata.twitter).toMatchObject({ card: "summary_large_image" });
  });

  it("uses an absolute title for the home page", () => {
    const metadata = buildLocalizedMetadata({
      locale: "en",
      path: "/",
      title: "HR Cloud",
      description: "Home",
    });
    expect(metadata.title).toEqual({ absolute: "HR Cloud" });
    expect(metadata.alternates?.canonical).toBe("/en");
  });
});

describe("robots and sitemap", () => {
  it("exposes sitemap and blocks private routes", () => {
    const result = robots();
    const rules = Array.isArray(result.rules) ? result.rules : [result.rules];
    expect(result.sitemap).toMatch(/\/sitemap\.xml$/);
    expect(rules[0]?.disallow).toContain("/*/dashboard");
    expect(rules[0]?.disallow).toContain("/*/settings");
  });

  it("lists every public page for all three locales", () => {
    const entries = sitemap();
    expect(entries).toHaveLength(18);
    const urls = entries.map((entry) => entry.url);
    expect(urls).toContain("http://localhost:3000/en");
    expect(urls).toContain("http://localhost:3000/bn/pricing");
    expect(urls).toContain("http://localhost:3000/hi/contact");
    const pricing = entries.find((entry) => entry.url === "http://localhost:3000/en/pricing");
    expect(pricing?.alternates?.languages).toMatchObject({
      en: "http://localhost:3000/en/pricing",
      bn: "http://localhost:3000/bn/pricing",
      hi: "http://localhost:3000/hi/pricing",
    });
  });
});
