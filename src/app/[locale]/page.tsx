import { resolveLocale } from "@/i18n/server";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  await resolveLocale(params);

  return (
    <main id="main-content" className="flex min-h-dvh items-center justify-center p-6">
      <div className="surface-panel max-w-md p-8 text-center">
        <h1 className="font-display text-2xl font-bold text-foreground">HR Cloud</h1>
        <p className="mt-2 text-sm text-muted-foreground">Scaffold ready. Public website coming next.</p>
      </div>
    </main>
  );
}
