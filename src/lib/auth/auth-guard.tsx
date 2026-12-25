"use client";

import { useEffect, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/shared/error-state";
import { usePathname, useRouter } from "@/i18n/navigation";
import { useAuth } from "@/lib/auth/auth-context";
import { getErrorMessage } from "@/lib/api/errors";

interface AuthGuardProps {
  children: ReactNode;
  requirePlatformOwner?: boolean;
}

function buildGuardNextPath(locale: string, pathname: string): string {
  const suffix = pathname === "/" ? "" : pathname;
  const search = typeof window === "undefined" ? "" : window.location.search;
  const hash = typeof window === "undefined" ? "" : window.location.hash;
  return `/${locale}${suffix}${search}${hash}`;
}

function FullPageLoader({ label }: { label: string }) {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex min-h-screen items-center justify-center bg-background outline-none"
    >
      <div className="flex flex-col items-center gap-3 text-muted-foreground" role="status" aria-live="polite">
        <Loader2 className="size-6 animate-spin text-primary" aria-hidden="true" />
        <span className="text-sm">{label}</span>
      </div>
    </main>
  );
}

export function AuthGuard({ children, requirePlatformOwner = false }: AuthGuardProps) {
  const { isAuthenticated, isLoading, error, refetchMe, isPlatformOwner } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const locale = useLocale();
  const t = useTranslations("common");

  useEffect(() => {
    if (!isLoading && !isAuthenticated && !error) {
      const next = buildGuardNextPath(locale, pathname);
      router.replace(`/login?next=${encodeURIComponent(next)}`);
    }
  }, [error, isAuthenticated, isLoading, locale, pathname, router]);

  if (isLoading) {
    return <FullPageLoader label={t("loading")} />;
  }

  if (error) {
    return (
      <main
        id="main-content"
        tabIndex={-1}
        className="flex min-h-screen items-center justify-center bg-background p-6 outline-none"
      >
        <div className="w-full max-w-lg rounded-xl border border-border bg-card shadow-card">
          <ErrorState
            title={t("errorTitle")}
            description={getErrorMessage(error)}
            onRetry={() => void refetchMe()}
            retryLabel={t("retry")}
          />
        </div>
      </main>
    );
  }

  if (!isAuthenticated) {
    return <FullPageLoader label={t("loading")} />;
  }

  if (requirePlatformOwner && !isPlatformOwner) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-6">
        <div className="w-full max-w-lg rounded-xl border border-border bg-card shadow-card">
          <ErrorState
            title={t("errors.forbiddenTitle")}
            description={t("errors.forbiddenDescription")}
            action={
              <Button variant="outline" onClick={() => router.push("/dashboard")}>
                {t("goHome")}
              </Button>
            }
          />
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
