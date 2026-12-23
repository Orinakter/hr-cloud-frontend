"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Ban,
  Banknote,
  Play,
  Receipt,
  Users,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { isApiError, isFeatureUnavailableError, isForbiddenError } from "@/lib/api/errors";
import {
  cancelPayrollRun,
  getPayrollRun,
  payPayrollRun,
  processPayrollRun,
} from "@/lib/api/payroll";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import {
  formatCents,
  formatDate,
  formatMonthYear,
  formatNumber,
} from "@/lib/utils/format";
import type { Payslip } from "@/types/api";
import {
  PAYROLL_RUN_STATUS_BADGE,
  PAYROLL_RUN_STATUS_KEYS,
  PAYSLIP_STATUS_BADGE,
  PAYSLIP_STATUS_KEYS,
} from "../payroll-config";
import { resolvePayrollError } from "../payroll-errors";
import type { PayrollRunAction } from "./payroll-runs-config";
import {
  PayrollRunsAccessState,
  PayrollRunsFeatureState,
} from "./payroll-runs-states";
import {
  getAvailablePayrollRunActions,
  getPayrollRunInvalidationKeys,
} from "./payroll-runs-utils";
import { PayslipDetailSheet } from "./payslip-detail-sheet";

interface PayrollRunDetailProps {
  runId: string;
}

const ACTION_ICONS: Record<PayrollRunAction, typeof Play> = {
  process: Play,
  pay: Banknote,
  cancel: Ban,
};

const ACTION_TONE: Record<PayrollRunAction, "default" | "danger"> = {
  process: "default",
  pay: "default",
  cancel: "danger",
};

