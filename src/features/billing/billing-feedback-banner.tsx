"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Info, RefreshCw, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { SubscriptionOverview } from "@/types/api";
import {
  isCheckoutFeedbackConfirmed,
  type CheckoutFeedback,
} from "./billing-config";

interface BillingFeedbackBannerProps {
  feedback: CheckoutFeedback;
  overview: SubscriptionOverview | null;
  isRefreshing: boolean;
  onRefresh: () => void;
}

export function BillingFeedbackBanner({
  feedback,
  overview,
  isRefreshing,
  onRefresh,
}: BillingFeedbackBannerProps) {
  const t = useTranslations("subscription");
  const tCommon = useTranslations("common");
  const [dismissed, setDismissed] = useState(false);

  if (!feedback || dismissed) {
    return null;
  }

  const confirmed = feedback === "success" && isCheckoutFeedbackConfirmed(overview);
  const tone = feedback === "cancelled" ? "warning" : confirmed ? "success" : "info";
  const title = confirmed
    ? t("feedback.successConfirmedTitle")
    : feedback === "success"
      ? t("feedback.successPendingTitle")
      : t("feedback.cancelledTitle");
  const description = confirmed
    ? t("feedback.successConfirmedDescription")
    : feedback === "success"
      ? t("feedback.successPendingDescription")
      : t("feedback.cancelledDescription");

  return (
    <Alert tone={tone} className="pr-12">
      {tone === "success" ? (
        <CheckCircle2 aria-hidden="true" />
      ) : tone === "warning" ? (
        <AlertCircle aria-hidden="true" />
      ) : (
        <Info aria-hidden="true" />
      )}
      <div className="min-w-0 flex-1 space-y-1">
        <AlertTitle>{title}</AlertTitle>
        <AlertDescription>{description}</AlertDescription>
        {feedback === "success" && !confirmed ? (
          <div className="pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRefresh}
              disabled={isRefreshing}
              aria-busy={isRefreshing || undefined}
            >
              <RefreshCw
                className={isRefreshing ? "animate-spin" : undefined}
                aria-hidden="true"
              />
              {t("actions.refreshStatus")}
            </Button>
          </div>
        ) : null}
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="absolute right-2 top-2"
        aria-label={tCommon("close")}
        onClick={() => setDismissed(true)}
      >
        <X aria-hidden="true" />
      </Button>
    </Alert>
  );
}
