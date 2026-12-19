import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { normalizeLocale, resolveLocale } from "@/i18n/server";
import { ResetPasswordClient } from "@/features/auth/reset-password-client";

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
    title: t("resetPassword.title"),
    description: t("resetPassword.description"),
    robots: { index: false, follow: false },
  };
}

interface ResetPasswordPageProps {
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

export default async function ResetPasswordPage({
  params,
  searchParams,
}: ResetPasswordPageProps) {
  await resolveLocale(params);
  const query = await searchParams;

  return <ResetPasswordClient token={firstParam(query.token)} />;
}
