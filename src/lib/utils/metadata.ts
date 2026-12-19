import type { Metadata } from "next";
import { routing, type Locale } from "@/i18n/routing";

const OPEN_GRAPH_LOCALES: Record<Locale, string> = {
  en: "en_US",
  bn: "bn_BD",
  hi: "hi_IN",
};

interface LocalizedMetadataOptions {
  locale: Locale;
  /** Locale-independent path, e.g. `/` or `/pricing`. */
  path: string;
  title: string;
  description: string;
}

/** Builds localized canonical/hreflang alternates plus Open Graph and Twitter metadata. */
export function buildLocalizedMetadata({
  locale,
  path,
  title,
  description,
}: LocalizedMetadataOptions): Metadata {
  const suffix = path === "/" ? "" : path;
  const languages: Record<string, string> = {};
  for (const code of routing.locales) {
    languages[code] = `/${code}${suffix}`;
  }
  languages["x-default"] = `/en${suffix}`;

  return {
    title: path === "/" ? { absolute: title } : title,
    description,
    alternates: {
      canonical: `/${locale}${suffix}`,
      languages,
    },
    openGraph: {
      type: "website",
      siteName: "HR Cloud",
      title,
      description,
      url: `/${locale}${suffix}`,
      locale: OPEN_GRAPH_LOCALES[locale],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}
