"use client";

import { HardDrive } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { formatBytes } from "@/lib/utils/format";

export function DocumentsStorageCard() {
  const t = useTranslations("documents");
  const locale = useLocale();
  const { overview } = useSubscription();

  if (!overview) {
    return null;
  }

  const storage = overview.usage.storage;
  const limited = storage.limitBytes !== null;
  const limitBytes = storage.limitBytes ?? 0;
  const percent =
    limited && limitBytes > 0
      ? Math.min(100, Math.round((storage.usedBytes / limitBytes) * 100))
      : 0;
  const limitReached =
    limited && (limitBytes <= 0 ? storage.usedBytes >= 0 : storage.usedBytes >= limitBytes);
  const nearLimit = limited && !limitReached && percent >= 90;
  const tone = limitReached ? "danger" : nearLimit ? "warning" : "teal";

  return (
    <Card>
      <CardContent className="space-y-4 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary"
          >
            <HardDrive className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold tracking-tight text-foreground">
              {t("storage.title")}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {t("storage.description")}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-sm font-semibold tabular-nums text-foreground">
            {limited
              ? t("storage.used", {
                  used: formatBytes(storage.usedBytes, locale),
                  limit: formatBytes(storage.limitBytes, locale),
                })
              : t("storage.usedOnly", {
                  used: formatBytes(storage.usedBytes, locale),
                })}
          </p>
          <p className="text-xs font-medium tabular-nums text-muted-foreground">
            {limited
              ? storage.remainingBytes !== null
                ? t("storage.remaining", {
                    remaining: formatBytes(
                      Math.max(0, storage.remainingBytes),
                      locale,
                    ),
                  })
                : null
              : t("storage.noLimit")}
          </p>
        </div>

        {limited ? (
          <Progress
            value={percent}
            tone={tone}
            aria-label={t("storage.title")}
          />
        ) : null}

        {limitReached ? (
          <Alert tone="danger">
            <AlertDescription>{t("storage.limitReached")}</AlertDescription>
          </Alert>
        ) : nearLimit ? (
          <Alert tone="warning">
            <AlertDescription>{t("storage.nearLimit")}</AlertDescription>
          </Alert>
        ) : null}
      </CardContent>
    </Card>
  );
}
