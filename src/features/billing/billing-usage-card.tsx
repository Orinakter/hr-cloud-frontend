"use client";

import { BarChart3, HardDrive, ShieldCheck, Users, type LucideIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { formatBytes, formatNumber, formatRate } from "@/lib/utils/format";
import type { SubscriptionOverview } from "@/types/api";
import {
  computeStorageLimitBytes,
  computeStorageUsagePercent,
  computeUsagePercent,
  resolveUsageTone,
} from "./billing-config";

interface BillingUsageCardProps {
  overview: SubscriptionOverview;
}

interface UsageMeter {
  key: "employees" | "adminSeats" | "storage";
  icon: LucideIcon;
  percent: number | null;
  usageText: string;
  remainingText: string | null;
}

export function BillingUsageCard({ overview }: BillingUsageCardProps) {
  const t = useTranslations("subscription");
  const locale = useLocale();

  const employees = overview.usage.employees;
  const adminSeats = overview.usage.adminSeats;
  const storage = overview.usage.storage;

  const storageLimitBytes = computeStorageLimitBytes(storage.limitBytes, storage.limitMb);
  const storageRemainingBytes =
    storage.remainingBytes ??
    (storageLimitBytes !== null ? storageLimitBytes - storage.usedBytes : null);

  const meters: UsageMeter[] = [
    {
      key: "employees",
      icon: Users,
      percent: computeUsagePercent(employees.current, employees.limit),
      usageText:
        employees.limit === null
          ? t("usage.ofUnlimited", { current: formatNumber(employees.current, locale) })
          : t("usage.of", {
              current: formatNumber(employees.current, locale),
              limit: formatNumber(employees.limit, locale),
            }),
      remainingText:
        employees.remaining === null
          ? null
          : employees.remaining >= 0
            ? t("usage.remaining", {
                remaining: formatNumber(employees.remaining, locale),
              })
            : t("usage.overLimit"),
    },
    {
      key: "adminSeats",
      icon: ShieldCheck,
      percent: computeUsagePercent(adminSeats.current, adminSeats.limit),
      usageText:
        adminSeats.limit === null
          ? t("usage.ofUnlimited", { current: formatNumber(adminSeats.current, locale) })
          : t("usage.of", {
              current: formatNumber(adminSeats.current, locale),
              limit: formatNumber(adminSeats.limit, locale),
            }),
      remainingText:
        adminSeats.remaining === null
          ? null
          : adminSeats.remaining >= 0
            ? t("usage.remaining", {
                remaining: formatNumber(adminSeats.remaining, locale),
              })
            : t("usage.overLimit"),
    },
    {
      key: "storage",
      icon: HardDrive,
      percent: computeStorageUsagePercent(
        storage.usedBytes,
        storage.limitBytes,
        storage.limitMb,
      ),
      usageText:
        storageLimitBytes === null
          ? t("usage.ofUnlimited", { current: formatBytes(storage.usedBytes, locale) })
          : t("usage.of", {
              current: formatBytes(storage.usedBytes, locale),
              limit: formatBytes(storageLimitBytes, locale),
            }),
      remainingText:
        storageRemainingBytes === null
          ? null
          : storageRemainingBytes >= 0
            ? t("usage.remaining", {
                remaining: formatBytes(storageRemainingBytes, locale),
              })
            : t("usage.overLimit"),
    },
  ];

  return (
    <Card>
      <CardContent className="space-y-5 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-teal/12 text-brand-teal-ink dark:bg-brand-teal/20"
          >
            <BarChart3 className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold tracking-tight text-foreground">
              {t("usage.title")}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {t("usage.description")}
            </p>
          </div>
        </div>

        <ul className="grid gap-4 md:grid-cols-3">
          {meters.map((meter) => {
            const Icon = meter.icon;
            const label = t(`usage.${meter.key}.label`);
            const tone = resolveUsageTone(meter.percent);
            const progressValue = meter.percent === null ? 0 : Math.min(meter.percent, 100);

            return (
              <li
                key={meter.key}
                className="flex flex-col gap-3 rounded-lg border border-border bg-surface-secondary/30 p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="flex size-8 shrink-0 items-center justify-center rounded-md bg-surface text-primary shadow-xs"
                    >
                      <Icon className="size-4" />
                    </span>
                    <h3 className="truncate text-sm font-semibold text-foreground">
                      {label}
                    </h3>
                  </div>
                  {meter.percent === null ? (
                    <Badge variant="teal" size="sm">
                      {t("usage.unlimited")}
                    </Badge>
                  ) : (
                    <span className="shrink-0 text-xs font-semibold tabular-nums text-muted-foreground">
                      {formatRate(meter.percent, locale, 0)}
                    </span>
                  )}
                </div>

                <p className="text-xs leading-relaxed text-muted-foreground">
                  {t(`usage.${meter.key}.description`)}
                </p>

                <div>
                  {meter.percent !== null ? (
                    <Progress
                      value={progressValue}
                      max={100}
                      tone={tone}
                      aria-label={t("usage.progressLabel", { label })}
                    />
                  ) : null}
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium text-foreground tabular-nums">
                      {meter.usageText}
                    </span>
                    {meter.remainingText ? (
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {meter.remainingText}
                      </span>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
