"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRightLeft,
  Eye,
  Pencil,
  Plus,
  Star,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { FormField } from "@/components/shared/form-field";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { SearchInput } from "@/components/shared/search-input";
import { isFeatureUnavailableError, isForbiddenError } from "@/lib/api/errors";
import {
  deleteApplicant,
  getApplicants,
  getJobOpenings,
  type ApplicantListQuery,
} from "@/lib/api/recruitment";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { formatDate } from "@/lib/utils/format";
import type { Applicant, SortOrder } from "@/types/api";
import {
  APPLICANT_SOURCE_MAX_LENGTH,
  APPLICANT_SORT_BY_VALUES,
  APPLICANT_SORT_KEYS,
  APPLICANT_STAGE_FILTER_VALUES,
  getAllowedApplicantStageTransitions,
  HIRING_STAGE_BADGE,
  HIRING_STAGE_KEYS,
  isApplicantSortBy,
  isApplicantStageFilter,
  JOB_OPENING_OPTIONS_QUERY,
  type ApplicantSortBy,
  type ApplicantStageFilter,
} from "../recruitment-config";
import { resolveRecruitmentError } from "../recruitment-errors";
import { ApplicantDetailSheet } from "./applicant-detail-sheet";
import { ApplicantFormSheet } from "./applicant-form-sheet";
import { ApplicantPipeline } from "./applicant-pipeline";
import { ApplicantStageSheet } from "./applicant-stage-sheet";
import {
  RecruitmentApplicantsAccessState,
  RecruitmentApplicantsFeatureState,
  RecruitmentApplicantsSkeleton,
} from "./applicant-states";
import {
  buildApplicantListQuery,
  formatApplicantRating,
  getApplicantInvalidationKeys,
  hasApplicantFilters,
} from "./applicant-utils";

const ALL_VALUE = "__all__";

