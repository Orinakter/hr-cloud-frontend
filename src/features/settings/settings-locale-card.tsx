"use client";

import { useState } from "react";
import { Languages, Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FormField } from "@/components/shared/form-field";
import { usePathname, useRouter } from "@/i18n/navigation";
import { isLocale } from "@/lib/i18n/config";
import { LOCALE_LABELS, LOCALES } from "@/i18n/routing";
import { useAuth } from "@/lib/auth/auth-context";
import { resolveSettingsError } from "./settings-errors";

export function SettingsLocaleCard() {
  const t = useTranslations("settings");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const { updateLocale } = useAuth();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLocaleChange(next: string) {
    if (!isLocale(next) || next === locale) {
      return;
    }
    setIsPending(true);
    setError(null);
    try {
      await updateLocale(next);
      document.cookie = `NEXT_LOCALE=${next}; path=/; max-age=31536000; samesite=lax`;
      toast.success(t("profile.locale.updated"));
      router.replace(pathname, { locale: next });
    } catch (caught) {
      setError(resolveSettingsError(caught, t));
    } finally {
      setIsPending(false);
    }
  }

  return (
    <Card>
      <CardContent className="space-y-5 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary"
          >
            <Languages className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold tracking-tight text-foreground">
              {t("profile.locale.title")}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {t("profile.locale.description")}
            </p>
          </div>
        </div>

        {error ? (
          <Alert tone="danger">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        <FormField
          htmlFor="settings-profile-locale"
          label={t("profile.locale.label")}
          hint={t("profile.locale.hint")}
        >
          <Select value={locale} onValueChange={(value) => void handleLocaleChange(value)}>
            <SelectTrigger
              id="settings-profile-locale"
              aria-label={t("profile.locale.label")}
              disabled={isPending}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LOCALES.map((option) => (
                <SelectItem key={option} value={option} lang={option}>
                  {LOCALE_LABELS[option]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>

        {isPending ? (
          <p
            role="status"
            className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground"
          >
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            {t("profile.locale.saving")}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
