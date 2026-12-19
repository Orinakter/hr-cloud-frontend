"use client";

import { Languages } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { usePathname, useRouter } from "@/i18n/navigation";
import { INTL_LOCALES, LOCALE_LABELS, LOCALES, type Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils/cn";

interface LocaleSwitcherProps {
  className?: string;
  /** Called with the new locale after navigation is requested (e.g. backend sync). */
  onLocaleChange?: (locale: Locale) => void;
  compact?: boolean;
}

export function LocaleSwitcher({ className, onLocaleChange, compact = false }: LocaleSwitcherProps) {
  const t = useTranslations("common.language");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();

  function handleChange(next: string) {
    if (!(LOCALES as readonly string[]).includes(next) || next === locale) {
      return;
    }
    const target = next as Locale;
    document.cookie = `NEXT_LOCALE=${target}; path=/; max-age=31536000; samesite=lax`;
    onLocaleChange?.(target);
    router.replace(pathname, { locale: target });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size={compact ? "icon" : "sm"}
          aria-label={t("switchLanguage")}
          className={cn("text-muted-foreground hover:text-foreground", !compact && "gap-1.5", className)}
        >
          <Languages className="size-4" aria-hidden="true" />
          {!compact ? (
            <span className="text-xs font-semibold uppercase tracking-wide" aria-hidden="true">
              {INTL_LOCALES[locale as Locale]?.split("-")[0] ?? locale}
            </span>
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuLabel>{t("label")}</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={locale} onValueChange={handleChange}>
          {LOCALES.map((option) => (
            <DropdownMenuRadioItem key={option} value={option} lang={option}>
              {LOCALE_LABELS[option]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
