import { ArrowLeft, Compass } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";

export default async function LocalizedNotFound() {
  const t = await getTranslations("notFound");

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex min-h-[70vh] items-center justify-center bg-background px-4 py-16 outline-none"
    >
      <div className="surface-panel w-full max-w-lg p-8 text-center sm:p-10">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-primary/20 bg-primary-soft text-primary">
          <Compass className="size-7" aria-hidden="true" />
        </div>
        <p className="mt-6 font-display text-sm font-bold uppercase tracking-[0.18em] text-primary">
          {t("eyebrow")}
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          {t("title")}
        </h1>
        <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">
          {t("description")}
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Button asChild>
            <Link href="/">
              <ArrowLeft aria-hidden="true" />
              {t("home")}
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/features">{t("features")}</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
