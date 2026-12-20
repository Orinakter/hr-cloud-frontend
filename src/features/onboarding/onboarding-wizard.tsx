"use client";

import { useCallback, useSyncExternalStore, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { getOrganization } from "@/lib/api/organization";
import { isForbiddenError } from "@/lib/api/errors";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { OnboardingComplete } from "./onboarding-complete";
import {
  ONBOARDING_STEPS,
  isOnboardingStep,
  type OnboardingStep,
} from "./onboarding-config";
import { resolveOnboardingError } from "./onboarding-errors";
import { OrganizationProfileStep } from "./organization-profile-step";
import { OnboardingProgress } from "./onboarding-progress";
import {
  clearOnboardingCompleted,
  markOnboardingCompleted,
  readOnboardingCompleted,
  subscribeOnboardingCompleted,
} from "./onboarding-storage";
import { PlanStep } from "./plan-step";
import { WorkSettingsStep } from "./work-settings-step";
import type { Organization } from "@/types/api";

interface OnboardingWizardProps {
  /** Plan code captured from `/register?plan=CODE`. */
  initialPlanCode?: string | null;
  /** Optional validated starting step (`profile` | `settings` | `plan`). */
  initialStep?: string | null;
}

function stepIndex(step: OnboardingStep): number {
  return ONBOARDING_STEPS.indexOf(step);
}

function LoadingState({ label }: { label: string }) {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-6">
      <span className="sr-only">{label}</span>
      <div className="space-y-2">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-8 w-72 max-w-full" />
        <Skeleton className="h-4 w-full max-w-xl" />
      </div>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-2 w-full rounded-full" />
        <div className="grid grid-cols-3 gap-2">
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
        </div>
      </div>
      <Card className="p-5 sm:p-6">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="mt-2 h-4 w-full max-w-lg" />
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-10 w-full" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-10 w-full" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-10 w-full" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-10 w-full" />
          </div>
        </div>
        <Skeleton className="mt-6 h-10 w-40 sm:ml-auto" />
      </Card>
    </div>
  );
}

export function OnboardingWizard({ initialPlanCode, initialStep }: OnboardingWizardProps) {
  const t = useTranslations("onboarding");
  const queryClient = useQueryClient();
  const { can } = useAuth();

  const canReadOrganization = can(PERMISSIONS.ORG_READ);
  const canEditProfile = can(PERMISSIONS.ORG_UPDATE);
  const canEditSettings = can(PERMISSIONS.SETTINGS_UPDATE);
  const canCheckout = can(PERMISSIONS.BILLING_MANAGE);

  const verifiedInitialStep = isOnboardingStep(initialStep) ? initialStep : null;

  const [step, setStep] = useState<OnboardingStep | "complete">(verifiedInitialStep ?? "profile");
  const [maxReachedIndex, setMaxReachedIndex] = useState(
    verifiedInitialStep ? stepIndex(verifiedInitialStep) : 0,
  );

  const organizationQuery = useQuery<Organization>({
    queryKey: queryKeys.organization.detail,
    queryFn: getOrganization,
    enabled: canReadOrganization,
    retry: false,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });

  const organization = organizationQuery.data;
  const organizationId = organization?.id;

  const persistedCompleted = useSyncExternalStore(
    subscribeOnboardingCompleted,
    () => (organizationId ? readOnboardingCompleted(organizationId) : false),
    () => false,
  );

  const showComplete = step === "complete" || (!verifiedInitialStep && persistedCompleted);

  const goToStep = useCallback((next: OnboardingStep) => {
    setStep(next);
    setMaxReachedIndex((current) => Math.max(current, stepIndex(next)));
  }, []);

  const handleComplete = useCallback(() => {
    if (organizationId) {
      markOnboardingCompleted(organizationId);
    }
    void queryClient.invalidateQueries({ queryKey: queryKeys.subscription });
    setStep("complete");
  }, [organizationId, queryClient]);

  const handleRestart = useCallback(() => {
    if (organizationId) {
      clearOnboardingCompleted(organizationId);
    }
    setMaxReachedIndex(0);
    setStep("profile");
  }, [organizationId]);

  const handleNavigateStep = useCallback((target: OnboardingStep) => {
    setStep(target);
  }, []);

  if (!canReadOrganization) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          eyebrow={t("header.eyebrow")}
          title={t("access.title")}
          description={t("access.description")}
        />
        <Card>
          <EmptyState
            icon={ShieldAlert}
            title={t("access.title")}
            description={t("access.description")}
            action={
              <Button asChild variant="outline">
                <Link href="/dashboard">{t("access.action")}</Link>
              </Button>
            }
          />
        </Card>
      </div>
    );
  }

  if (organizationQuery.isLoading) {
    return <LoadingState label={t("loading")} />;
  }

  if (organizationQuery.isError || !organization) {
    if (isForbiddenError(organizationQuery.error)) {
      return (
        <Card>
          <EmptyState
            icon={ShieldAlert}
            title={t("access.title")}
            description={t("access.description")}
            action={
              <Button asChild variant="outline">
                <Link href="/dashboard">{t("access.action")}</Link>
              </Button>
            }
          />
        </Card>
      );
    }
    return (
      <Card>
        <ErrorState
          title={t("loadError.title")}
          description={organizationQuery.error ? resolveOnboardingError(organizationQuery.error, t) : t("loadError.description")}
          retryLabel={t("actions.retry")}
          onRetry={() => void organizationQuery.refetch()}
        />
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t("header.eyebrow")}
        title={t("header.title")}
        description={t("header.description")}
      />

      {showComplete ? (
        <OnboardingComplete organization={organization} onRestart={handleRestart} />
      ) : (
        <>
          <OnboardingProgress
            current={step}
            maxReachedIndex={maxReachedIndex}
            onNavigate={handleNavigateStep}
          />
          {step === "profile" ? (
            <OrganizationProfileStep
              organization={organization}
              canEdit={canEditProfile}
              onSaved={() => goToStep("settings")}
              onSkip={() => goToStep("settings")}
            />
          ) : step === "settings" ? (
            <WorkSettingsStep
              settings={organization.settings}
              canEdit={canEditSettings}
              onSaved={() => goToStep("plan")}
              onBack={() => goToStep("profile")}
              onSkip={() => goToStep("plan")}
            />
          ) : (
            <PlanStep
              initialPlanCode={initialPlanCode}
              canCheckout={canCheckout}
              onBack={() => goToStep("settings")}
              onComplete={handleComplete}
            />
          )}
        </>
      )}
    </div>
  );
}
