"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Download,
  Eye,
  FileText,
  Loader2,
  Pencil,
  RefreshCw,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Link } from "@/i18n/navigation";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import {
  isApiError,
  isFeatureUnavailableError,
  isForbiddenError,
} from "@/lib/api/errors";
import { getDocument, getDocumentDownloadLink } from "@/lib/api/documents";
import { useAuth } from "@/lib/auth/auth-context";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { useSubscription } from "@/lib/subscription/subscription-context";
import { formatDate } from "@/lib/utils/format";
import type { DocumentRecord } from "@/types/api";
import {
  DOCUMENT_CATEGORY_BADGE,
  DOCUMENT_VISIBILITY_BADGE,
  DOCUMENT_VISIBILITY_KEYS,
} from "./documents-config";
import { resolveDocumentError } from "./documents-errors";
import {
  formatDocumentDimensions,
  formatDocumentSize,
  getCategoryLabel,
  getDocumentTargetText,
  isImageDocument,
  isSafeSignedUrl,
  openSignedDocumentLink,
} from "./documents-utils";

interface DocumentsDetailContentProps {
  documentId: string;
  canManage: boolean;
  canDelete: boolean;
  onEdit?: (document: DocumentRecord) => void;
  onReplace?: (document: DocumentRecord) => void;
  onDelete?: (document: DocumentRecord) => void;
}

interface LinkErrorState {
  title: string;
  message: string;
}

