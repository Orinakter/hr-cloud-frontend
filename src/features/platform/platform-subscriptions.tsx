"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { CreditCard, Receipt, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { FormField, fieldDescribedBy } from "@/components/shared/form-field";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getPlatformSubscriptions } from "@/lib/api/billing";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { queryKeys } from "@/lib/queries/keys";
import { formatDateOnly } from "@/lib/utils/format";
import type { PlatformSubscription } from "@/types/api";
import { getStatusBadgeVariant } from "@/features/billing/billing-config";
import {
  PLATFORM_SUBSCRIPTION_STATUS_FILTER_VALUES,
  buildAssignSubscriptionHref,
  buildPlatformSubscriptionsQuery,
  isPlatformSubscriptionStatusFilter,
  isValidPlatformOrganizationId,
  type PlatformSubscriptionStatusFilter,
} from "./platform-config";
import { resolvePlatformError } from "./platform-errors";

export function PlatformSubscriptions() {
  const t = useTranslations("platform");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();

  const [statusFilter, setStatusFilter] =
    useState<PlatformSubscriptionStatusFilter>("all");
  const [planCodeInput, setPlanCodeInput] = useState("");
  const [page, setPage] = useState(1);
  const [manualOrganizationId, setManualOrganizationId] = useState("");
  const [manualError, setManualError] = useState<string | null>(null);

  const debouncedPlanCode = useDebouncedValue(planCodeInput, 300);
  const committedPlanCode =
    planCodeInput.trim() === "" ? "" : debouncedPlanCode.trim();
  const hasFilters = statusFilter !== "all" || planCodeInput.trim().length > 0;

  const queryParams = useMemo(
    () =>
      buildPlatformSubscriptionsQuery({
        page,
        statusFilter,
        planCode: committedPlanCode,
      }),
    [committedPlanCode, page, statusFilter],
  );

  const subscriptionsQuery = useQuery({
    queryKey: queryKeys.platform.subscriptions(queryParams),
    queryFn: () => getPlatformSubscriptions(queryParams),
    retry: false,
    staleTime: 30_000,
  });

  function clearFilters() {
    setStatusFilter("all");
    setPlanCodeInput("");
    setPage(1);
  }

  function handleManualSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = manualOrganizationId.trim();
    if (!isValidPlatformOrganizationId(trimmed)) {
      setManualError(t("subscriptions.manualValidation"));
      return;
    }
    setManualError(null);
    router.push(`/platform/organizations/${encodeURIComponent(trimmed)}/subscription`);
  }

  function formatPeriod(record: PlatformSubscription): string {
    const start = record.currentPeriodStart
      ? formatDateOnly(record.currentPeriodStart, locale)
      : null;
    const end = record.currentPeriodEnd
      ? formatDateOnly(record.currentPeriodEnd, locale)
      : null;
    if (start && end) {
      return t("subscriptions.periodRange", { start, end });
    }
    return start ?? end ?? t("subscriptions.noPeriod");
  }

  const rows = subscriptionsQuery.data?.data ?? [];
  const meta = subscriptionsQuery.data?.meta;

  const columns: DataTableColumn<PlatformSubscription>[] = [
    {
      id: "organization",
      header: t("subscriptions.columns.organization"),
      cell: (record) => (
        <div className="min-w-0 max-w-xs">
          <p className="truncate text-sm font-semibold text-foreground">
            {record.organization.name}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {record.organization.slug}
          </p>
          <p className="truncate text-[11px] font-mono text-muted-foreground">
            {record.organization.id}
          </p>
        </div>
      ),
    },
    {
      id: "plan",
      header: t("subscriptions.columns.plan"),
      cell: (record) => (
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-foreground">
            {record.plan.name}
          </p>
          <Badge variant="outline" size="sm">
            {record.plan.code}
          </Badge>
        </div>
      ),
    },
    {
      id: "status",
      header: t("subscriptions.columns.status"),
      cell: (record) => (
        <Badge variant={getStatusBadgeVariant(record.status)}>
          {t(`subscriptions.statuses.${record.status}`)}
        </Badge>
      ),
    },
    {
      id: "cycle",
      header: t("subscriptions.columns.cycle"),
      hideOnMobile: true,
      cell: (record) => (
        <span className="text-sm text-foreground">
          {record.billingCycle
            ? t(`subscriptions.cycles.${record.billingCycle}`)
            : t("subscriptions.noCycle")}
        </span>
      ),
    },
    {
      id: "period",
      header: t("subscriptions.columns.period"),
      hideOnMobile: true,
      cell: (record) => (
        <span className="whitespace-nowrap text-sm text-muted-foreground">
          {formatPeriod(record)}
        </span>
      ),
    },
    {
      id: "cancellation",
      header: t("subscriptions.columns.cancellation"),
      hideOnMobile: true,
      cell: (record) => (
        <span className="text-sm text-muted-foreground">
          {record.cancelAtPeriodEnd
            ? t("subscriptions.cancelsAtPeriodEnd")
            : record.canceledAt
              ? t("subscriptions.canceledOn", {
                  date: formatDateOnly(record.canceledAt, locale),
                })
              : t("subscriptions.renewsAutomatically")}
        </span>
      ),
    },
    {
      id: "actions",
      header: t("subscriptions.columns.actions"),
      headerClassName: "text-right",
      className: "text-right",
      cell: (record) => (
        <Button variant="outline" size="sm" asChild>
          <Link
            href={buildAssignSubscriptionHref(record.organization.id, record)}
            aria-label={t("subscriptions.manageAria", {
              organization: record.organization.name,
            })}
          >
            {t("subscriptions.manage")}
          </Link>
        </Button>
      ),
    },
  ];

  const emptyState = hasFilters ? (
    <EmptyState
      icon={Receipt}
      title={t("subscriptions.noMatchesTitle")}
      description={t("subscriptions.noMatchesDescription")}
      action={
        <Button variant="outline" onClick={clearFilters}>
          <X aria-hidden="true" />
          {t("subscriptions.clearFilters")}
        </Button>
      }
    />
  ) : (
    <EmptyState
      icon={Receipt}
      title={t("subscriptions.emptyTitle")}
      description={t("subscriptions.emptyDescription")}
    />
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t("subscriptions.eyebrow")}
        title={t("subscriptions.title")}
        description={t("subscriptions.description")}
      />

      <Card>
        <CardContent className="flex flex-col gap-4 p-4 sm:p-5">
          <div
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
            role="group"
            aria-label={t("subscriptions.filtersLabel")}
          >
            <FormField
              htmlFor="platform-subscriptions-status"
              label={t("subscriptions.statusLabel")}
            >
              <Select
                value={statusFilter}
                onValueChange={(value) => {
                  if (isPlatformSubscriptionStatusFilter(value)) {
                    setStatusFilter(value);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger
                  id="platform-subscriptions-status"
                  aria-label={t("subscriptions.statusLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PLATFORM_SUBSCRIPTION_STATUS_FILTER_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {value === "all"
                        ? t("subscriptions.statusAll")
                        : t(`subscriptions.statuses.${value}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField
              htmlFor="platform-subscriptions-plan-code"
              label={t("subscriptions.planCodeLabel")}
            >
              <Input
                id="platform-subscriptions-plan-code"
                autoComplete="off"
                placeholder={t("subscriptions.planCodePlaceholder")}
                maxLength={40}
                value={planCodeInput}
                onChange={(event) => {
                  setPlanCodeInput(event.target.value);
                  setPage(1);
                }}
              />
            </FormField>

            <div className="flex items-end">
              {hasFilters ? (
                <Button variant="ghost" size="sm" onClick={clearFilters}>
                  <X aria-hidden="true" />
                  {t("subscriptions.clearFilters")}
                </Button>
              ) : null}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4 sm:p-5">
          <form
            noValidate
            onSubmit={handleManualSubmit}
            className="flex flex-col gap-3 lg:flex-row lg:items-end"
          >
            <div className="min-w-0 flex-1 space-y-1.5">
              <h2 className="font-display text-sm font-semibold text-foreground">
                {t("subscriptions.manualTitle")}
              </h2>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {t("subscriptions.manualDescription")}
              </p>
              <FormField
                htmlFor="platform-manual-organization-id"
                label={t("subscriptions.manualLabel")}
                error={manualError ?? undefined}
              >
                <Input
                  id="platform-manual-organization-id"
                  autoComplete="off"
                  placeholder={t("subscriptions.manualPlaceholder")}
                  maxLength={100}
                  value={manualOrganizationId}
                  onChange={(event) => {
                    setManualOrganizationId(event.target.value);
                    if (manualError) {
                      setManualError(null);
                    }
                  }}
                  aria-invalid={manualError ? true : undefined}
                  aria-describedby={fieldDescribedBy(
                    "platform-manual-organization-id",
                    manualError ?? undefined,
                  )}
                />
              </FormField>
            </div>
            <Button type="submit" className="lg:mb-0.5">
              <CreditCard aria-hidden="true" />
              {t("subscriptions.manualSubmit")}
            </Button>
          </form>
        </CardContent>
      </Card>

      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(record) => record.id}
        isLoading={subscriptionsQuery.isLoading}
        caption={t("subscriptions.caption")}
        errorState={
          subscriptionsQuery.isError ? (
            <ErrorState
              title={t("subscriptions.errorTitle")}
              description={resolvePlatformError(subscriptionsQuery.error, t)}
              onRetry={() => void subscriptionsQuery.refetch()}
              retryLabel={tCommon("retry")}
            />
          ) : undefined
        }
        emptyState={emptyState}
        footer={
          meta ? (
            <Pagination
              meta={meta}
              onPageChange={setPage}
              disabled={subscriptionsQuery.isFetching}
            />
          ) : undefined
        }
      />
    </div>
  );
}
