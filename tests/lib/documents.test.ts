import { describe, expect, it, vi } from "vitest";
import { createTranslator } from "next-intl";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import { ApiError, NetworkError } from "@/lib/api/errors";
import { queryKeys } from "@/lib/queries/keys";
import type { DocumentRecord } from "@/types/api";
import {
  AVATAR_FILE_ACCEPT,
  DOCUMENT_APPLICANT_OPTIONS_QUERY,
  DOCUMENT_CATEGORY_FILTER_VALUES,
  DOCUMENT_CATEGORY_VALUES,
  DOCUMENT_EMPLOYEE_OPTIONS_QUERY,
  DOCUMENT_FILE_ACCEPT,
  DOCUMENT_FILE_RULES,
  DOCUMENT_SORT_KEYS,
  DOCUMENT_SORT_BY_VALUES,
  DOCUMENT_VISIBILITY_FILTER_VALUES,
  DOCUMENT_VISIBILITY_KEYS,
  DOCUMENT_VISIBILITY_VALUES,
  DOCUMENTS_PAGE_SIZE,
  MAX_AVATAR_SIZE_BYTES,
  MAX_DOCUMENT_SIZE_BYTES,
  isDocumentCategory,
  isDocumentCategoryFilter,
  isDocumentSortBy,
  isDocumentSortOrder,
  isDocumentVisibility,
  isDocumentVisibilityFilter,
} from "@/features/documents/documents-config";
import { resolveDocumentError } from "@/features/documents/documents-errors";
import {
  DOCUMENT_CATEGORY_AUTO,
  createDocumentEditSchema,
  createDocumentUploadSchema,
} from "@/features/documents/documents-schemas";
import {
  applicantDisplayName,
  buildDocumentListQuery,
  defaultDocumentUploadFormValues,
  documentEditFormValuesToInput,
  documentToEditFormValues,
  documentUploadFormValuesToFields,
  employeeDisplayName,
  formatDocumentDimensions,
  formatDocumentSize,
  getCategoryLabel,
  getDocumentInvalidationKeys,
  getDocumentTargetText,
  hasDocumentFilters,
  isAbortError,
  isImageDocument,
  isSafeSignedUrl,
  openSignedDocumentLink,
  validateAvatarFile,
  validateDocumentFile,
  validateUploadFile,
} from "@/features/documents/documents-utils";

const t = createTranslator<Record<string, unknown>, "documents">({
  locale: "en",
  messages: enMessages,
  namespace: "documents",
});

function flattenKeys(value: unknown, prefix = ""): Record<string, string> {
  if (typeof value === "string") {
    return { [prefix]: value };
  }
  if (!value || typeof value !== "object") {
    return {};
  }
  const result: Record<string, string> = {};
  for (const [key, child] of Object.entries(value)) {
    const nextPrefix = prefix ? `${prefix}.${key}` : key;
    Object.assign(result, flattenKeys(child, nextPrefix));
  }
  return result;
}

function placeholdersFor(value: string): string[] {
  return [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "").sort();
}

const documentFixture: DocumentRecord = {
  id: "doc-1",
  name: "Employment contract",
  originalName: "contract.pdf",
  mimeType: "application/pdf",
  extension: "pdf",
  sizeBytes: 2048,
  category: "EMPLOYEE_DOCUMENT",
  visibility: "PRIVATE",
  deliveryType: "private",
  resourceType: "raw",
  format: "pdf",
  width: null,
  height: null,
  secureUrl: null,
  metadata: null,
  employeeId: "emp-1",
  employee: {
    id: "emp-1",
    firstName: "Ada",
    lastName: "Lovelace",
    employeeCode: "EMP-001",
  },
  applicantId: null,
  applicant: null,
  uploadedByUserId: "user-1",
  uploadedBy: {
    id: "user-1",
    name: "Grace Hopper",
    email: "grace@example.com",
    role: "HR_MANAGER",
  },
  createdAt: "2026-01-10T10:00:00.000Z",
  updatedAt: "2026-02-10T10:00:00.000Z",
};

