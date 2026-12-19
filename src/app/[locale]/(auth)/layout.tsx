import type { ReactNode } from "react";
import { resolveLocale } from "@/i18n/server";
import { AuthProvider } from "@/lib/auth/auth-context";
import { AuthShell } from "@/features/auth/auth-shell";

export default async function AuthLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  await resolveLocale(params);

  return (
    <AuthProvider>
      <AuthShell>{children}</AuthShell>
    </AuthProvider>
  );
}
