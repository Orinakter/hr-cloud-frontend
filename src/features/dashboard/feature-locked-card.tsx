import { LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";

interface FeatureLockedCardProps {
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
  className?: string;
}

/** Upgrade/access state card for plan- or role-gated dashboard modules. */
export function FeatureLockedCard({
  title,
  description,
  actionLabel,
  actionHref,
  className,
}: FeatureLockedCardProps) {
  return (
    <Card className={className}>
      <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-warning-subtle text-warning-strong"
          >
            <LockKeyhole className="size-5" />
          </span>
          <div className="min-w-0">
            <h3 className="font-display text-base font-semibold tracking-tight text-foreground">
              {title}
            </h3>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              {description}
            </p>
          </div>
        </div>
        {actionLabel && actionHref ? (
          <Button asChild variant="outline" size="sm" className="shrink-0 self-start sm:self-auto">
            <Link href={actionHref}>{actionLabel}</Link>
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}