describe("documents message catalogs", () => {
  it("keeps identical keys and placeholders across en, bn and hi", () => {
    const en = flattenKeys(enMessages.documents);
    const bn = flattenKeys(bnMessages.documents);
    const hi = flattenKeys(hiMessages.documents);

    expect(Object.keys(bn).sort()).toEqual(Object.keys(en).sort());
    expect(Object.keys(hi).sort()).toEqual(Object.keys(en).sort());

    for (const key of Object.keys(en)) {
      const expected = placeholdersFor(en[key] ?? "");
      expect(placeholdersFor(bn[key] ?? "")).toEqual(expected);
      expect(placeholdersFor(hi[key] ?? "")).toEqual(expected);
    }

    for (const locale of [enMessages, bnMessages, hiMessages]) {
      expect(Object.keys(locale.meta.pages.documents).sort()).toEqual([
        "description",
        "title",
      ]);
    }
  });
});

describe("documents config", () => {
  it("matches the backend document values and file rules", () => {
    expect(DOCUMENTS_PAGE_SIZE).toBe(10);
    expect(DOCUMENT_CATEGORY_VALUES).toEqual([
      "EMPLOYEE_DOCUMENT",
      "PROFILE_IMAGE",
      "APPLICANT_RESUME",
      "ORGANIZATION_DOCUMENT",
      "OTHER",
    ]);
    expect(DOCUMENT_CATEGORY_FILTER_VALUES).toEqual([
      "all",
      ...DOCUMENT_CATEGORY_VALUES,
    ]);
    expect(DOCUMENT_VISIBILITY_VALUES).toEqual(["PRIVATE", "PUBLIC"]);
    expect(DOCUMENT_VISIBILITY_FILTER_VALUES).toEqual([
      "all",
      ...DOCUMENT_VISIBILITY_VALUES,
    ]);
    expect(DOCUMENT_SORT_BY_VALUES).toEqual(["createdAt", "name", "sizeBytes"]);
    expect(Object.keys(DOCUMENT_SORT_KEYS).sort()).toEqual(
      [...DOCUMENT_SORT_BY_VALUES].sort(),
    );
    expect(Object.keys(DOCUMENT_VISIBILITY_KEYS).sort()).toEqual(
      [...DOCUMENT_VISIBILITY_VALUES].sort(),
    );

    expect(DOCUMENT_FILE_RULES.map((rule) => rule.extension)).toEqual([
      "jpg",
      "jpeg",
      "png",
      "gif",
      "webp",
      "pdf",
      "docx",
      "doc",
    ]);
    expect(DOCUMENT_FILE_ACCEPT).toContain(".pdf");
    expect(DOCUMENT_FILE_ACCEPT).toContain("application/pdf");
    expect(AVATAR_FILE_ACCEPT).toContain("image/webp");
    expect(AVATAR_FILE_ACCEPT).not.toContain(".pdf");

    expect(DOCUMENT_EMPLOYEE_OPTIONS_QUERY).toEqual({
      page: 1,
      limit: 100,
      sortBy: "firstName",
      sortOrder: "asc",
    });
    expect(DOCUMENT_APPLICANT_OPTIONS_QUERY).toEqual({
      page: 1,
      limit: 100,
      sortBy: "createdAt",
      sortOrder: "desc",
    });
    expect(MAX_DOCUMENT_SIZE_BYTES).toBe(10 * 1024 * 1024);
    expect(MAX_AVATAR_SIZE_BYTES).toBe(5 * 1024 * 1024);
  });

  it("guards with the expected key type", () => {
    expect(isDocumentCategory("PROFILE_IMAGE")).toBe(true);
    expect(isDocumentCategory("profile_image")).toBe(false);
    expect(isDocumentCategoryFilter("all")).toBe(true);
    expect(isDocumentCategoryFilter("PROFILE_IMAGE")).toBe(true);
    expect(isDocumentCategoryFilter("ALL")).toBe(false);
    expect(isDocumentVisibility("PUBLIC")).toBe(true);
    expect(isDocumentVisibility("public")).toBe(false);
    expect(isDocumentVisibilityFilter("all")).toBe(true);
    expect(isDocumentVisibilityFilter("PRIVATE")).toBe(true);
    expect(isDocumentVisibilityFilter("hidden")).toBe(false);
    expect(isDocumentSortBy("sizeBytes")).toBe(true);
    expect(isDocumentSortBy("updatedAt")).toBe(false);
    expect(isDocumentSortOrder("asc")).toBe(true);
    expect(isDocumentSortOrder("desc")).toBe(true);
    expect(isDocumentSortOrder("ascending")).toBe(false);
  });
});

