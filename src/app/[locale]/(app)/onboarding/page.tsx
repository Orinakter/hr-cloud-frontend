import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { normalizeLocale, resolveLocale } from "@/i18n/server";
import { OnboardingWizard } from "@/features/onboarding/onboarding-wizard";
import { normalizePlanCode } from "@/features/auth/auth-utils";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale: normalizeLocale(locale),
    namespace: "meta.pages",
  });
  return {
    title: t("onboarding.title"),
    description: t("onboarding.description"),
    robots: { index: false, follow: false },
  };
}

interface OnboardingPageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function firstParam(value: string | string[] | undefined): string | undefined {
  if (typeof value === "string") {
    return value;
  }
  if (Array.isArray(value)) {
    return value[0];
  }
  return undefined;
}

export default async function OnboardingPage({ params, searchParams }: OnboardingPageProps) {
  await resolveLocale(params);
  const query = await searchParams;

  return (
    <OnboardingWizard
      initialPlanCode={normalizePlanCode(firstParam(query.plan))}
      initialStep={firstParam(query.step) ?? null}
    />
  );
}