export function RecruitmentApplicantsDirectory() {
  const t = useTranslations("recruitment");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const { overview, hasFeature, isLoading } = useSubscription();

  const canRead = can(PERMISSIONS.RECRUITMENT_READ);
  const canManage = can(PERMISSIONS.RECRUITMENT_MANAGE);
  const featureEnabled = !isLoading && (!overview || hasFeature("recruitment"));

  const [searchInput, setSearchInput] = useState("");
  const [sourceInput, setSourceInput] = useState("");
  const [jobOpeningId, setJobOpeningId] = useState("");
  const [stageFilter, setStageFilter] = useState<ApplicantStageFilter>("all");
  const [sortBy, setSortBy] = useState<ApplicantSortBy>("createdAt");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editingApplicant, setEditingApplicant] = useState<Applicant | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Applicant | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [detailApplicantId, setDetailApplicantId] = useState<string | null>(null);
  const [stageTarget, setStageTarget] = useState<Applicant | null>(null);

  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const committedSearch = searchInput.trim() === "" ? "" : debouncedSearch.trim();
  const debouncedSource = useDebouncedValue(sourceInput, 300);
  const committedSource = sourceInput.trim() === "" ? "" : debouncedSource.trim();

  const hasFilters = hasApplicantFilters({
    search: searchInput,
    jobOpeningId,
    stageFilter,
    source: sourceInput,
  });

  const queryParams = useMemo<ApplicantListQuery>(
    () =>
      buildApplicantListQuery({
        page,
        search: committedSearch,
        jobOpeningId,
        stageFilter,
        source: committedSource,
        sortBy,
        sortOrder,
      }),
    [
      committedSearch,
      committedSource,
      jobOpeningId,
      page,
      sortBy,
      sortOrder,
      stageFilter,
    ],
  );

  const applicantsQuery = useQuery({
    queryKey: queryKeys.recruitment.applicants(queryParams),
    queryFn: () => getApplicants(queryParams),
    enabled: canRead && featureEnabled,
    retry: false,
    staleTime: 30_000,
  });

  const jobsQuery = useQuery({
    queryKey: queryKeys.recruitment.jobs(JOB_OPENING_OPTIONS_QUERY),
    queryFn: () => getJobOpenings({ ...JOB_OPENING_OPTIONS_QUERY }),
    enabled: canRead && featureEnabled,
    retry: false,
    staleTime: 60_000,
  });

  const deleteMutation = useMutation({
    mutationFn: (applicant: Applicant) => deleteApplicant(applicant.id),
    onSuccess: async (_result, applicant) => {
      setDeleteError(null);
      const keys = getApplicantInvalidationKeys({
        jobOpeningId: applicant.jobOpeningId,
        applicantId: applicant.id,
      });
      await Promise.all(
        keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
      toast.success(t("applicantDelete.deleted"));
      if (detailApplicantId === applicant.id) {
        setDetailApplicantId(null);
      }
      if (page > 1 && (applicantsQuery.data?.data.length ?? 0) <= 1) {
        setPage(page - 1);
      }
    },
  });

  if (!canRead) {
    return <RecruitmentApplicantsAccessState />;
  }

  if (isLoading && !overview) {
    return <RecruitmentApplicantsSkeleton />;
  }

  if (overview && !hasFeature("recruitment")) {
    return <RecruitmentApplicantsFeatureState />;
  }

  if (applicantsQuery.isError && isFeatureUnavailableError(applicantsQuery.error)) {
    return <RecruitmentApplicantsFeatureState />;
  }

  if (applicantsQuery.isError && isForbiddenError(applicantsQuery.error)) {
    return <RecruitmentApplicantsAccessState />;
  }

  function clearFilters() {
    setSearchInput("");
    setSourceInput("");
    setJobOpeningId("");
    setStageFilter("all");
    setPage(1);
  }

  function openCreate() {
    setEditingApplicant(null);
    setDeleteError(null);
    setFormOpen(true);
  }

  function openEdit(applicant: Applicant) {
    setDetailApplicantId(null);
    setDeleteError(null);
    setEditingApplicant(applicant);
    setFormOpen(true);
  }

  function openDelete(applicant: Applicant) {
    setDeleteError(null);
    setDeleteTarget(applicant);
  }

  function openStage(applicant: Applicant) {
    setDetailApplicantId(null);
    setDeleteError(null);
    setStageTarget(applicant);
  }

  function setStageFilterAndResetPage(value: ApplicantStageFilter) {
    setStageFilter(value);
    setPage(1);
  }

  function handleFormOpenChange(open: boolean) {
    setFormOpen(open);
    if (!open) {
      setEditingApplicant(null);
    }
  }

  function handleEditFromDetail(applicant: Applicant) {
    setDetailApplicantId(null);
    openEdit(applicant);
  }

  function handleStageFromDetail(applicant: Applicant) {
    setDetailApplicantId(null);
    openStage(applicant);
  }

  async function handleDelete() {
    if (!deleteTarget) {
      return;
    }
    setDeleteError(null);
    try {
      await deleteMutation.mutateAsync(deleteTarget);
    } catch (error) {
      const message = resolveRecruitmentError(error, t);
      setDeleteError(message);
      toast.error(message);
      throw error;
    }
  }

  const rows = applicantsQuery.data?.data ?? [];
  const meta = applicantsQuery.data?.meta;
  const jobOptions = jobsQuery.data?.data ?? [];

  const columns: DataTableColumn<Applicant>[] = [
    {
      id: "candidate",
      header: t("applicants.columns.candidate"),
      cell: (applicant) => (
        <div className="min-w-0 space-y-0.5">
          <button
            type="button"
            onClick={() => setDetailApplicantId(applicant.id)}
            className="max-w-[15rem] truncate text-left text-sm font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {applicant.fullName}
          </button>
          <p className="truncate text-xs text-muted-foreground">{applicant.email}</p>
        </div>
      ),
    },
    {
      id: "jobOpening",
      header: t("applicants.columns.jobOpening"),
      hideOnMobile: true,
      cell: (applicant) => (
        <div className="min-w-0 space-y-0.5">
          <p className="max-w-[15rem] truncate text-sm font-medium text-foreground">
            {applicant.jobOpening.title}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {applicant.jobOpening.department?.name ?? t("placeholders.notSet")}
          </p>
        </div>
      ),
    },
    {
      id: "stage",
      header: t("applicants.columns.stage"),
      cell: (applicant) => (
        <Badge variant={HIRING_STAGE_BADGE[applicant.stage]}>
          {t(HIRING_STAGE_KEYS[applicant.stage])}
        </Badge>
      ),
    },
    {
      id: "source",
      header: t("applicants.columns.source"),
      hideOnMobile: true,
      cell: (applicant) => (
        <span className="text-sm text-muted-foreground">
          {applicant.source ?? t("placeholders.notSpecified")}
        </span>
      ),
    },
    {
      id: "rating",
      header: t("applicants.columns.rating"),
      hideOnMobile: true,
      cell: (applicant) => (
        <span className="inline-flex items-center gap-1 whitespace-nowrap text-sm tabular-nums text-foreground">
          {applicant.rating !== null ? (
            <Star className="size-3.5 fill-warning text-warning" aria-hidden="true" />
          ) : null}
          {formatApplicantRating(applicant.rating, locale, t)}
        </span>
      ),
    },
    {
      id: "appliedAt",
      header: t("applicants.columns.appliedAt"),
      hideOnMobile: true,
      cell: (applicant) => (
        <span className="whitespace-nowrap text-sm text-muted-foreground">
          {formatDate(applicant.appliedAt, locale)}
        </span>
      ),
    },
    {
      id: "actions",
      header: t("applicants.columns.actions"),
      headerClassName: "text-right",
      className: "text-right",
      cell: (applicant) => {
        const hasTransitions =
          getAllowedApplicantStageTransitions(applicant.stage).length > 0;
        return (
          <div className="flex items-center justify-end gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => setDetailApplicantId(applicant.id)}
              aria-label={t("applicants.rowActions.view", {
                name: applicant.fullName,
              })}
            >
              <Eye aria-hidden="true" />
            </Button>
            {canManage ? (
              <>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => openStage(applicant)}
                  disabled={!hasTransitions}
                  aria-label={t("applicants.rowActions.stage", {
                    name: applicant.fullName,
                  })}
                >
                  <ArrowRightLeft aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => openEdit(applicant)}
                  aria-label={t("applicants.rowActions.edit", {
                    name: applicant.fullName,
                  })}
                >
                  <Pencil aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="text-danger-strong hover:bg-danger-subtle"
                  onClick={() => openDelete(applicant)}
                  aria-label={t("applicants.rowActions.delete", {
                    name: applicant.fullName,
                  })}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </>
            ) : null}
          </div>
        );
      },
    },
  ];

  const emptyState = hasFilters ? (
    <EmptyState
      icon={UserRound}
      title={t("applicants.noMatchesTitle")}
      description={t("applicants.noMatchesDescription")}
      action={
        <Button variant="outline" onClick={clearFilters}>
          <X aria-hidden="true" />
          {t("applicants.clearFilters")}
        </Button>
      }
    />
  ) : (
    <EmptyState
      icon={UserRound}
      title={t("applicants.emptyTitle")}
      description={t("applicants.emptyDescription")}
      action={
        canManage ? (
          <Button onClick={openCreate}>
            <Plus aria-hidden="true" />
            {t("applicants.add")}
          </Button>
        ) : undefined
      }
    />
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t("applicantsHeader.eyebrow")}
        title={t("applicantsHeader.title")}
        description={t("applicantsHeader.description")}
        actions={
          canManage ? (
            <Button onClick={openCreate}>
              <Plus aria-hidden="true" />
              {t("applicants.add")}
            </Button>
          ) : undefined
        }
      />

      <ApplicantPipeline
        jobOpeningId={jobOpeningId}
        source={committedSource}
        search={committedSearch}
        activeStage={stageFilter}
        onStageSelect={setStageFilterAndResetPage}
        enabled={canRead && featureEnabled}
      />

      <Card>
        <CardContent className="flex flex-col gap-4 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <SearchInput
              value={searchInput}
              onChange={(value) => {
                setSearchInput(value);
                setPage(1);
              }}
              placeholder={t("applicants.searchPlaceholder")}
              ariaLabel={t("applicants.searchLabel")}
            />
            {hasFilters ? (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <X aria-hidden="true" />
                {t("applicants.clearFilters")}
              </Button>
            ) : null}
          </div>

          <div
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"
            role="group"
            aria-label={t("applicants.filtersLabel")}
          >
            <FormField
              htmlFor="applicant-filter-job-opening"
              label={t("applicants.jobOpeningLabel")}
            >
              <Select
                value={jobOpeningId || ALL_VALUE}
                onValueChange={(value) => {
                  setJobOpeningId(value === ALL_VALUE ? "" : value);
                  setPage(1);
                }}
                disabled={!canRead || !featureEnabled}
              >
                <SelectTrigger
                  id="applicant-filter-job-opening"
                  aria-label={t("applicants.jobOpeningLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_VALUE}>{t("applicants.allJobOpenings")}</SelectItem>
                  {jobOptions.map((job) => (
                    <SelectItem key={job.id} value={job.id}>
                      {job.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField htmlFor="applicant-filter-stage" label={t("applicants.stageLabel")}>
              <Select
                value={stageFilter}
                onValueChange={(value) => {
                  if (isApplicantStageFilter(value)) {
                    setStageFilterAndResetPage(value);
                  }
                }}
              >
                <SelectTrigger
                  id="applicant-filter-stage"
                  aria-label={t("applicants.stageLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {APPLICANT_STAGE_FILTER_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {value === "all"
                        ? t("applicants.allStages")
                        : t(HIRING_STAGE_KEYS[value])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField htmlFor="applicant-filter-source" label={t("applicants.sourceLabel")}>
              <Input
                id="applicant-filter-source"
                autoComplete="off"
                placeholder={t("applicants.sourcePlaceholder")}
                maxLength={APPLICANT_SOURCE_MAX_LENGTH}
                value={sourceInput}
                onChange={(event) => {
                  setSourceInput(event.target.value);
                  setPage(1);
                }}
              />
            </FormField>

            <FormField htmlFor="applicant-filter-sort-by" label={t("applicants.sortByLabel")}>
              <Select
                value={sortBy}
                onValueChange={(value) => {
                  if (isApplicantSortBy(value)) {
                    setSortBy(value);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger
                  id="applicant-filter-sort-by"
                  aria-label={t("applicants.sortByLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {APPLICANT_SORT_BY_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(APPLICANT_SORT_KEYS[value])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField
              htmlFor="applicant-filter-sort-order"
              label={t("applicants.sortOrderLabel")}
            >
              <Select
                value={sortOrder}
                onValueChange={(value) => {
                  if (value === "asc" || value === "desc") {
                    setSortOrder(value);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger
                  id="applicant-filter-sort-order"
                  aria-label={t("applicants.sortOrderLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="asc">{t("applicants.order.ascending")}</SelectItem>
                  <SelectItem value="desc">{t("applicants.order.descending")}</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
          </div>
        </CardContent>
      </Card>

      {deleteError ? (
        <Alert tone="danger">
          <AlertTitle>{t("applicantDelete.conflictTitle")}</AlertTitle>
          <AlertDescription>{deleteError}</AlertDescription>
        </Alert>
      ) : null}

      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(applicant) => applicant.id}
        isLoading={applicantsQuery.isLoading}
        caption={t("applicants.caption")}
        errorState={
          applicantsQuery.isError ? (
            <ErrorState
              title={t("applicants.errorTitle")}
              description={
                applicantsQuery.error
                  ? resolveRecruitmentError(applicantsQuery.error, t)
                  : t("errors.generic")
              }
              onRetry={() => void applicantsQuery.refetch()}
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
              disabled={applicantsQuery.isFetching}
            />
          ) : undefined
        }
      />

      <ApplicantDetailSheet
        applicantId={detailApplicantId}
        onOpenChange={(open) => {
          if (!open) {
            setDetailApplicantId(null);
          }
        }}
        onEdit={canManage ? handleEditFromDetail : undefined}
        onStage={canManage ? handleStageFromDetail : undefined}
        canManage={canManage}
      />

      {canManage ? (
        <ApplicantFormSheet
          open={formOpen}
          onOpenChange={handleFormOpenChange}
          applicant={editingApplicant}
          onSaved={() => setPage(1)}
        />
      ) : null}

      {canManage ? (
        <ApplicantStageSheet
          applicant={stageTarget}
          onOpenChange={(open) => {
            if (!open) {
              setStageTarget(null);
            }
          }}
        />
      ) : null}

      {canManage ? (
        <ConfirmDialog
          open={deleteTarget !== null}
          onOpenChange={(open) => {
            if (!open) {
              setDeleteTarget(null);
            }
          }}
          title={t("applicantDelete.title", { name: deleteTarget?.fullName ?? "" })}
          description={t("applicantDelete.description", {
            name: deleteTarget?.fullName ?? "",
          })}
          confirmLabel={t("applicantDelete.confirm")}
          cancelLabel={tCommon("cancel")}
          workingLabel={t("applicantDelete.working")}
          onConfirm={handleDelete}
        />
      ) : null}
    </div>
  );
}