function DocumentsDetailContent({
  documentId,
  canManage,
  canDelete,
  onEdit,
  onReplace,
  onDelete,
}: DocumentsDetailContentProps) {
  const t = useTranslations("documents");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const { can } = useAuth();
  const {
    overview,
    hasFeature,
    isLoading: subscriptionLoading,
  } = useSubscription();
  const [linkPending, setLinkPending] = useState<"preview" | "download" | null>(
    null,
  );
  const [linkError, setLinkError] = useState<LinkErrorState | null>(null);

  const canRead = can(PERMISSIONS.DOCUMENT_READ);
  const featureAllowed = !overview || hasFeature("documents");
  const enabled =
    Boolean(documentId) &&
    canRead &&
    !subscriptionLoading &&
    featureAllowed;

  const documentQuery = useQuery({
    queryKey: queryKeys.documents.detail(documentId),
    queryFn: () => getDocument(documentId),
    enabled,
    retry: false,
    staleTime: 15_000,
  });

  async function handleOpenLink(action: "preview" | "download") {
    const document = documentQuery.data;
    if (!document || linkPending) {
      return;
    }
    setLinkError(null);
    setLinkPending(action);
    try {
      const link = await getDocumentDownloadLink(document.id);
      if (!isSafeSignedUrl(link.url)) {
        const message = t("directory.invalidLink");
        setLinkError({ title: t("directory.invalidLinkTitle"), message });
        toast.error(message);
        return;
      }
      const opened = openSignedDocumentLink(link.url, {
        action,
        filename: document.originalName,
      });
      if (!opened) {
        const message = t("directory.invalidLink");
        setLinkError({ title: t("directory.invalidLinkTitle"), message });
        toast.error(message);
        return;
      }
      toast.success(
        action === "preview"
          ? t("directory.previewReady")
          : t("directory.downloadReady"),
      );
    } catch (error) {
      const message = resolveDocumentError(error, t);
      setLinkError({ title: t("directory.linkErrorTitle"), message });
      toast.error(message);
    } finally {
      setLinkPending(null);
    }
  }

  if (documentQuery.isLoading) {
    return (
      <>
        <SheetHeader>
          <SheetTitle>{t("detail.title")}</SheetTitle>
          <SheetDescription>{t("detail.description")}</SheetDescription>
        </SheetHeader>
        <SheetBody
          className="space-y-4 overflow-y-auto"
          role="status"
          aria-live="polite"
        >
          <span className="sr-only">{t("detail.loading")}</span>
          <div className="flex flex-wrap items-center gap-2">
            <Skeleton className="h-7 w-24 rounded-full" />
            <Skeleton className="h-7 w-20 rounded-full" />
          </div>
          <Skeleton className="h-32 w-full rounded-xl" />
          <div className="grid gap-3 sm:grid-cols-2">
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} className="h-16 w-full rounded-lg" />
            ))}
          </div>
        </SheetBody>
      </>
    );
  }

  if (documentQuery.isError || !documentQuery.data) {
    const error = documentQuery.error;
    const notFound =
      isApiError(error) &&
      (error.code === "DOCUMENT_NOT_FOUND" || error.status === 404);
    const featureUnavailable = isFeatureUnavailableError(error);
    const forbidden = isForbiddenError(error);

    return (
      <>
        <SheetHeader>
          <SheetTitle>{t("detail.title")}</SheetTitle>
          <SheetDescription>{t("detail.description")}</SheetDescription>
        </SheetHeader>
        <SheetBody className="overflow-y-auto">
          {notFound ? (
            <EmptyState
              icon={FileText}
              title={t("detail.notFoundTitle")}
              description={t("detail.notFoundDescription")}
            />
          ) : featureUnavailable ? (
            <EmptyState
              icon={ShieldAlert}
              title={t("access.featureTitle")}
              description={t("access.featureDescription")}
              action={
                <Button asChild variant="outline">
                  <Link href="/settings/subscription">
                    {t("access.featureAction")}
                  </Link>
                </Button>
              }
            />
          ) : forbidden ? (
            <EmptyState
              icon={ShieldAlert}
              title={t("access.title")}
              description={t("access.description")}
            />
          ) : (
            <ErrorState
              title={t("detail.errorTitle")}
              description={
                error ? resolveDocumentError(error, t) : t("errors.generic")
              }
              onRetry={() => void documentQuery.refetch()}
              retryLabel={tCommon("retry")}
            />
          )}
        </SheetBody>
      </>
    );
  }

  const document = documentQuery.data;
  const isImage = isImageDocument(document);
  const publicImageUrl =
    document.visibility === "PUBLIC" && isImage && isSafeSignedUrl(document.secureUrl)
      ? document.secureUrl
      : null;

  return (
    <>
      <SheetHeader>
        <SheetTitle>{document.name}</SheetTitle>
        <SheetDescription>{t("detail.description")}</SheetDescription>
      </SheetHeader>
      <SheetBody className="space-y-6 overflow-y-auto">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={DOCUMENT_CATEGORY_BADGE[document.category]}
              size="lg"
            >
              {getCategoryLabel(document.category, t)}
            </Badge>
            <Badge
              variant={DOCUMENT_VISIBILITY_BADGE[document.visibility]}
              size="lg"
            >
              {t(DOCUMENT_VISIBILITY_KEYS[document.visibility])}
            </Badge>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleOpenLink("preview")}
              disabled={linkPending !== null}
            >
              {linkPending === "preview" ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Eye aria-hidden="true" />
              )}
              {t("detail.actions.preview")}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleOpenLink("download")}
              disabled={linkPending !== null}
            >
              {linkPending === "download" ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Download aria-hidden="true" />
              )}
              {t("detail.actions.download")}
            </Button>
            {canManage ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onReplace?.(document)}
                  disabled={!onReplace}
                >
                  <RefreshCw aria-hidden="true" />
                  {t("detail.actions.replace")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onEdit?.(document)}
                  disabled={!onEdit}
                >
                  <Pencil aria-hidden="true" />
                  {t("detail.actions.edit")}
                </Button>
              </>
            ) : null}
            {canDelete ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-danger-strong hover:bg-danger-subtle"
                onClick={() => onDelete?.(document)}
                disabled={!onDelete}
              >
                <Trash2 aria-hidden="true" />
                {t("detail.actions.delete")}
              </Button>
            ) : null}
          </div>
        </div>

        {linkError ? (
          <Alert tone="danger">
            <AlertTitle>{linkError.title}</AlertTitle>
            <AlertDescription>{linkError.message}</AlertDescription>
          </Alert>
        ) : null}

        <section aria-labelledby="document-file-title" className="space-y-3">
          <h2
            id="document-file-title"
            className="font-display text-base font-semibold tracking-tight text-foreground"
          >
            {t("detail.fileTitle")}
          </h2>
          {publicImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={publicImageUrl}
              alt={t("detail.publicPreviewAlt", { name: document.name })}
              className="max-h-64 w-full rounded-xl border border-border bg-surface-secondary object-contain p-2"
            />
          ) : (
            <div className="flex items-center gap-3 rounded-xl border border-border bg-surface-secondary p-4">
              <span
                aria-hidden="true"
                className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary"
              >
                <FileText className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">
                  {document.originalName}
                </p>
                <p className="text-xs text-muted-foreground">
                  {document.mimeType} · {formatDocumentSize(document, locale)}
                </p>
              </div>
            </div>
          )}
          <p className="text-xs leading-relaxed text-muted-foreground">
            {document.visibility === "PRIVATE"
              ? t("detail.privateNotice")
              : t("detail.publicNotice")}
          </p>
        </section>

        <section
          aria-labelledby="document-details-title"
          className="space-y-4 border-t border-border pt-5"
        >
          <h2
            id="document-details-title"
            className="font-display text-base font-semibold tracking-tight text-foreground"
          >
            {t("detail.detailsTitle")}
          </h2>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("detail.fields.name")}
              </dt>
              <dd className="mt-1 break-words text-sm font-medium text-foreground">
                {document.name}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("detail.fields.originalName")}
              </dt>
              <dd className="mt-1 break-words text-sm font-medium text-foreground">
                {document.originalName}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("detail.fields.category")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {getCategoryLabel(document.category, t)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("detail.fields.visibility")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                {t(DOCUMENT_VISIBILITY_KEYS[document.visibility])}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("detail.fields.size")}
              </dt>
              <dd className="mt-1 text-sm font-medium tabular-nums text-foreground">
                {formatDocumentSize(document, locale)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("detail.fields.mimeType")}
              </dt>
              <dd className="mt-1 break-all text-sm font-medium text-foreground">
                {document.mimeType}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("detail.fields.target")}
              </dt>
              <dd className="mt-1 break-words text-sm font-medium text-foreground">
                {getDocumentTargetText(document, t)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("detail.fields.uploadedBy")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-foreground">
                <span className="block break-words">{document.uploadedBy.name}</span>
                <span className="block break-all text-xs text-muted-foreground">
                  {document.uploadedBy.email}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("detail.fields.createdAt")}
              </dt>
              <dd className="mt-1 text-sm font-medium tabular-nums text-foreground">
                {formatDate(document.createdAt, locale)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("detail.fields.updatedAt")}
              </dt>
              <dd className="mt-1 text-sm font-medium tabular-nums text-foreground">
                {formatDate(document.updatedAt, locale)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("detail.fields.dimensions")}
              </dt>
              <dd className="mt-1 text-sm font-medium tabular-nums text-foreground">
                {formatDocumentDimensions(document, locale, t)}
              </dd>
            </div>
          </dl>
        </section>
      </SheetBody>
    </>
  );
}

interface DocumentsDetailSheetProps {
  documentId: string | null;
  onOpenChange: (open: boolean) => void;
  canManage?: boolean;
  canDelete?: boolean;
  onEdit?: (document: DocumentRecord) => void;
  onReplace?: (document: DocumentRecord) => void;
  onDelete?: (document: DocumentRecord) => void;
}

export function DocumentsDetailSheet({
  documentId,
  onOpenChange,
  canManage = false,
  canDelete = false,
  onEdit,
  onReplace,
  onDelete,
}: DocumentsDetailSheetProps) {
  return (
    <Sheet open={documentId !== null} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="overflow-hidden sm:max-w-2xl">
        {documentId ? (
          <DocumentsDetailContent
            key={documentId}
            documentId={documentId}
            canManage={canManage}
            canDelete={canDelete}
            onEdit={onEdit}
            onReplace={onReplace}
            onDelete={onDelete}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
