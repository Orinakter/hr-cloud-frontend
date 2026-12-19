import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { getSiteUrl } from "@/lib/utils/env";

const PUBLIC_PATHS = ["", "/features", "/pricing", "/faq", "/about", "/contact"] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const base = getSiteUrl();
  const lastModified = new Date();

  return routing.locales.flatMap((locale) =>
    PUBLIC_PATHS.map((path) => {
      const languages: Record<string, string> = {};
      for (const code of routing.locales) {
        languages[code] = `${base}/${code}${path}`;
      }
      languages["x-default"] = `${base}/en${path}`;

      return {
        url: `${base}/${locale}${path}`,
        lastModified,
        changeFrequency: path === "" ? ("weekly" as const) : ("monthly" as const),
        priority: path === "" ? 1 : path === "/pricing" ? 0.8 : 0.6,
        alternates: { languages },
      };
    }),
  );
}
