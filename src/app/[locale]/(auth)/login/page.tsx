import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { normalizeLocale, resolveLocale } from "@/i18n/server";
import { LoginForm } from "@/features/auth/login-form";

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
    title: t("login.title"),
    description: t("login.description"),
    robots: { index: false, follow: false },
  };
}

interface LoginPageProps {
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

export default async function LoginPage({ params, searchParams }: LoginPageProps) {
  await resolveLocale(params);
  const query = await searchParams;

  return (
    <LoginForm
      next={firstParam(query.next)}
      oauth={firstParam(query.oauth)}
      oauthCode={firstParam(query.code)}
    />
  );
}
