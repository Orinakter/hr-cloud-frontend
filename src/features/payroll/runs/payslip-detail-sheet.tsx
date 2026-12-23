"use client";

import { useQuery } from "@tanstack/react-query";
import { Receipt } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { isApiError } from "@/lib/api/errors";
import { getPayslip } from "@/lib/api/payroll";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import {
  formatCents,
  formatDateOnly,
  formatMonthYear,
} from "@/lib/utils/format";
import type { Payslip } from "@/types/api";
import {
  PAYSLIP_STATUS_BADGE,
  PAYSLIP_STATUS_KEYS,
} from "../payroll-config";
import { resolvePayrollError } from "../payroll-errors";
import { parsePayslipBreakdown } from "./payroll-runs-utils";

interface PayslipDetailSheetProps {
  payslipId: string | null;
  initialPayslip?: Payslip | null;
  onOpenChange: (open: boolean) => void;
}

function PayslipLoading({ label }: { label: string }) {
  return (
    <div className="space-y-4" role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <Skeleton className="h-5 w-48" />
      <Skeleton className="h-4 w-32" />
      <div className="grid gap-3 sm:grid-cols-2">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-20 w-full rounded-lg" />
        ))}
      </div>
      <Skeleton className="h-32 w-full rounded-lg" />
    </div>
  );
}

interface PayslipContentProps {
  payslip: Payslip;
}

