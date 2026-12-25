"use client";

import { CreditCard, Receipt, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";

export function PlatformOverview() {
  const t = useTranslations("platform");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t("overview.eyebrow")}
        title={t("title")}
        description={t("description")}
      />

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-primary-soft text-primary">
              <CreditCard className="size-5" aria-hidden="true" />
            </div>
            <CardTitle>{t("overview.plansTitle")}</CardTitle>
            <CardDescription>{t("overview.plansDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link href="/platform/plans">{t("overview.plansAction")}</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-brand-teal/12 text-brand-teal-ink dark:bg-brand-teal/20">
              <Receipt className="size-5" aria-hidden="true" />
            </div>
            <CardTitle>{t("overview.subscriptionsTitle")}</CardTitle>
            <CardDescription>{t("overview.subscriptionsDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link href="/platform/subscriptions">
                {t("overview.subscriptionsAction")}
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      <Alert tone="neutral">
        <ShieldCheck aria-hidden="true" />
        <div>
          <AlertTitle>{t("overview.noteTitle")}</AlertTitle>
          <AlertDescription>{t("overview.noteDescription")}</AlertDescription>
        </div>
      </Alert>
    </div>
  );
}
