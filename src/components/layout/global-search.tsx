"use client";

import { useMemo, useState } from "react";
import { CornerDownLeft, Search, SearchX } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth/auth-context";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { buildSearchEntries, getVisibleNavGroups } from "@/lib/navigation";

function GlobalSearchBody({ onNavigate }: { onNavigate: () => void }) {
  const t = useTranslations("shell.search");
  const tNav = useTranslations("nav");
  const { permissions } = useAuth();
  const { features } = useSubscription();
  const [query, setQuery] = useState("");

  const groups = useMemo(
    () => getVisibleNavGroups({ permissions, features }),
    [permissions, features],
  );
  const entries = useMemo(
    () =>
      buildSearchEntries(
        groups,
        (key) => tNav(`groups.${key}` as Parameters<typeof tNav>[0]),
        (key) => tNav(`items.${key}` as Parameters<typeof tNav>[0]),
      ),
    [groups, tNav],
  );
  const normalized = query.trim().toLowerCase();
  const results = useMemo(() => {
    if (!normalized) {
      return entries;
    }
    return entries.filter(
      (entry) =>
        entry.label.toLowerCase().includes(normalized) ||
        entry.groupLabel.toLowerCase().includes(normalized),
    );
  }, [entries, normalized]);

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("placeholder")}
          aria-label={t("placeholder")}
          className="pl-9"
        />
      </div>

      {results.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
          <div className="mb-3 flex size-11 items-center justify-center rounded-xl border border-border bg-surface-secondary text-muted-foreground">
            <SearchX className="size-5" aria-hidden="true" />
          </div>
          <p className="font-display text-sm font-semibold text-foreground">{t("noResults")}</p>
          <p className="mt-1 text-xs text-muted-foreground">{t("noResultsHint")}</p>
        </div>
      ) : (
        <ul className="app-scrollbar -mx-1 max-h-[min(24rem,52vh)] overflow-y-auto px-1">
          {results.map((entry) => (
            <li key={entry.key}>
              <Link
                href={entry.href}
                onClick={onNavigate}
                className="group flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 outline-none transition-colors hover:bg-secondary focus-visible:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-foreground">
                    {entry.label}
                  </span>
                  <span className="block text-xs text-muted-foreground">{entry.groupLabel}</span>
                </span>
                <CornerDownLeft
                  className="size-3.5 shrink-0 text-subtle-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                  aria-hidden="true"
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function GlobalSearch({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("shell.search");
  const tCommon = useTranslations("common");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="top-[18%] max-w-xl translate-y-0 gap-4 p-5 sm:p-6">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        {open ? <GlobalSearchBody onNavigate={() => onOpenChange(false)} /> : null}
        <div className="flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
          <span>{t("shortcutHint")}</span>
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            {tCommon("close")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
