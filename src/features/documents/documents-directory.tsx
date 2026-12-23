"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Eye,
  FileText,
  Pencil,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Link } from "@/i18n/navigation";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import { Pagination } from "@/components/shared/pagination";
import { SearchInput } from "@/components/shared/search-input";
import { FeatureLockedCard } from "@/features/dashboard/feature-locked-card";
import { isFeatureUnavailableError, isForbiddenError } from "@/lib/api/errors";
import {
  deleteDocument,
  getDocuments,
  type DocumentListQuery,
} from "@/lib/api/documents";
import { getEmployees } from "@/lib/api/employees";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { formatDate } from "@/lib/utils/format";
import type {
  DocumentRecord,
  SortOrder,
} from "@/types/api";
import {
  DOCUMENT_CATEGORY_BADGE,
  DOCUMENT_CATEGORY_FILTER_VALUES,
  DOCUMENT_EMPLOYEE_OPTIONS_QUERY,
  DOCUMENT_SEARCH_MAX_LENGTH,
  DOCUMENT_SORT_BY_VALUES,
  DOCUMENT_SORT_KEYS,
  DOCUMENT_VISIBILITY_BADGE,
  DOCUMENT_VISIBILITY_FILTER_VALUES,
  DOCUMENT_VISIBILITY_KEYS,
  isDocumentCategoryFilter,
  isDocumentSortBy,
  isDocumentVisibilityFilter,
  type DocumentCategoryFilter,
  type DocumentSortBy,
  type DocumentVisibilityFilter,
} from "./documents-config";
import { DocumentsDetailSheet } from "./documents-detail-sheet";
import { DocumentsEditSheet } from "./documents-edit-sheet";
import { resolveDocumentError } from "./documents-errors";
import { DocumentsReplaceSheet } from "./documents-replace-sheet";
import { DocumentsStorageCard } from "./documents-storage-card";
import { DocumentsUploadSheet } from "./documents-upload-sheet";
import {
  buildDocumentListQuery,
  formatDocumentSize,
  getCategoryLabel,
  getDocumentInvalidationKeys,
  getDocumentTargetText,
  hasDocumentFilters,
} from "./documents-utils";

const ALL_VALUE = "__all__";

