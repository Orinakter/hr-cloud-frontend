"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";
import type { PaginationMeta } from "@/types/api";

type PageEntry = number | "ellipsis-start" | "ellipsis-end";

function buildPageEntries(current: number, totalPages: number): PageEntry[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const candidates = [1, totalPages, current - 1, current, current + 1]
    .filter((page) => page >= 1 && page <= totalPages)
    .sort((a, b) => a - b);
  const unique = [...new Set(candidates)];
  const entries: PageEntry[] = [];

  unique.forEach((page, index) => {
    const previous = unique[index - 1];
    if (previous !== undefined && page - previous > 1) {
      entries.push(index === 1 ? "ellipsis-start" : "ellipsis-end");
    }
    entries.push(page);
  });

  return entries;
}

interface PaginationProps {
  meta: PaginationMeta;
  onPageChange: (page: number) => void;
  className?: string;
  disabled?: boolean;
}

export function Pagination({ meta, onPageChange, className, disabled = false }: PaginationProps) {
  const t = useTranslations("common.pagination");
  const totalPages = Math.max(meta.totalPages, 1);
  const page = Math.min(Math.max(meta.page, 1), totalPages);
  const from = meta.total === 0 ? 0 : (page - 1) * meta.limit + 1;
  const to = Math.min(page * meta.limit, meta.total);
  const entries = buildPageEntries(page, totalPages);

  return (
    <div
      className={cn(
        "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
    >
      <p className="text-sm text-muted-foreground tabular-nums">
        {t("showing", { from, to, total: meta.total })}
      </p>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="icon-sm"
          onClick={() => onPageChange(page - 1)}
          disabled={disabled || page <= 1}
          aria-label={t("previousPage")}
        >
          <ChevronLeft aria-hidden="true" />
        </Button>
        <div className="hidden items-center gap-1 sm:flex">
          {entries.map((entry) =>
            typeof entry === "string" ? (
              <span
                key={entry}
                aria-hidden="true"
                className="px-1.5 text-sm text-subtle-foreground"
              >
                &hellip;
              </span>
            ) : (
              <Button
                key={entry}
                variant={entry === page ? "default" : "ghost"}
                size="icon-sm"
                onClick={() => onPageChange(entry)}
                disabled={disabled}
                aria-label={t("goToPage", { page: entry })}
                aria-current={entry === page ? "page" : undefined}
                className="tabular-nums"
              >
                {entry}
              </Button>
            ),
          )}
        </div>
        <span className="text-sm text-muted-foreground sm:hidden tabular-nums">
          {t("pageOf", { page, totalPages })}
        </span>
        <Button
          variant="outline"
          size="icon-sm"
          onClick={() => onPageChange(page + 1)}
          disabled={disabled || page >= totalPages}
          aria-label={t("nextPage")}
        >
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