function PayslipContent({ payslip }: PayslipContentProps) {
  const t = useTranslations("payroll");
  const locale = useLocale();
  const parsed = parsePayslipBreakdown(payslip.breakdown);
  const period = formatMonthYear(payslip.payrollRun.year, payslip.payrollRun.month, locale);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-base font-semibold text-foreground">
            {payslip.employee.fullName}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {payslip.employee.employeeCode}
            {" · "}
            {payslip.employee.department?.name ?? t("runDetail.noDepartment")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">{period}</Badge>
          <Badge variant={PAYSLIP_STATUS_BADGE[payslip.status]}>
            {t(PAYSLIP_STATUS_KEYS[payslip.status])}
          </Badge>
        </div>
      </div>

      <section aria-labelledby="payslip-summary-title" className="space-y-3">
        <h3
          id="payslip-summary-title"
          className="font-display text-sm font-semibold text-foreground"
        >
          {t("payslipDetail.summaryTitle")}
        </h3>
        <dl className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-border bg-surface-secondary/30 px-4 py-3">
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {t("payslipDetail.basicSalary")}
            </dt>
            <dd className="mt-1 text-sm font-semibold tabular-nums text-foreground">
              {formatCents(payslip.basicSalaryCents, payslip.currency, locale)}
            </dd>
          </div>
          <div className="rounded-lg border border-border bg-surface-secondary/30 px-4 py-3">
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {t("payslipDetail.gross")}
            </dt>
            <dd className="mt-1 text-sm font-semibold tabular-nums text-foreground">
              {formatCents(payslip.grossSalaryCents, payslip.currency, locale)}
            </dd>
          </div>
          <div className="rounded-lg border border-border bg-surface-secondary/30 px-4 py-3">
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {t("payslipDetail.deductions")}
            </dt>
            <dd className="mt-1 text-sm font-semibold tabular-nums text-foreground">
              {formatCents(payslip.deductionsCents, payslip.currency, locale)}
            </dd>
          </div>
          <div className="rounded-lg border border-primary/20 bg-primary-soft/50 px-4 py-3">
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {t("payslipDetail.net")}
            </dt>
            <dd className="mt-1 font-display text-lg font-bold tabular-nums text-foreground">
              {formatCents(payslip.netSalaryCents, payslip.currency, locale)}
            </dd>
          </div>
        </dl>
      </section>

      <dl className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {t("payslipDetail.period")}
          </dt>
          <dd className="mt-1 text-sm font-medium text-foreground">{period}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {t("payslipDetail.currency")}
          </dt>
          <dd className="mt-1 text-sm font-medium text-foreground">{payslip.currency}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {t("payslipDetail.issued")}
          </dt>
          <dd className="mt-1 text-sm font-medium text-foreground">
            {formatDateOnly(payslip.issuedAt, locale)}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {t("payslipDetail.paid")}
          </dt>
          <dd className="mt-1 text-sm font-medium text-foreground">
            {formatDateOnly(payslip.paidAt, locale)}
          </dd>
        </div>
      </dl>

      <section aria-labelledby="payslip-breakdown-title" className="space-y-3">
        <h3
          id="payslip-breakdown-title"
          className="font-display text-sm font-semibold text-foreground"
        >
          {t("payslipDetail.breakdownTitle")}
        </h3>
        {parsed.hasDetails ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-border bg-card p-4">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t("payslipDetail.earningsTitle")}
              </h4>
              {parsed.earnings.length > 0 ? (
                <ul className="mt-2 space-y-2">
                  {parsed.earnings.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-start justify-between gap-3 text-sm"
                    >
                      <span className="min-w-0 break-words text-foreground">{item.name}</span>
                      <span className="shrink-0 font-medium tabular-nums text-foreground">
                        {formatCents(item.amountCents, payslip.currency, locale)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-muted-foreground">
                  {t("payslipDetail.noEarnings")}
                </p>
              )}
            </div>
            <div className="rounded-lg border border-border bg-card p-4">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t("payslipDetail.deductionsTitle")}
              </h4>
              {parsed.deductions.length > 0 ? (
                <ul className="mt-2 space-y-2">
                  {parsed.deductions.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-start justify-between gap-3 text-sm"
                    >
                      <span className="min-w-0 break-words text-foreground">{item.name}</span>
                      <span className="shrink-0 font-medium tabular-nums text-foreground">
                        {formatCents(item.amountCents, payslip.currency, locale)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-muted-foreground">
                  {t("payslipDetail.noDeductions")}
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-border bg-surface-secondary/30 p-4">
            <p className="text-sm font-medium text-foreground">
              {t("payslipDetail.breakdownEmptyTitle")}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {t("payslipDetail.breakdownEmptyDescription")}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

export function PayslipDetailSheet({
  payslipId,
  initialPayslip = null,
  onOpenChange,
}: PayslipDetailSheetProps) {
  const t = useTranslations("payroll");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const { can } = useAuth();
  const canFetch = can(PERMISSIONS.PAYROLL_SELF);
  const open = payslipId !== null;

  const payslipQuery = useQuery({
    queryKey: queryKeys.payroll.payslip(payslipId ?? "none"),
    queryFn: () => getPayslip(payslipId ?? ""),
    enabled: open && Boolean(payslipId) && canFetch,
    retry: false,
    staleTime: 60_000,
  });

  const payslip = payslipId ? (canFetch ? payslipQuery.data : initialPayslip) : null;
  const notFound =
    canFetch && isApiError(payslipQuery.error) && payslipQuery.error.code === "PAYSLIP_NOT_FOUND";
  const description = payslip
    ? t("payslipDetail.description", {
        name: payslip.employee.fullName,
        period: formatMonthYear(
          payslip.payrollRun.year,
          payslip.payrollRun.month,
          locale,
        ),
      })
    : t("payslipDetail.descriptionGeneric");

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-hidden sm:max-w-xl">
        {open ? (
          <>
            <SheetHeader>
              <SheetTitle>{t("payslipDetail.title")}</SheetTitle>
              <SheetDescription>{description}</SheetDescription>
            </SheetHeader>
            <SheetBody className="min-h-0 overflow-y-auto">
              {canFetch && payslipQuery.isLoading ? (
                <PayslipLoading label={t("payslipDetail.loading")} />
              ) : notFound ? (
                <EmptyState
                  compact
                  icon={Receipt}
                  title={t("payslipDetail.notFoundTitle")}
                  description={t("payslipDetail.notFoundDescription")}
                />
              ) : canFetch && payslipQuery.isError ? (
                <ErrorState
                  compact
                  title={t("payslipDetail.errorTitle")}
                  description={resolvePayrollError(payslipQuery.error, t)}
                  onRetry={() => void payslipQuery.refetch()}
                  retryLabel={tCommon("retry")}
                />
              ) : payslip ? (
                <PayslipContent payslip={payslip} />
              ) : (
                <EmptyState
                  compact
                  icon={Receipt}
                  title={t("payslipDetail.notFoundTitle")}
                  description={t("payslipDetail.notFoundDescription")}
                />
              )}
            </SheetBody>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
