import type { ReactNode } from "react";
import { resolveLocale } from "@/i18n/server";
import { ShellProviders } from "@/components/layout/shell-providers";

export default async function AppLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  await resolveLocale(params);
  return <ShellProviders>{children}</ShellProviders>;
}
