import { DEFAULT_LOCALE, INTL_LOCALES, isLocale, type Locale } from "@/lib/i18n/config";

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_ONLY_PATTERN = /^(\d{2}):(\d{2})(?::(\d{2}))?$/;

function resolveIntlLocale(locale: Locale | string): string {
  return isLocale(locale) ? INTL_LOCALES[locale] : INTL_LOCALES[DEFAULT_LOCALE];
}

/** Parses `YYYY-MM-DD` as a local calendar date (no UTC offset shift). */
export function parseDateValue(value: string | Date): Date {
  if (value instanceof Date) {
    return value;
  }
  const dateOnly = DATE_ONLY_PATTERN.exec(value);
  if (dateOnly) {
    const [, year, month, day] = dateOnly;
    return new Date(Number(year), Number(month) - 1, Number(day));
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    // Fall back to invalid Date, callers check with Number.isNaN via helpers.
    return parsed;
  }
  return parsed;
}

export function isValidDateValue(value: string | Date | null | undefined): boolean {
  if (value === null || value === undefined || value === "") {
    return false;
  }
  return !Number.isNaN(parseDateValue(value).getTime());
}

export function formatNumber(
  value: number | null | undefined,
  locale: Locale | string,
  options?: Intl.NumberFormatOptions,
): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—";
  }
  return new Intl.NumberFormat(resolveIntlLocale(locale), options).format(value);
}

export function formatCompactNumber(value: number | null | undefined, locale: Locale | string): string {
  return formatNumber(value, locale, { notation: "compact", maximumFractionDigits: 1 });
}

export function formatCurrency(
  amount: number | null | undefined,
  currency: string,
  locale: Locale | string,
  options?: Intl.NumberFormatOptions,
): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return "—";
  }
  const safeCurrency = currency.length === 3 ? currency.toUpperCase() : "USD";
  try {
    return new Intl.NumberFormat(resolveIntlLocale(locale), {
      style: "currency",
      currency: safeCurrency,
      ...options,
    }).format(amount);
  } catch {
    return formatNumber(amount, locale, options);
  }
}

/** Formats integer minor units (cents) as localized currency. */
export function formatCents(
  cents: number | null | undefined,
  currency: string,
  locale: Locale | string,
  options?: Intl.NumberFormatOptions,
): string {
  if (cents === null || cents === undefined || Number.isNaN(cents)) {
    return "—";
  }
  return formatCurrency(cents / 100, currency, locale, options);
}

export function formatPercent(
  value: number | null | undefined,
  locale: Locale | string,
  options?: Intl.NumberFormatOptions,
): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—";
  }
  return new Intl.NumberFormat(resolveIntlLocale(locale), {
    style: "percent",
    maximumFractionDigits: 1,
    ...options,
  }).format(value);
}

/** Formats a numeric percentage value already expressed in 0–100 units (e.g. 87.5 → 87.5%). */
export function formatRate(
  value: number | null | undefined,
  locale: Locale | string,
  fractionDigits = 1,
): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—";
  }
  return new Intl.NumberFormat(resolveIntlLocale(locale), {
    style: "decimal",
    maximumFractionDigits: fractionDigits,
    minimumFractionDigits: 0,
  }).format(value) + "%";
}

export function formatDate(
  value: string | Date | null | undefined,
  locale: Locale | string,
  options?: Intl.DateTimeFormatOptions,
): string {
  if (value === null || value === undefined || value === "") {
    return "—";
  }
  const date = parseDateValue(value);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  const isDateOnly = typeof value === "string" && DATE_ONLY_PATTERN.test(value);
  const resolvedOptions: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "short",
    day: "numeric",
    ...(isDateOnly ? {} : { hour: "2-digit", minute: "2-digit" }),
    ...options,
  };
  return new Intl.DateTimeFormat(resolveIntlLocale(locale), resolvedOptions).format(date);
}

export function formatDateOnly(
  value: string | Date | null | undefined,
  locale: Locale | string,
  options?: Intl.DateTimeFormatOptions,
): string {
  if (value === null || value === undefined || value === "") {
    return "—";
  }
  const date = parseDateValue(value);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  return new Intl.DateTimeFormat(resolveIntlLocale(locale), {
    year: "numeric",
    month: "short",
    day: "numeric",
    ...options,
  }).format(date);
}

export function formatDateTime(
  value: string | Date | null | undefined,
  locale: Locale | string,
  options?: Intl.DateTimeFormatOptions,
): string {
  if (value === null || value === undefined || value === "") {
    return "—";
  }
  const date = parseDateValue(value);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  return new Intl.DateTimeFormat(resolveIntlLocale(locale), {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    ...options,
  }).format(date);
}

export function formatMonthYear(
  year: number,
  month: number,
  locale: Locale | string,
  options?: Intl.DateTimeFormatOptions,
): string {
  const date = new Date(year, Math.max(0, month - 1), 1);
  return new Intl.DateTimeFormat(resolveIntlLocale(locale), {
    month: "short",
    year: "numeric",
    ...options,
  }).format(date);
}