describe("documents schemas", () => {
  const uploadSchema = createDocumentUploadSchema(t);
  const editSchema = createDocumentEditSchema(t);

  it("accepts defaults and trims names and target ids", () => {
    expect(uploadSchema.safeParse(defaultDocumentUploadFormValues()).success).toBe(
      true,
    );
    const parsed = uploadSchema.safeParse({
      name: "  Contract  ",
      category: DOCUMENT_CATEGORY_AUTO,
      visibility: "PUBLIC",
      targetType: "employee",
      employeeId: "  emp-1  ",
      applicantId: "",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.name).toBe("Contract");
      expect(parsed.data.employeeId).toBe("emp-1");
    }
  });

  it("rejects overlong names and missing targets", () => {
    const tooLong = uploadSchema.safeParse({
      ...defaultDocumentUploadFormValues(),
      name: "N".repeat(201),
    });
    expect(tooLong.success).toBe(false);
    if (!tooLong.success) {
      expect(tooLong.error.issues[0]?.message).toBe(
        "Display name must be 200 characters or fewer.",
      );
    }

    const missingEmployee = uploadSchema.safeParse({
      ...defaultDocumentUploadFormValues(),
      targetType: "employee",
    });
    expect(missingEmployee.success).toBe(false);
    if (!missingEmployee.success) {
      expect(missingEmployee.error.issues[0]?.path).toEqual(["employeeId"]);
      expect(missingEmployee.error.issues[0]?.message).toBe(
        enMessages.documents.form.validation.employeeRequired,
      );
    }

    const missingApplicant = uploadSchema.safeParse({
      ...defaultDocumentUploadFormValues(),
      targetType: "applicant",
    });
    expect(missingApplicant.success).toBe(false);
    if (!missingApplicant.success) {
      expect(missingApplicant.error.issues[0]?.path).toEqual(["applicantId"]);
      expect(missingApplicant.error.issues[0]?.message).toBe(
        enMessages.documents.form.validation.applicantRequired,
      );
    }
  });

  it("validates edit names and categories", () => {
    expect(
      editSchema.safeParse({ name: "  Renamed  ", category: "OTHER" }).success,
    ).toBe(true);
    expect(editSchema.safeParse({ name: "   ", category: "OTHER" }).success).toBe(
      false,
    );
    expect(
      editSchema.safeParse({ name: "N".repeat(201), category: "OTHER" }).success,
    ).toBe(false);
    expect(
      editSchema.safeParse({ name: "Valid", category: "PROFILE_PHOTO" }).success,
    ).toBe(false);
  });
});

