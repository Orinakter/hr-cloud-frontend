import type { ReactNode } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils/cn";

export interface ChartFrameProps {
  title: string;
  description?: string;
  action?: ReactNode;
  legend?: ReactNode;
  children: ReactNode;
  /** Accessible summary exposed through `role="img"` when the chart is ready. */
  summary?: string;
  columns?: readonly string[];
  rows?: ReadonlyArray<ReadonlyArray<string | number>>;
  tableCaption?: string;
  className?: string;
}

/**
 * Accessible chart container: title/description, optional visible legend,
 * `role="img"` summary, and a visually hidden data table alternative.
 */
export function ChartFrame({
  title,
  description,
  action,
  legend,
  children,
  summary,
  columns,
  rows,
  tableCaption,
  className,
}: ChartFrameProps) {
  const hasTable = Boolean(summary && columns && rows);

  return (
    <Card className={cn("flex min-w-0 flex-col", className)}>
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
        <div className="min-w-0">
          <CardTitle className="text-base">{title}</CardTitle>
          {description ? <CardDescription className="mt-1">{description}</CardDescription> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        {legend}
        {summary ? (
          <div role="img" aria-label={summary} className="min-w-0">
            {children}
          </div>
        ) : (
          <div className="min-w-0">{children}</div>
        )}
        {hasTable ? (
          <table className="sr-only">
            <caption>{tableCaption ?? title}</caption>
            <thead>
              <tr>
                {columns?.map((column) => (
                  <th key={column} scope="col">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows?.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((cell, cellIndex) => (
                    <td key={cellIndex}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </CardContent>
    </Card>
  );
}
