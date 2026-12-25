import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableWrapper,
} from "@/components/ui/table";

export interface DataTableColumn<T> {
  id: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  className?: string;
  headerClassName?: string;
  /** Hides the column on small screens unless `alwaysVisible` is set. */
  hideOnMobile?: boolean;
  alwaysVisible?: boolean;
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  getRowKey: (row: T) => string;
  isLoading?: boolean;
  loadingRows?: number;
  errorState?: ReactNode;
  emptyState?: ReactNode;
  footer?: ReactNode;
  className?: string;
  tableClassName?: string;
  caption?: string;
}

const SKELETON_WIDTHS = ["w-32", "w-24", "w-40", "w-20", "w-28", "w-36"];

export function DataTable<T>({
  columns,
  rows,
  getRowKey,
  isLoading = false,
  loadingRows = 5,
  errorState,
  emptyState,
  footer,
  className,
  tableClassName,
  caption,
}: DataTableProps<T>) {
  if (!isLoading && errorState) {
    return (
      <div
        className={cn(
          "overflow-hidden rounded-xl border border-border bg-card shadow-card",
          className,
        )}
      >
        {errorState}
      </div>
    );
  }

  if (!isLoading && rows.length === 0) {
    return (
      <div
        className={cn(
          "overflow-hidden rounded-xl border border-border bg-card shadow-card",
          className,
        )}
      >
        {emptyState}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border border-border bg-card shadow-card",
        className,
      )}
    >
      <TableWrapper
        tabIndex={0}
        {...(caption ? { role: "group", "aria-label": caption } : {})}
      >
        <Table className={tableClassName}>
          {caption ? <caption className="sr-only">{caption}</caption> : null}
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              {columns.map((column) => (
                <TableHead
                  key={column.id}
                  className={cn(
                    column.hideOnMobile && !column.alwaysVisible ? "hidden md:table-cell" : undefined,
                    column.headerClassName,
                  )}
                >
                  {column.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading
              ? Array.from({ length: loadingRows }, (_, rowIndex) => (
                  <TableRow key={`skeleton-row-${rowIndex}`} className="hover:bg-transparent">
                    {columns.map((column, columnIndex) => (
                      <TableCell
                        key={column.id}
                        className={cn(
                          column.hideOnMobile && !column.alwaysVisible
                            ? "hidden md:table-cell"
                            : undefined,
                          column.className,
                        )}
                      >
                        <Skeleton
                          className={cn(
                            "h-4",
                            SKELETON_WIDTHS[(rowIndex + columnIndex) % SKELETON_WIDTHS.length],
                          )}
                        />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              : rows.map((row) => (
                  <TableRow key={getRowKey(row)}>
                    {columns.map((column) => (
                      <TableCell
                        key={column.id}
                        className={cn(
                          column.hideOnMobile && !column.alwaysVisible
                            ? "hidden md:table-cell"
                            : undefined,
                          column.className,
                        )}
                      >
                        {column.cell(row)}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
          </TableBody>
        </Table>
      </TableWrapper>
      {footer && !isLoading ? (
        <div className="border-t border-border bg-surface-secondary/30 px-4 py-3">{footer}</div>
      ) : null}
    </div>
  );
}
