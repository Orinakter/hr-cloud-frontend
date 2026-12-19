import { defineRouting } from "next-intl/routing";

export const LOCALES = ["en", "bn", "hi"] as const;

export type Locale = (typeof LOCALES)[number];

export const LOCALE_LABELS: Record<Locale, string> = {
  en: "English",
  bn: "বাংলা",
  hi: "हिन्दी",
};

export const LOCALE_SHORT_LABELS: Record<Locale, string> = {
  en: "EN",
  bn: "বাং",
  hi: "हिं",
};

export const INTL_LOCALES: Record<Locale, string> = {
  en: "en-US",
  bn: "bn-BD",
  hi: "hi-IN",
};

export const routing = defineRouting({
  locales: LOCALES,
  defaultLocale: "en",
  localePrefix: "always",
});