export function DocumentsDirectory() {
  const t = useTranslations("documents");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const {
    overview,
    hasFeature,
    isLoading: subscriptionLoading,
  } = useSubscription();

  const canRead = can(PERMISSIONS.DOCUMENT_READ);
  const canUpload = can(PERMISSIONS.DOCUMENT_UPLOAD);
  const canDelete = can(PERMISSIONS.DOCUMENT_DELETE);
  const canReadEmployees = can(PERMISSIONS.EMPLOYEE_READ);
  const featureEnabled =
    !subscriptionLoading && (!overview || hasFeature("documents"));
  const coreHrReady =
    !subscriptionLoading && (!overview || hasFeature("core_hr"));
  const canLoadEmployees = canRead && canReadEmployees && featureEnabled && coreHrReady;

  const [searchInput, setSearchInput] = useState("");
  const [categoryFilter, setCategoryFilter] =
    useState<DocumentCategoryFilter>("all");
  const [visibilityFilter, setVisibilityFilter] =
    useState<DocumentVisibilityFilter>("all");
  const [employeeId, setEmployeeId] = useState("");
  const [sortBy, setSortBy] = useState<DocumentSortBy>("createdAt");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  const [page, setPage] = useState(1);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [detailDocumentId, setDetailDocumentId] = useState<string | null>(null);
  const [editingDocument, setEditingDocument] = useState<DocumentRecord | null>(
    null,
  );
  const [replacingDocument, setReplacingDocument] =
    useState<DocumentRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DocumentRecord | null>(null);
  const [actionError, setActionError] = useState<{
    title: string;
    message: string;
  } | null>(null);

  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const committedSearch =
    searchInput.trim() === "" ? "" : debouncedSearch.trim();

  const hasFilters = hasDocumentFilters({
    search: searchInput,
    category: categoryFilter,
    visibility: visibilityFilter,
    employeeId,
  });

  const queryParams = useMemo<DocumentListQuery>(
    () =>
      buildDocumentListQuery({
        page,
        search: committedSearch,
        category: categoryFilter,
        visibility: visibilityFilter,
        employeeId,
        sortBy,
        sortOrder,
      }),
    [
      categoryFilter,
      committedSearch,
      employeeId,
      page,
      sortBy,
      sortOrder,
      visibilityFilter,
    ],
  );

  const documentsQuery = useQuery({
    queryKey: queryKeys.documents.list(queryParams),
    queryFn: () => getDocuments(queryParams),
    enabled: canRead && featureEnabled,
    retry: false,
    staleTime: 30_000,
  });

  const employeesQuery = useQuery({
    queryKey: queryKeys.employees.list(DOCUMENT_EMPLOYEE_OPTIONS_QUERY),
    queryFn: () => getEmployees({ ...DOCUMENT_EMPLOYEE_OPTIONS_QUERY }),
    enabled: canLoadEmployees,
    retry: false,
    staleTime: 60_000,
  });

  const deleteMutation = useMutation({
    mutationFn: (document: DocumentRecord) => deleteDocument(document.id),
    onSuccess: async (_result, document) => {
      setActionError(null);
      const keys = getDocumentInvalidationKeys({
        documentId: document.id,
        includeStorage: true,
      });
      await Promise.all(
        keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
      toast.success(t("directory.deleted"));
      if (detailDocumentId === document.id) {
        setDetailDocumentId(null);
      }
      if (page > 1 && (documentsQuery.data?.data.length ?? 0) <= 1) {
        setPage(page - 1);
      }
    },
  });

  if (
    documentsQuery.isError &&
    isFeatureUnavailableError(documentsQuery.error)
  ) {
    return (
      <FeatureLockedCard
        title={t("access.featureTitle")}
        description={t("access.featureDescription")}
        actionLabel={t("access.featureAction")}
        actionHref="/settings/subscription"
      />
    );
  }

  if (documentsQuery.isError && isForbiddenError(documentsQuery.error)) {
    return (
      <Card>
        <EmptyState
          icon={ShieldAlert}
          title={t("access.directoryRestrictedTitle")}
          description={t("access.directoryRestrictedDescription")}
          action={
            <Button asChild variant="outline">
              <Link href="/dashboard">{t("access.action")}</Link>
            </Button>
          }
        />
      </Card>
    );
  }

  function clearFilters() {
    setSearchInput("");
    setCategoryFilter("all");
    setVisibilityFilter("all");
    setEmployeeId("");
    setPage(1);
  }

  function openDetail(document: DocumentRecord) {
    setActionError(null);
    setDetailDocumentId(document.id);
  }

  function openEdit(document: DocumentRecord) {
    setDetailDocumentId(null);
    setActionError(null);
    setEditingDocument(document);
  }

  function openReplace(document: DocumentRecord) {
    setDetailDocumentId(null);
    setActionError(null);
    setReplacingDocument(document);
  }

  function openDelete(document: DocumentRecord) {
    setDetailDocumentId(null);
    setActionError(null);
    setDeleteTarget(document);
  }

  async function handleDelete() {
    if (!deleteTarget) {
      return;
    }
    setActionError(null);
    try {
      await deleteMutation.mutateAsync(deleteTarget);
    } catch (error) {
      const message = resolveDocumentError(error, t);
      setActionError({
        title: t("directory.deleteErrorTitle"),
        message,
      });
      toast.error(message);
      throw error;
    }
  }

  const rows = documentsQuery.data?.data ?? [];
  const meta = documentsQuery.data?.meta;
  const employeeOptions = employeesQuery.data?.data ?? [];
  const showEmployeeFilter = canReadEmployees && coreHrReady && featureEnabled;

  const columns: DataTableColumn<DocumentRecord>[] = [
    {
      id: "document",
      header: t("directory.columns.document"),
      cell: (document) => (
        <div className="min-w-0 space-y-0.5">
          <button
            type="button"
            onClick={() => openDetail(document)}
            className="block max-w-[14rem] truncate text-left text-sm font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {document.name}
          </button>
          <p className="max-w-[14rem] truncate text-xs text-muted-foreground">
            {document.originalName}
          </p>
        </div>
      ),
    },
    {
      id: "category",
      header: t("directory.columns.category"),
      cell: (document) => (
        <Badge variant={DOCUMENT_CATEGORY_BADGE[document.category]}>
          {getCategoryLabel(document.category, t)}
        </Badge>
      ),
    },
    {
      id: "target",
      header: t("directory.columns.target"),
      hideOnMobile: true,
      cell: (document) => (
        <span className="block max-w-[14rem] truncate text-sm text-muted-foreground">
          {getDocumentTargetText(document, t)}
        </span>
      ),
    },
    {
      id: "visibility",
      header: t("directory.columns.visibility"),
      cell: (document) => (
        <Badge variant={DOCUMENT_VISIBILITY_BADGE[document.visibility]}>
          {t(DOCUMENT_VISIBILITY_KEYS[document.visibility])}
        </Badge>
      ),
    },
    {
      id: "size",
      header: t("directory.columns.size"),
      hideOnMobile: true,
      cell: (document) => (
        <span className="whitespace-nowrap text-sm tabular-nums text-muted-foreground">
          {formatDocumentSize(document, locale)}
        </span>
      ),
    },
    {
      id: "uploadedBy",
      header: t("directory.columns.uploadedBy"),
      hideOnMobile: true,
      cell: (document) => (
        <span className="block max-w-[10rem] truncate text-sm text-muted-foreground">
          {document.uploadedBy.name}
        </span>
      ),
    },
    {
      id: "created",
      header: t("directory.columns.created"),
      hideOnMobile: true,
      cell: (document) => (
        <span className="whitespace-nowrap text-sm tabular-nums text-muted-foreground">
          {formatDate(document.createdAt, locale)}
        </span>
      ),
    },
    {
      id: "actions",
      header: t("directory.columns.actions"),
      headerClassName: "text-right",
      className: "text-right",
      cell: (document) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => openDetail(document)}
            aria-label={t("directory.rowActions.view", {
              name: document.name,
            })}
          >
            <Eye aria-hidden="true" />
          </Button>
          {canUpload ? (
            <>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => openEdit(document)}
                aria-label={t("directory.rowActions.edit", {
                  name: document.name,
                })}
              >
                <Pencil aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => openReplace(document)}
                aria-label={t("directory.rowActions.replace", {
                  name: document.name,
                })}
              >
                <RefreshCw aria-hidden="true" />
              </Button>
            </>
          ) : null}
          {canDelete ? (
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-danger-strong hover:bg-danger-subtle"
              onClick={() => openDelete(document)}
              aria-label={t("directory.rowActions.delete", {
                name: document.name,
              })}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  const emptyState = hasFilters ? (
    <EmptyState
      icon={FileText}
      title={t("directory.noMatchesTitle")}
      description={t("directory.noMatchesDescription")}
      action={
        <Button variant="outline" onClick={clearFilters}>
          <X aria-hidden="true" />
          {t("directory.clearFilters")}
        </Button>
      }
    />
  ) : (
    <EmptyState
      icon={FileText}
      title={t("directory.emptyTitle")}
      description={t("directory.emptyDescription")}
      action={
        canUpload ? (
          <Button onClick={() => setUploadOpen(true)}>
            <Upload aria-hidden="true" />
            {t("directory.upload")}
          </Button>
        ) : undefined
      }
    />
  );

  return (
    <div className="flex flex-col gap-6">
      <DocumentsStorageCard />

      {actionError ? (
        <Alert tone="danger">
          <AlertTitle>{actionError.title}</AlertTitle>
          <AlertDescription>{actionError.message}</AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardContent className="flex flex-col gap-4 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <SearchInput
              value={searchInput}
              onChange={(value) => {
                setSearchInput(value.slice(0, DOCUMENT_SEARCH_MAX_LENGTH));
                setPage(1);
              }}
              placeholder={t("directory.searchPlaceholder")}
              ariaLabel={t("directory.searchLabel")}
            />
            <div className="flex flex-wrap items-center gap-2">
              {hasFilters ? (
                <Button variant="ghost" size="sm" onClick={clearFilters}>
                  <X aria-hidden="true" />
                  {t("directory.clearFilters")}
                </Button>
              ) : null}
              {canUpload ? (
                <Button size="sm" onClick={() => setUploadOpen(true)}>
                  <Upload aria-hidden="true" />
                  {t("directory.upload")}
                </Button>
              ) : null}
            </div>
          </div>

          <div
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
            role="group"
            aria-label={t("directory.filtersLabel")}
          >
            <FormField
              htmlFor="document-filter-category"
              label={t("directory.categoryLabel")}
            >
              <Select
                value={categoryFilter}
                onValueChange={(value) => {
                  if (isDocumentCategoryFilter(value)) {
                    setCategoryFilter(value);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger
                  id="document-filter-category"
                  aria-label={t("directory.categoryLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DOCUMENT_CATEGORY_FILTER_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {value === "all"
                        ? t("directory.allCategories")
                        : getCategoryLabel(value, t)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField
              htmlFor="document-filter-visibility"
              label={t("directory.visibilityLabel")}
            >
              <Select
                value={visibilityFilter}
                onValueChange={(value) => {
                  if (isDocumentVisibilityFilter(value)) {
                    setVisibilityFilter(value);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger
                  id="document-filter-visibility"
                  aria-label={t("directory.visibilityLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DOCUMENT_VISIBILITY_FILTER_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {value === "all"
                        ? t("directory.allVisibilities")
                        : t(DOCUMENT_VISIBILITY_KEYS[value])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            {showEmployeeFilter ? (
              <FormField
                htmlFor="document-filter-employee"
                label={t("directory.employeeLabel")}
              >
                <Select
                  value={employeeId || ALL_VALUE}
                  onValueChange={(value) => {
                    setEmployeeId(value === ALL_VALUE ? "" : value);
                    setPage(1);
                  }}
                >
                  <SelectTrigger
                    id="document-filter-employee"
                    aria-label={t("directory.employeeLabel")}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_VALUE}>
                      {t("directory.allEmployees")}
                    </SelectItem>
                    {employeeOptions.map((employee) => (
                      <SelectItem key={employee.id} value={employee.id}>
                        {employee.fullName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
            ) : null}

            <FormField
              htmlFor="document-filter-sort-by"
              label={t("directory.sortByLabel")}
            >
              <Select
                value={sortBy}
                onValueChange={(value) => {
                  if (isDocumentSortBy(value)) {
                    setSortBy(value);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger
                  id="document-filter-sort-by"
                  aria-label={t("directory.sortByLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DOCUMENT_SORT_BY_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(DOCUMENT_SORT_KEYS[value])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField
              htmlFor="document-filter-sort-order"
              label={t("directory.sortOrderLabel")}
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
                  id="document-filter-sort-order"
                  aria-label={t("directory.sortOrderLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="asc">
                    {t("directory.order.ascending")}
                  </SelectItem>
                  <SelectItem value="desc">
                    {t("directory.order.descending")}
                  </SelectItem>
                </SelectContent>
              </Select>
            </FormField>
          </div>
        </CardContent>
      </Card>

      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(document) => document.id}
        isLoading={documentsQuery.isLoading}
        caption={t("directory.caption")}
        errorState={
          documentsQuery.isError ? (
            <ErrorState
              title={t("directory.errorTitle")}
              description={
                documentsQuery.error
                  ? resolveDocumentError(documentsQuery.error, t)
                  : t("errors.generic")
              }
              onRetry={() => void documentsQuery.refetch()}
              retryLabel={tCommon("retry")}
            />
          ) : undefined
        }
        emptyState={emptyState}
        footer={
          meta ? <Pagination meta={meta} onPageChange={setPage} /> : undefined
        }
      />

      <DocumentsUploadSheet
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        onUploaded={() => setPage(1)}
      />
      <DocumentsEditSheet
        document={editingDocument}
        onOpenChange={(open) => {
          if (!open) {
            setEditingDocument(null);
          }
        }}
      />
      <DocumentsReplaceSheet
        document={replacingDocument}
        onOpenChange={(open) => {
          if (!open) {
            setReplacingDocument(null);
          }
        }}
      />
      <DocumentsDetailSheet
        documentId={detailDocumentId}
        onOpenChange={(open) => {
          if (!open) {
            setDetailDocumentId(null);
          }
        }}
        canManage={canUpload}
        canDelete={canDelete}
        onEdit={openEdit}
        onReplace={openReplace}
        onDelete={openDelete}
      />
      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null);
          }
        }}
        title={t("directory.deleteTitle", {
          name: deleteTarget?.name ?? "",
        })}
        description={t("directory.deleteDescription")}
        confirmLabel={t("directory.deleteConfirm")}
        cancelLabel={tCommon("cancel")}
        workingLabel={t("directory.deleteWorking")}
        tone="danger"
        onConfirm={handleDelete}
      />
    </div>
  );
}
