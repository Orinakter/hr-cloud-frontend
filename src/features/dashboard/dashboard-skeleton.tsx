import { Skeleton } from "@/components/ui/skeleton";

/** Loading skeleton for role-aware dashboard sections. */
export function DashboardSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-6">
      <span className="sr-only">{label}</span>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, index) => (
          <div
            key={index}
            className="rounded-xl border border-border bg-card p-5 shadow-card"
          >
            <div className="flex items-start justify-between gap-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="size-9 rounded-lg" />
            </div>
            <Skeleton className="mt-4 h-8 w-24" />
            <Skeleton className="mt-3 h-3 w-32" />
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {Array.from({ length: 2 }, (_, index) => (
          <div
            key={index}
            className="rounded-xl border border-border bg-card p-5 shadow-card sm:p-6"
          >
            <Skeleton className="h-5 w-40" />
            <Skeleton className="mt-2 h-3.5 w-56" />
            <Skeleton className="mx-auto mt-6 h-[200px] w-full max-w-[280px] rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
