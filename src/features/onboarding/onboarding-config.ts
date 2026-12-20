import { INTL_LOCALES, LOCALES, type Locale } from "@/i18n/routing";
import type { DateFormat } from "@/types/api";

export const ONBOARDING_STEPS = ["profile", "settings", "plan"] as const;

export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

export const DATE_FORMATS = [
  "YYYY-MM-DD",
  "DD/MM/YYYY",
  "MM/DD/YYYY",
  "DD-MM-YYYY",
] as const satisfies readonly DateFormat[];

/** Curated ISO 4217 codes offered in the settings form (backend accepts any /^[A-Z]{3}$/). */
export const CURRENCY_CODES: readonly string[] = [
  "USD",
  "EUR",
  "GBP",
  "BDT",
  "INR",
  "AED",
  "SAR",
  "CAD",
  "AUD",
  "SGD",
  "JPY",
  "CNY",
  "MYR",
  "PKR",
  "LKR",
  "NPR",
  "ZAR",
  "CHF",
  "SEK",
  "NOK",
  "DKK",
  "BRL",
  "MXN",
  "TRY",
  "IDR",
  "PHP",
  "VND",
  "THB",
  "KRW",
  "HKD",
  "NZD",
];

/** Weekday order for working-day and week-start controls (0 = Sunday). */
export const WEEKDAYS: readonly number[] = [0, 1, 2, 3, 4, 5, 6];

export const FISCAL_MONTHS: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

const FALLBACK_TIMEZONES: readonly string[] = [
  "UTC",
  "Asia/Dhaka",
  "Asia/Kolkata",
  "Asia/Karachi",
  "Asia/Dubai",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Europe/London",
  "Europe/Berlin",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Australia/Sydney",
];

let cachedTimezones: readonly string[] | null = null;

/** IANA time zones supported by the runtime, with a curated fallback. */
export function getTimeZoneOptions(): readonly string[] {
  if (cachedTimezones) {
    return cachedTimezones;
  }
  const intl = Intl as typeof Intl & { supportedValuesOf?: (key: string) => string[] };
  let zones: string[] = [];
  try {
    zones = typeof intl.supportedValuesOf === "function" ? intl.supportedValuesOf("timeZone") : [];
  } catch {
    zones = [];
  }
  cachedTimezones = zones.length > 0 ? [...new Set([...zones, "UTC"])].sort() : FALLBACK_TIMEZONES;
  return cachedTimezones;
}

/** Validates an IANA time zone identifier using the runtime's Intl implementation. */
export function isValidTimeZone(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > 100) {
    return false;
  }
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: trimmed });
    return true;
  } catch {
    return false;
  }
}

/** Localized weekday name for day index 0 (Sunday) – 6 (Saturday). */
export function getWeekdayLabel(
  day: number,
  locale: string,
  style: "short" | "long" = "short",
): string {
  const intlLocale = INTL_LOCALES[locale as Locale] ?? INTL_LOCALES.en;
  // 2024-01-07 is a Sunday, so adding the index lands on the matching weekday.
  const date = new Date(2024, 0, 7 + day);
  return new Intl.DateTimeFormat(intlLocale, { weekday: style }).format(date);
}

/** Localized currency label such as `USD — US Dollar`; falls back to the code. */
export function getCurrencyLabel(code: string, locale: string): string {
  const intlLocale = INTL_LOCALES[locale as Locale] ?? INTL_LOCALES.en;
  try {
    const displayNames = new Intl.DisplayNames([intlLocale], { type: "currency" });
    const name = displayNames.of(code);
    return name && name !== code ? `${code} — ${name}` : code;
  } catch {
    return code;
  }
}

/** Localized full month name for month 1–12. */
export function getMonthLabel(month: number, locale: string): string {
  const intlLocale = INTL_LOCALES[locale as Locale] ?? INTL_LOCALES.en;
  const date = new Date(2024, Math.max(0, month - 1), 1);
  return new Intl.DateTimeFormat(intlLocale, { month: "long" }).format(date);
}

/** Formats a date using the organization date-format setting. */
export function formatWithDatePattern(date: Date, pattern: DateFormat): string {
  const day = `${date.getDate()}`.padStart(2, "0");
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const year = `${date.getFullYear()}`;
  switch (pattern) {
    case "DD/MM/YYYY":
      return `${day}/${month}/${year}`;
    case "MM/DD/YYYY":
      return `${month}/${day}/${year}`;
    case "DD-MM-YYYY":
      return `${day}-${month}-${year}`;
    case "YYYY-MM-DD":
    default:
      return `${year}-${month}-${day}`;
  }
}

export function isOnboardingStep(value: string | null | undefined): value is OnboardingStep {
  return typeof value === "string" && (ONBOARDING_STEPS as readonly string[]).includes(value);
}

export function isSupportedLocaleValue(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

export function isDateFormatValue(value: string): value is DateFormat {
  return (DATE_FORMATS as readonly string[]).includes(value);
}
