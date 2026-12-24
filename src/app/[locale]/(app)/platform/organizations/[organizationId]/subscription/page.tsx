import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { normalizeLocale } from "@/i18n/server";
import {
  isValidPlatformOrganizationId,
  parseAssignPrefillFromSearchParams,
} from "@/features/platform/platform-config";
import { PlatformAssignSubscription } from "@/features/platform/platform-assign-subscription";

type SearchParams = Record<string, string | string[] | undefined>;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale: normalizeLocale(locale),
    namespace: "meta.pages.platformAssign",
  });
  return {
    title: t("title"),
    description: t("description"),
    robots: { index: false, follow: false },
  };
}

export default async function PlatformAssignSubscriptionRoutePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; organizationId: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { organizationId } = await params;
  if (!isValidPlatformOrganizationId(organizationId)) {
    notFound();
  }
  const rawSearchParams = await searchParams;
  const prefill = parseAssignPrefillFromSearchParams(rawSearchParams);

  return (
    <PlatformAssignSubscription
      organizationId={organizationId.trim()}
      prefill={prefill}
    />
  );
}