describe("documents utils", () => {
  it("builds list queries with trimmed filters and safe page bounds", () => {
    expect(
      buildDocumentListQuery({
        page: 2,
        search: "  contract  ",
        category: "EMPLOYEE_DOCUMENT",
        visibility: "PRIVATE",
        employeeId: "emp-1",
        sortBy: "name",
        sortOrder: "asc",
      }),
    ).toEqual({
      page: 2,
      limit: 10,
      category: "EMPLOYEE_DOCUMENT",
      visibility: "PRIVATE",
      employeeId: "emp-1",
      search: "contract",
      sortBy: "name",
      sortOrder: "asc",
    });

    expect(
      buildDocumentListQuery({
        page: 0,
        search: "   ",
        category: "all",
        visibility: "all",
        employeeId: "",
        sortBy: "createdAt",
        sortOrder: "desc",
      }),
    ).toEqual({
      page: 1,
      limit: 10,
      sortBy: "createdAt",
      sortOrder: "desc",
    });

    expect(
      buildDocumentListQuery({
        page: 1.9,
        search: "",
        category: "all",
        visibility: "all",
        employeeId: "",
        sortBy: "sizeBytes",
        sortOrder: "desc",
      }).page,
    ).toBe(1);
  });

  it("detects filters and computes invalidation keys", () => {
    expect(
      hasDocumentFilters({
        search: "  ",
        category: "all",
        visibility: "all",
        employeeId: "",
      }),
    ).toBe(false);
    expect(
      hasDocumentFilters({
        search: "contract",
        category: "all",
        visibility: "all",
        employeeId: "",
      }),
    ).toBe(true);
    expect(
      hasDocumentFilters({
        search: "",
        category: "all",
        visibility: "all",
        employeeId: "emp-1",
      }),
    ).toBe(true);

    expect(getDocumentInvalidationKeys()).toEqual([queryKeys.documents.all]);
    expect(
      getDocumentInvalidationKeys({
        documentId: "doc-1",
        includeStorage: true,
      }),
    ).toEqual([
      queryKeys.documents.all,
      queryKeys.documents.detail("doc-1"),
      queryKeys.subscription,
    ]);
  });

  it("maps upload and edit form values to backend payloads", () => {
    expect(defaultDocumentUploadFormValues()).toEqual({
      name: "",
      category: DOCUMENT_CATEGORY_AUTO,
      visibility: "PRIVATE",
      targetType: "organization",
      employeeId: "",
      applicantId: "",
    });

    expect(
      documentUploadFormValuesToFields({
        name: "  ",
        category: DOCUMENT_CATEGORY_AUTO,
        visibility: "PRIVATE",
        targetType: "organization",
        employeeId: "",
        applicantId: "",
      }),
    ).toEqual({ visibility: "PRIVATE" });

    expect(
      documentUploadFormValuesToFields({
        name: "  Contract  ",
        category: "PROFILE_IMAGE",
        visibility: "PUBLIC",
        targetType: "employee",
        employeeId: "  emp-1 ",
        applicantId: "applicant-ignored",
      }),
    ).toEqual({
      visibility: "PUBLIC",
      name: "Contract",
      category: "PROFILE_IMAGE",
      employeeId: "emp-1",
    });

    expect(
      documentUploadFormValuesToFields({
        name: "",
        category: DOCUMENT_CATEGORY_AUTO,
        visibility: "PRIVATE",
        targetType: "applicant",
        employeeId: "employee-ignored",
        applicantId: " app-1 ",
      }),
    ).toEqual({
      visibility: "PRIVATE",
      applicantId: "app-1",
    });

    expect(documentToEditFormValues(documentFixture)).toEqual({
      name: "Employment contract",
      category: "EMPLOYEE_DOCUMENT",
    });
    expect(
      documentEditFormValuesToInput({
        name: "  Renamed  ",
        category: "OTHER",
      }),
    ).toEqual({ name: "Renamed", category: "OTHER" });
  });

  it("validates document and avatar files", () => {
    const pdf = new File(["pdf"], "contract.pdf", {
      type: "application/pdf",
    });
    const image = new File(["img"], "photo.PNG", { type: "image/png" });
    const text = new File(["text"], "notes.txt", { type: "text/plain" });
    const mismatched = new File(["img"], "photo.jpg", { type: "image/png" });
    const empty = new File([], "empty.pdf", { type: "application/pdf" });
    const tooLarge = new File(["x"], "large.pdf", {
      type: "application/pdf",
    });
    Object.defineProperty(tooLarge, "size", { value: MAX_DOCUMENT_SIZE_BYTES + 1 });
    const largeAvatar = new File(["x"], "large.png", { type: "image/png" });
    Object.defineProperty(largeAvatar, "size", { value: MAX_AVATAR_SIZE_BYTES + 1 });

    expect(validateDocumentFile(null)).toBe("required");
    expect(validateDocumentFile(pdf)).toBeNull();
    expect(validateDocumentFile(image)).toBeNull();
    expect(validateDocumentFile(text)).toBe("invalidFileType");
    expect(validateDocumentFile(mismatched)).toBe("invalidFileType");
    expect(validateDocumentFile(empty)).toBe("emptyFile");
    expect(validateDocumentFile(tooLarge)).toBe("fileTooLarge");
    expect(validateDocumentFile(pdf, { profileImage: true })).toBe("imageOnly");
    expect(validateDocumentFile(image, { profileImage: true })).toBeNull();

    expect(validateAvatarFile(null)).toBe("required");
    expect(validateAvatarFile(image)).toBeNull();
    expect(validateAvatarFile(pdf)).toBe("imageOnly");
    expect(validateAvatarFile(largeAvatar)).toBe("fileTooLarge");

    expect(
      validateUploadFile(
        new File(["x"], "doc.docx", {
          type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        }),
        { maxBytes: MAX_DOCUMENT_SIZE_BYTES },
      ),
    ).toBeNull();
    expect(
      validateUploadFile(new File(["x"], "no-extension", { type: "" }), {
        maxBytes: MAX_DOCUMENT_SIZE_BYTES,
      }),
    ).toBe("invalidFileType");
  });

  it("formats document presentation helpers", () => {
    expect(isImageDocument(documentFixture)).toBe(false);
    expect(
      isImageDocument({ ...documentFixture, mimeType: "image/webp" }),
    ).toBe(true);
    expect(employeeDisplayName({ firstName: "Ada", lastName: "Lovelace" })).toBe(
      "Ada Lovelace",
    );
    expect(applicantDisplayName({ firstName: "Alan", lastName: "Turing" })).toBe(
      "Alan Turing",
    );

    expect(getDocumentTargetText(documentFixture, t)).toBe("Ada Lovelace (EMP-001)");
    expect(
      getDocumentTargetText(
        {
          ...documentFixture,
          employeeId: null,
          employee: null,
          applicantId: "app-1",
          applicant: {
            id: "app-1",
            firstName: "Alan",
            lastName: "Turing",
            email: "alan@example.com",
          },
        },
        t,
      ),
    ).toBe("Alan Turing (alan@example.com)");
    expect(
      getDocumentTargetText(
        {
          ...documentFixture,
          employeeId: null,
          employee: null,
        },
        t,
      ),
    ).toBe(enMessages.documents.targets.unattached);

    expect(formatDocumentDimensions(documentFixture, "en", t)).toBe(
      enMessages.documents.placeholders.notSet,
    );
    expect(
      formatDocumentDimensions(
        { ...documentFixture, width: 1200, height: 800 },
        "en",
        t,
      ),
    ).toBe("1,200 × 800 px");
    expect(formatDocumentSize(documentFixture, "en")).toContain("2");
    expect(getCategoryLabel("PROFILE_IMAGE", t)).toBe(
      enMessages.documents.categories.profileImage,
    );
  });

  it("validates signed URLs and opens only safe links", () => {
    expect(isSafeSignedUrl("https://res.cloudinary.com/demo/file.pdf")).toBe(true);
    expect(isSafeSignedUrl("http://localhost:5000/file.pdf")).toBe(true);
    expect(isSafeSignedUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeSignedUrl("data:text/html,hi")).toBe(false);
    expect(isSafeSignedUrl("/documents/doc-1/download")).toBe(false);
    expect(isSafeSignedUrl("https://user:pass@example.com/file.pdf")).toBe(false);
    expect(isSafeSignedUrl("not a url")).toBe(false);
    expect(isSafeSignedUrl(null)).toBe(false);
    expect(isSafeSignedUrl("")).toBe(false);

    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    expect(openSignedDocumentLink("javascript:alert(1)", { action: "download" })).toBe(
      false,
    );
    expect(clickSpy).not.toHaveBeenCalled();

    expect(
      openSignedDocumentLink("https://example.com/file.pdf", {
        action: "download",
        filename: "contract.pdf",
      }),
    ).toBe(true);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    clickSpy.mockRestore();

    expect(isAbortError(new DOMException("aborted", "AbortError"))).toBe(true);
    expect(isAbortError(new Error("aborted"))).toBe(false);
  });
});

describe("document error resolution", () => {
  it("localizes known codes, preserves backend details, and maps network failures", () => {
    expect(
      resolveDocumentError(
        new ApiError({
          status: 403,
          code: "PLAN_LIMIT_REACHED",
          message: "Storage full",
        }),
        t,
      ),
    ).toBe(enMessages.documents.errors.codes.PLAN_LIMIT_REACHED);

    expect(
      resolveDocumentError(
        new ApiError({
          status: 400,
          code: "UNKNOWN_CODE",
          message: "Backend message",
        }),
        t,
      ),
    ).toBe("Backend message");

    expect(
      resolveDocumentError(
        new ApiError({
          status: 422,
          code: "VALIDATION_ERROR",
          message: "Validation failed",
          errors: [{ message: "Name is required" }],
        }),
        t,
      ),
    ).toBe(enMessages.documents.errors.codes.VALIDATION_ERROR);

    expect(resolveDocumentError(new NetworkError(), t)).toBe(
      enMessages.documents.errors.network,
    );
    expect(resolveDocumentError(new Error("boom"), t)).toBe(
      enMessages.documents.errors.generic,
    );
  });
});