export function formatMonthShort(month: number, locale: Locale | string): string {
  const date = new Date(2024, Math.max(0, month - 1), 1);
  return new Intl.DateTimeFormat(resolveIntlLocale(locale), { month: "short" }).format(date);
}

export function formatTime(
  value: string | Date | null | undefined,
  locale: Locale | string,
): string {
  if (value === null || value === undefined || value === "") {
    return "—";
  }
  if (typeof value === "string") {
    const timeOnly = TIME_ONLY_PATTERN.exec(value);
    if (timeOnly) {
      const [, hours, minutes] = timeOnly;
      const date = new Date(2024, 0, 1, Number(hours), Number(minutes));
      return new Intl.DateTimeFormat(resolveIntlLocale(locale), {
        hour: "2-digit",
        minute: "2-digit",
      }).format(date);
    }
  }
  const date = parseDateValue(value);
  if (Number.isNaN(date.getTime())) {
    return value as string;
  }
  return new Intl.DateTimeFormat(resolveIntlLocale(locale), {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatBytes(bytes: number | null | undefined, locale: Locale | string): string {
  if (bytes === null || bytes === undefined || Number.isNaN(bytes)) {
    return "—";
  }
  const units = ["B", "KB", "MB", "GB", "TB"];
  let size = Math.max(0, bytes);
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }
  const value = new Intl.NumberFormat(resolveIntlLocale(locale), {
    maximumFractionDigits: unitIndex === 0 ? 0 : 1,
  }).format(size);
  return `${value} ${units[unitIndex]}`;
}

/** Formats minutes as a compact duration such as `8h 15m`. */
export function formatMinutes(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined || Number.isNaN(minutes)) {
    return "—";
  }
  const safe = Math.max(0, Math.round(minutes));
  const hours = Math.floor(safe / 60);
  const rest = safe % 60;
  if (hours === 0) {
    return `${rest}m`;
  }
  if (rest === 0) {
    return `${hours}h`;
  }
  return `${hours}h ${rest}m`;
}

export function formatRelativeTime(
  value: string | Date | null | undefined,
  locale: Locale | string,
  now: Date = new Date(),
): string {
  if (value === null || value === undefined || value === "") {
    return "—";
  }
  const date = parseDateValue(value);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  const formatter = new Intl.RelativeTimeFormat(resolveIntlLocale(locale), { numeric: "auto" });
  const diffSeconds = Math.round((date.getTime() - now.getTime()) / 1000);
  const abs = Math.abs(diffSeconds);
  if (abs < 60) {
    return formatter.format(diffSeconds, "second");
  }
  const diffMinutes = Math.round(diffSeconds / 60);
  if (Math.abs(diffMinutes) < 60) {
    return formatter.format(diffMinutes, "minute");
  }
  const diffHours = Math.round(diffMinutes / 60);
  if (Math.abs(diffHours) < 24) {
    return formatter.format(diffHours, "hour");
  }
  const diffDays = Math.round(diffHours / 24);
  if (Math.abs(diffDays) < 30) {
    return formatter.format(diffDays, "day");
  }
  const diffMonths = Math.round(diffDays / 30);
  if (Math.abs(diffMonths) < 12) {
    return formatter.format(diffMonths, "month");
  }
  return formatter.format(Math.round(diffMonths / 12), "year");
}

export function formatList(
  values: string[],
  locale: Locale | string,
  options?: Intl.ListFormatOptions,
): string {
  try {
    return new Intl.ListFormat(resolveIntlLocale(locale), {
      style: "long",
      type: "conjunction",
      ...options,
    }).format(values);
  } catch {
    return values.join(", ");
  }
}

/** Returns today's date as `YYYY-MM-DD` in the local calendar. */
export function toDateInputValue(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Returns the first day of the month as `YYYY-MM-DD`. */
export function startOfMonthInputValue(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  return `${year}-${month}-01`;
}

export function addDaysInputValue(value: string, days: number): string {
  const date = parseDateValue(value);
  date.setDate(date.getDate() + days);
  return toDateInputValue(date);
}

export function diffInDays(from: string, to: string): number {
  const start = parseDateValue(from).getTime();
  const end = parseDateValue(to).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) {
    return 0;
  }
  return Math.round((end - start) / 86_400_000);
}

/** Converts a user-entered major-unit amount string (e.g. "1250.50") to integer cents. */
export function parseAmountToCents(input: string): number | null {
  const normalized = input.trim().replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }
  const [whole, fraction = ""] = normalized.split(".");
  const centsPart = `${fraction}00`.slice(0, 2);
  return Number(whole) * 100 + Number(centsPart);
}

/** Converts integer cents to a major-unit input string (e.g. 125050 → "1250.50"). */
export function centsToAmountInput(cents: number | null | undefined): string {
  if (cents === null || cents === undefined || Number.isNaN(cents)) {
    return "";
  }
  const whole = Math.floor(Math.abs(cents) / 100);
  const fraction = `${Math.abs(cents) % 100}`.padStart(2, "0");
  const sign = cents < 0 ? "-" : "";
  return `${sign}${whole}.${fraction}`;
}
