"use client";

import { useEffect } from "react";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";

export default function LocaleError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("errorPage");

  useEffect(() => {
    console.error("Route error boundary caught an error", error);
  }, [error]);

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex min-h-[70vh] items-center justify-center bg-background px-4 py-16 outline-none"
    >
      <div
        role="alert"
        className="surface-panel w-full max-w-lg p-8 text-center sm:p-10"
      >
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-danger/20 bg-danger-subtle text-danger-strong">
          <AlertTriangle className="size-7" aria-hidden="true" />
        </div>
        <p className="mt-6 font-display text-sm font-bold uppercase tracking-[0.18em] text-danger-strong">
          {t("eyebrow")}
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-foreground">
          {t("title")}
        </h1>
        <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">
          {t("description")}
        </p>
        {error.digest ? (
          <p className="mt-3 text-xs font-medium text-subtle-foreground">{error.digest}</p>
        ) : null}
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Button onClick={reset}>
            <RotateCcw aria-hidden="true" />
            {t("retry")}
          </Button>
          <Button variant="outline" asChild>
            <Link href="/">
              <Home aria-hidden="true" />
              {t("home")}
            </Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
