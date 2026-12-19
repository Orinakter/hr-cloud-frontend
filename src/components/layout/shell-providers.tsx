"use client";

import type { ReactNode } from "react";
import { AuthGuard } from "@/lib/auth/auth-guard";
import { AuthProvider } from "@/lib/auth/auth-context";
import { SubscriptionProvider } from "@/lib/subscription/subscription-context";
import { AppShell } from "./app-shell";

export function ShellProviders({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <SubscriptionProvider>
        <AuthGuard>
          <AppShell>{children}</AppShell>
        </AuthGuard>
      </SubscriptionProvider>
    </AuthProvider>
  );
}
