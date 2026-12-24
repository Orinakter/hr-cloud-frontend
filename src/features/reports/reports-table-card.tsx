import type { ReactNode } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils/cn";

interface ReportsTableCardProps {
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}

/** Card wrapper for visible report breakdown tables. */
export function ReportsTableCard({
  title,
  description,
  children,
  className,
}: ReportsTableCardProps) {
  return (
    <Card className={cn("flex min-w-0 flex-col", className)}>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        {description ? (
          <CardDescription className="mt-1">{description}</CardDescription>
        ) : null}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
