import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/utils/env";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/*/dashboard", "/*/onboarding", "/*/settings"],
      },
    ],
    sitemap: `${getSiteUrl()}/sitemap.xml`,
  };
}