export function PayrollRunDetail({ runId }: PayrollRunDetailProps) {
  const t = useTranslations("payroll");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const { overview, hasFeature, isLoading } = useSubscription();

  const canRead = can(PERMISSIONS.PAYROLL_READ);
  const canManage = can(PERMISSIONS.PAYROLL_MANAGE);
  const [pendingAction, setPendingAction] = useState<PayrollRunAction | null>(null);
  const [selectedPayslip, setSelectedPayslip] = useState<Payslip | null>(null);

  const runQuery = useQuery({
    queryKey: queryKeys.payroll.run(runId),
    queryFn: () => getPayrollRun(runId),
    enabled:
      canRead && Boolean(runId) && !isLoading && (!overview || hasFeature("payroll")),
    retry: false,
    staleTime: 15_000,
  });

  const actionMutation = useMutation({
    mutationFn: (action: PayrollRunAction) => {
      if (action === "process") {
        return processPayrollRun(runId);
      }
      if (action === "pay") {
        return payPayrollRun(runId);
      }
      return cancelPayrollRun(runId);
    },
  });

  if (!canRead) {
    return <PayrollRunsAccessState />;
  }

  if (isLoading && !overview) {
    return <PayrollRunsSkeletonDetail label={t("runDetail.loading")} />;
  }

  if (overview && !hasFeature("payroll")) {
    return <PayrollRunsFeatureState />;
  }

  const notFound =
    isApiError(runQuery.error) && runQuery.error.code === "PAYROLL_RUN_NOT_FOUND";

  if (runQuery.isError && !notFound) {
    if (isFeatureUnavailableError(runQuery.error)) {
      return <PayrollRunsFeatureState />;
    }
    if (isForbiddenError(runQuery.error)) {
      return <PayrollRunsAccessState />;
    }
  }

  async function handleConfirm() {
    if (!pendingAction) {
      return;
    }
    const action = pendingAction;
    try {
      await actionMutation.mutateAsync(action);
      await Promise.all(
        [...getPayrollRunInvalidationKeys(), queryKeys.payroll.run(runId)].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      );
      toast.success(
        t(`runDetail.actions.${action}.success` as const),
      );
    } catch (error) {
      toast.error(resolvePayrollError(error, t));
      throw error;
    }
  }

  if (runQuery.isLoading) {
    return <PayrollRunsSkeletonDetail label={t("runDetail.loading")} />;
  }

  if (notFound) {
    return (
      <div className="flex flex-col gap-6">
        <BackLink label={t("runDetail.back")} />
        <Card>
          <EmptyState
            icon={Receipt}
            title={t("runDetail.notFoundTitle")}
            description={t("runDetail.notFoundDescription")}
            action={
              <Button asChild variant="outline">
                <Link href="/payroll/runs">{t("runDetail.back")}</Link>
              </Button>
            }
          />
        </Card>
      </div>
    );
  }

  if (runQuery.isError || !runQuery.data) {
    return (
      <div className="flex flex-col gap-6">
        <BackLink label={t("runDetail.back")} />
        <Card>
          <ErrorState
            title={t("runDetail.errorTitle")}
            description={
              runQuery.error ? resolvePayrollError(runQuery.error, t) : t("errors.generic")
            }
            onRetry={() => void runQuery.refetch()}
            retryLabel={tCommon("retry")}
          />
        </Card>
      </div>
    );
  }

  const run = runQuery.data;
  const period = formatMonthYear(run.year, run.month, locale);
  const availableActions = canManage
    ? getAvailablePayrollRunActions(run.status)
    : [];
  const payslips = run.payslips;
  const selectedAction = pendingAction;

  const payslipColumns: DataTableColumn<Payslip>[] = [
    {
      id: "employee",
      header: t("runDetail.payslips.columns.employee"),
      cell: (payslip) => (
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">
            {payslip.employee.fullName}
          </p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {payslip.employee.employeeCode}
          </p>
        </div>
      ),
    },
    {
      id: "department",
      header: t("runDetail.payslips.columns.department"),
      hideOnMobile: true,
      cell: (payslip) => (
        <span className="text-sm text-muted-foreground">
          {payslip.employee.department?.name ?? t("runDetail.noDepartment")}
        </span>
      ),
    },
    {
      id: "basic",
      header: t("runDetail.payslips.columns.basic"),
      hideOnMobile: true,
      cell: (payslip) => (
        <span className="whitespace-nowrap text-sm tabular-nums text-foreground">
          {formatCents(payslip.basicSalaryCents, payslip.currency, locale)}
        </span>
      ),
    },
    {
      id: "gross",
      header: t("runDetail.payslips.columns.gross"),
      hideOnMobile: true,
      cell: (payslip) => (
        <span className="whitespace-nowrap text-sm tabular-nums text-foreground">
          {formatCents(payslip.grossSalaryCents, payslip.currency, locale)}
        </span>
      ),
    },
    {
      id: "deductions",
      header: t("runDetail.payslips.columns.deductions"),
      hideOnMobile: true,
      cell: (payslip) => (
        <span className="whitespace-nowrap text-sm tabular-nums text-muted-foreground">
          {formatCents(payslip.deductionsCents, payslip.currency, locale)}
        </span>
      ),
    },
    {
      id: "net",
      header: t("runDetail.payslips.columns.net"),
      cell: (payslip) => (
        <span className="whitespace-nowrap text-sm font-semibold tabular-nums text-foreground">
          {formatCents(payslip.netSalaryCents, payslip.currency, locale)}
        </span>
      ),
    },
    {
      id: "status",
      header: t("runDetail.payslips.columns.status"),
      cell: (payslip) => (
        <Badge variant={PAYSLIP_STATUS_BADGE[payslip.status]}>
          {t(PAYSLIP_STATUS_KEYS[payslip.status])}
        </Badge>
      ),
    },
    {
      id: "actions",
      header: t("runDetail.payslips.columns.actions"),
      cell: (payslip) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setSelectedPayslip(payslip)}
          aria-label={t("runDetail.payslips.viewPayslip", {
            name: payslip.employee.fullName,
          })}
        >
          {t("runDetail.payslips.view")}
        </Button>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <BackLink label={t("runDetail.back")} />

      <PageHeader
        eyebrow={t("header.eyebrow")}
        title={period}
        description={t("runDetail.description")}
        actions={
          <>
            <Badge variant={PAYROLL_RUN_STATUS_BADGE[run.status]} size="lg">
              {t(PAYROLL_RUN_STATUS_KEYS[run.status])}
            </Badge>
            {availableActions.map((action) => {
              const Icon = ACTION_ICONS[action];
              const isCancel = action === "cancel";
              return (
                <Button
                  key={action}
                  variant={isCancel ? "outline" : "default"}
                  className={isCancel ? "text-danger-strong hover:text-danger-strong" : undefined}
                  onClick={() => setPendingAction(action)}
                >
                  <Icon aria-hidden="true" />
                  {t(`runDetail.actions.${action}.button` as const)}
                </Button>
              );
            })}
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t("runDetail.cards.gross")}
          value={formatCents(run.totalGrossCents, run.currency, locale)}
          icon={Banknote}
          tone="primary"
        />
        <StatCard
          label={t("runDetail.cards.deductions")}
          value={formatCents(run.totalDeductionsCents, run.currency, locale)}
          icon={Receipt}
          tone="warning"
        />
        <StatCard
          label={t("runDetail.cards.net")}
          value={formatCents(run.totalNetCents, run.currency, locale)}
          icon={Banknote}
          tone="success"
        />
        <StatCard
          label={t("runDetail.cards.employees")}
          value={formatNumber(run.employeeCount, locale)}
          hint={t("runDetail.cards.payslipsHint", {
            count: formatNumber(run.payslipCount, locale),
          })}
          icon={Users}
          tone="teal"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("runDetail.detailsTitle")}</CardTitle>
          <CardDescription>{t("runDetail.detailsDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("runDetail.fields.period")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">{period}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("runDetail.fields.status")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {t(PAYROLL_RUN_STATUS_KEYS[run.status])}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("runDetail.fields.currency")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">{run.currency}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("runDetail.fields.created")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {formatDate(run.createdAt, locale)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("runDetail.fields.processedBy")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {run.processedBy?.name ?? t("runDetail.notAvailable")}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("runDetail.fields.processedAt")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {formatDate(run.processedAt, locale)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("runDetail.fields.paidAt")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {formatDate(run.paidAt, locale)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("runDetail.fields.updated")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {formatDate(run.updatedAt, locale)}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <section aria-labelledby="payroll-run-payslips-title" className="flex flex-col gap-4">
        <div>
          <h2
            id="payroll-run-payslips-title"
            className="font-display text-lg font-semibold tracking-tight text-foreground"
          >
            {t("runDetail.payslips.title")}
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {t("runDetail.payslips.description")}
          </p>
        </div>
        <DataTable
          columns={payslipColumns}
          rows={payslips}
          getRowKey={(payslip) => payslip.id}
          caption={t("runDetail.payslips.caption")}
          emptyState={
            <EmptyState
              compact
              icon={Receipt}
              title={t("runDetail.payslips.emptyTitle")}
              description={t("runDetail.payslips.emptyDescription")}
            />
          }
        />
      </section>

      <ConfirmDialog
        open={selectedAction !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPendingAction(null);
          }
        }}
        title={
          selectedAction ? t(`runDetail.actions.${selectedAction}.title` as const, { period }) : ""
        }
        description={
          selectedAction
            ? t(`runDetail.actions.${selectedAction}.description` as const, { period })
            : ""
        }
        confirmLabel={
          selectedAction ? t(`runDetail.actions.${selectedAction}.confirm` as const) : ""
        }
        cancelLabel={tCommon("cancel")}
        workingLabel={
          selectedAction ? t(`runDetail.actions.${selectedAction}.working` as const) : undefined
        }
        tone={selectedAction ? ACTION_TONE[selectedAction] : "default"}
        onConfirm={handleConfirm}
      />

      <PayslipDetailSheet
        payslipId={selectedPayslip?.id ?? null}
        initialPayslip={selectedPayslip}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedPayslip(null);
          }
        }}
      />
    </div>
  );
}

function BackLink({ label }: { label: string }) {
  return (
    <Link
      href="/payroll/runs"
      className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring"
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      {label}
    </Link>
  );
}

function PayrollRunsSkeletonDetail({ label }: { label: string }) {
  return (
    <div className="flex flex-col gap-6" role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <div className="h-4 w-28 rounded bg-surface-secondary" />
      <div className="h-8 w-56 rounded bg-surface-secondary" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-32 rounded-xl border border-border bg-card" />
        ))}
      </div>
      <div className="h-44 rounded-xl border border-border bg-card" />
    </div>
  );
}
