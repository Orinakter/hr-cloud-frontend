import { notFound } from "next/navigation";
import { resolveLocale } from "@/i18n/server";

/** Catches unmatched paths under a valid locale so the localized 404 page renders. */
export default async function CatchAllNotFound({
  params,
}: {
  params: Promise<{ locale: string; rest: string[] }>;
}) {
  await resolveLocale(params);
  notFound();
}
