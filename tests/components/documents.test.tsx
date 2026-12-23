import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  configure,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render";
import { DocumentsPage } from "@/features/documents/documents-page";
import type { Locale } from "@/i18n/routing";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import { ApiError, NetworkError } from "@/lib/api/errors";
import {
  deleteDocument,
  getDocument,
  getDocumentDownloadLink,
  getDocuments,
  replaceDocumentFile,
  updateDocument,
  uploadAvatar,
  uploadDocument,
} from "@/lib/api/documents";
import { getEmployees } from "@/lib/api/employees";
import { getApplicants } from "@/lib/api/recruitment";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import type {
  Applicant,
  DocumentRecord,
  Employee,
  FeatureKey,
  PaginationMeta,
  SubscriptionOverview,
} from "@/types/api";
import {
  DOCUMENT_APPLICANT_OPTIONS_QUERY,
  DOCUMENT_EMPLOYEE_OPTIONS_QUERY,
} from "@/features/documents/documents-config";

configure({ asyncUtilTimeout: 5000 });

const authState = vi.hoisted(() => ({
  permissions: [] as string[],
  user: null as {
    id: string;
    name: string;
    email: string;
    employeeId: string | null;
    avatarUrl: string | null;
  } | null,
  reloadSession: vi.fn(),
}));
const subscriptionState = vi.hoisted(() => ({
  overview: null as SubscriptionOverview | null,
  isLoading: false,
}));
const toastSuccess = vi.hoisted(() => vi.fn());
const toastError = vi.hoisted(() => vi.fn());

vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), back: vi.fn() }),
}));

vi.mock("@/lib/auth/auth-context", () => ({
  useAuth: () => ({
    can: (permission: string) => authState.permissions.includes(permission),
    user: authState.user,
    reloadSession: authState.reloadSession,
  }),
}));

vi.mock("@/lib/subscription/subscription-context", () => ({
  useSubscription: () => ({
    overview: subscriptionState.overview,
    features: subscriptionState.overview?.features ?? [],
    hasFeature: (feature: string) =>
      subscriptionState.overview?.features.some((value) => value === feature) ??
      false,
    isLoading: subscriptionState.isLoading,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock("@/lib/api/documents", () => ({
  getDocuments: vi.fn(),
  getDocument: vi.fn(),
  uploadDocument: vi.fn(),
  replaceDocumentFile: vi.fn(),
  updateDocument: vi.fn(),
  deleteDocument: vi.fn(),
  getDocumentDownloadLink: vi.fn(),
  uploadAvatar: vi.fn(),
}));

vi.mock("@/lib/api/employees", () => ({
  getEmployees: vi.fn(),
}));

vi.mock("@/lib/api/recruitment", () => ({
  getApplicants: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

const mockedGetDocuments = vi.mocked(getDocuments);
const mockedGetDocument = vi.mocked(getDocument);
const mockedUploadDocument = vi.mocked(uploadDocument);
const mockedReplaceDocumentFile = vi.mocked(replaceDocumentFile);
const mockedUpdateDocument = vi.mocked(updateDocument);
const mockedDeleteDocument = vi.mocked(deleteDocument);
const mockedGetDocumentDownloadLink = vi.mocked(getDocumentDownloadLink);
const mockedUploadAvatar = vi.mocked(uploadAvatar);
const mockedGetEmployees = vi.mocked(getEmployees);
const mockedGetApplicants = vi.mocked(getApplicants);

const ALL_PERMISSIONS = [
  PERMISSIONS.DOCUMENT_READ,
  PERMISSIONS.DOCUMENT_UPLOAD,
  PERMISSIONS.DOCUMENT_DELETE,
  PERMISSIONS.DOCUMENT_SELF,
  PERMISSIONS.EMPLOYEE_READ,
  PERMISSIONS.RECRUITMENT_READ,
];

function makeEmployee(
  id: string,
  code: string,
  firstName: string,
  lastName: string,
): Employee {
  return {
    id,
    employeeCode: code,
    firstName,
    lastName,
    fullName: `${firstName} ${lastName}`,
    email: `${firstName.toLowerCase()}@example.com`,
    phone: null,
    dateOfBirth: null,
    gender: null,
    dateOfJoining: "2024-01-01",
    dateOfLeaving: null,
    employmentStatus: "ACTIVE",
    employmentType: "FULL_TIME",
    departmentId: "dep-1",
    department: { id: "dep-1", name: "Engineering" },
    designationId: null,
    designation: null,
    managerId: null,
    manager: null,
    shiftId: null,
    shift: null,
    userId: "user-1",
    user: null,
    address: null,
    city: null,
    state: null,
    country: null,
    postalCode: null,
    emergencyContactName: null,
    emergencyContactPhone: null,
    createdAt: "2024-01-01T08:00:00.000Z",
    updatedAt: "2024-01-01T08:00:00.000Z",
    deletedAt: null,
  };
}

const employeesFixture: Employee[] = [
  makeEmployee("emp-1", "EMP-001", "Ada", "Lovelace"),
  makeEmployee("emp-2", "EMP-002", "Bernard", "Lowe"),
];

const applicantsFixture: Applicant[] = [
  {
    id: "app-1",
    jobOpeningId: "job-1",
    jobOpening: {
      id: "job-1",
      title: "Frontend Engineer",
      status: "OPEN",
      departmentId: "dep-1",
      department: { id: "dep-1", name: "Engineering" },
    },
    firstName: "Alan",
    lastName: "Turing",
    fullName: "Alan Turing",
    email: "alan@example.com",
    phone: null,
    stage: "SCREENING",
    source: null,
    rating: null,
    notes: null,
    appliedAt: "2026-01-05T09:00:00.000Z",
    hiredAt: null,
    createdAt: "2026-01-05T09:00:00.000Z",
    updatedAt: "2026-01-06T09:00:00.000Z",
  },
];

const privatePdfDocument: DocumentRecord = {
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

const publicImageDocument: DocumentRecord = {
  id: "doc-2",
  name: "Applicant headshot",
  originalName: "headshot.jpg",
  mimeType: "image/jpeg",
  extension: "jpg",
  sizeBytes: 5120,
  category: "PROFILE_IMAGE",
  visibility: "PUBLIC",
  deliveryType: "upload",
  resourceType: "image",
  format: "jpg",
  width: 800,
  height: 600,
  secureUrl: "https://res.cloudinary.com/demo/image/upload/headshot.jpg",
  metadata: null,
  employeeId: null,
  employee: null,
  applicantId: "app-1",
  applicant: {
    id: "app-1",
    firstName: "Alan",
    lastName: "Turing",
    email: "alan@example.com",
  },
  uploadedByUserId: "user-1",
  uploadedBy: {
    id: "user-1",
    name: "Grace Hopper",
    email: "grace@example.com",
    role: "HR_MANAGER",
  },
  createdAt: "2026-02-11T10:00:00.000Z",
  updatedAt: "2026-02-12T10:00:00.000Z",
};

const organizationDocument: DocumentRecord = {
  id: "doc-3",
  name: "Employee handbook",
  originalName: "handbook.docx",
  mimeType:
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  extension: "docx",
  sizeBytes: 15360,
  category: "ORGANIZATION_DOCUMENT",
  visibility: "PUBLIC",
  deliveryType: "upload",
  resourceType: "raw",
  format: null,
  width: null,
  height: null,
  secureUrl: null,
  metadata: null,
  employeeId: null,
  employee: null,
  applicantId: null,
  applicant: null,
  uploadedByUserId: "user-1",
  uploadedBy: {
    id: "user-1",
    name: "Grace Hopper",
    email: "grace@example.com",
    role: "HR_MANAGER",
  },
  createdAt: "2026-03-01T10:00:00.000Z",
  updatedAt: "2026-03-02T10:00:00.000Z",
};

const documentsFixture = [
  privatePdfDocument,
  publicImageDocument,
  organizationDocument,
];

function listResponse<T>(
  data: T[],
  meta?: PaginationMeta,
): { data: T[]; meta: PaginationMeta } {
  return {
    data,
    meta:
      meta ?? {
        page: 1,
        limit: 10,
        total: data.length,
        totalPages: data.length > 0 ? 1 : 0,
      },
  };
}

function makeOverview(
  features: FeatureKey[] = ["documents", "core_hr", "recruitment"],
  storageOverrides: Partial<SubscriptionOverview["usage"]["storage"]> = {},
): SubscriptionOverview {
  return {
    organizationId: "org-1",
    plan: {
      id: "plan-business",
      code: "BUSINESS",
      name: "Business",
      description: "Business plan",
      contactSales: false,
      features,
    },
    subscription: null,
    fallbackToFree: false,
    reason: "DEFAULT_FREE",
    features,
    limits: { maxEmployees: 100, maxStorageMb: 10240, maxAdminSeats: 10 },
    usage: {
      employees: { current: 2, limit: 100, remaining: 98 },
      adminSeats: { current: 1, limit: 10, remaining: 9 },
      storage: {
        usedBytes: 1000,
        limitMb: 10240,
        limitBytes: 10_737_418_240,
        remainingBytes: 10_737_417_240,
        ...storageOverrides,
      },
    },
  };
}

function deferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function renderWithClient(ui: ReactNode, locale: Locale = "en") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const invalidateSpy = vi.spyOn(client, "invalidateQueries");
  const view = renderWithIntl(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
    undefined,
    locale,
  );
  return { ...view, client, invalidateSpy };
}

function replaceText(template: string, values: Record<string, string>): string {
  return Object.entries(values).reduce(
    (result, [key, value]) => result.replace(`{${key}}`, value),
    template,
  );
}

function getRow(caption: string, text: string): HTMLElement {
  const table = screen.getByRole("table", { name: caption });
  const cell = within(table).getByText(text);
  const row = cell.closest("tr");
  if (!row) {
    throw new Error(`No table row found for ${text}`);
  }
  return row;
}

async function selectOption(
  user: ReturnType<typeof userEvent.setup>,
  comboboxName: string,
  optionName: string,
) {
  await user.click(screen.getByRole("combobox", { name: comboboxName }));
  await user.click(
    await screen.findByRole("option", { name: optionName }),
  );
}

function changeFileInput(input: HTMLElement, file: File) {
  fireEvent.change(input, { target: { files: [file] } });
}

function makeFile(name: string, type: string, content = "content"): File {
  return new File([content], name, { type });
}

beforeEach(() => {
  vi.clearAllMocks();
  mockedGetDocuments.mockReset();
  mockedGetDocument.mockReset();
  mockedUploadDocument.mockReset();
  mockedReplaceDocumentFile.mockReset();
  mockedUpdateDocument.mockReset();
  mockedDeleteDocument.mockReset();
  mockedGetDocumentDownloadLink.mockReset();
  mockedUploadAvatar.mockReset();
  mockedGetEmployees.mockReset();
  mockedGetApplicants.mockReset();
  toastSuccess.mockReset();
  toastError.mockReset();
  authState.reloadSession.mockReset();

  authState.permissions = [...ALL_PERMISSIONS];
  authState.user = {
    id: "user-1",
    name: "Grace Hopper",
    email: "grace@example.com",
    employeeId: "emp-1",
    avatarUrl: null,
  };
  subscriptionState.overview = makeOverview();
  subscriptionState.isLoading = false;

  mockedGetDocuments.mockResolvedValue(listResponse(documentsFixture));
  mockedGetDocument.mockImplementation(async (id) => {
    const found = documentsFixture.find((document) => document.id === id);
    if (!found) {
      throw new ApiError({
        status: 404,
        code: "DOCUMENT_NOT_FOUND",
        message: "Document not found",
      });
    }
    return found;
  });
  mockedUploadDocument.mockResolvedValue({
    ...privatePdfDocument,
    id: "doc-new",
    name: "New document",
  });
  mockedReplaceDocumentFile.mockResolvedValue({
    ...privatePdfDocument,
    originalName: "updated.pdf",
  });
  mockedUpdateDocument.mockResolvedValue({
    ...privatePdfDocument,
    name: "Renamed contract",
  });
  mockedDeleteDocument.mockResolvedValue({ deleted: true });
  mockedGetDocumentDownloadLink.mockResolvedValue({
    url: "https://example.com/signed/contract.pdf",
    expiresAt: "2026-01-10T10:05:00.000Z",
  });
  mockedUploadAvatar.mockResolvedValue({
    avatarUrl: "https://example.com/avatar.jpg",
  });
  mockedGetEmployees.mockResolvedValue({
    data: employeesFixture,
    meta: { page: 1, limit: 100, total: 2, totalPages: 1 },
  });
  mockedGetApplicants.mockResolvedValue({
    data: applicantsFixture,
    meta: { page: 1, limit: 100, total: 1, totalPages: 1 },
  });
});

describe("DocumentsPage gating and states", () => {
  it("renders access, loading and feature-locked states without firing queries", () => {
    authState.permissions = [];
    const first = renderWithClient(<DocumentsPage />);
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: enMessages.documents.header.title,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(enMessages.documents.header.description).length,
    ).toBeGreaterThan(0);
    expect(mockedGetDocuments).not.toHaveBeenCalled();
    expect(mockedUploadAvatar).not.toHaveBeenCalled();
    first.unmount();

    authState.permissions = [...ALL_PERMISSIONS];
    subscriptionState.overview = null;
    subscriptionState.isLoading = true;
    const second = renderWithClient(<DocumentsPage />);
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.getByText(enMessages.documents.loading)).toBeInTheDocument();
    expect(mockedGetDocuments).not.toHaveBeenCalled();
    expect(mockedUploadAvatar).not.toHaveBeenCalled();
    second.unmount();

    subscriptionState.isLoading = false;
    subscriptionState.overview = makeOverview(["core_hr"]);
    renderWithClient(<DocumentsPage />);
    expect(
      screen.getByText(enMessages.documents.access.featureTitle),
    ).toBeInTheDocument();
    expect(mockedGetDocuments).not.toHaveBeenCalled();
    expect(mockedGetEmployees).not.toHaveBeenCalled();
  });

  it("shows the avatar card and restricted directory for self-only access", async () => {
    authState.permissions = [PERMISSIONS.DOCUMENT_SELF];
    subscriptionState.overview = makeOverview(["documents"]);
    renderWithClient(<DocumentsPage />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: enMessages.documents.header.title,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.documents.avatar.title)).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.documents.access.directoryRestrictedTitle),
    ).toBeInTheDocument();
    expect(mockedGetDocuments).not.toHaveBeenCalled();
    expect(mockedGetEmployees).not.toHaveBeenCalled();
    expect(mockedUploadAvatar).not.toHaveBeenCalled();
  });

  it("renders directory rows, storage usage and permission-aware row actions", async () => {
    authState.permissions = [PERMISSIONS.DOCUMENT_READ];
    subscriptionState.overview = makeOverview(["documents"], {
      usedBytes: 2048,
      limitMb: 10,
      limitBytes: 10_485_760,
      remainingBytes: 10_483_712,
    });
    renderWithClient(<DocumentsPage />);

    expect(await screen.findByText("Employment contract")).toBeInTheDocument();
    expect(screen.getByText(enMessages.documents.storage.title)).toBeInTheDocument();
    expect(
      screen.getByText(
        replaceText(enMessages.documents.storage.used, {
          used: "2 KB",
          limit: "10 MB",
        }),
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        replaceText(enMessages.documents.storage.remaining, {
          remaining: "10 MB",
        }),
      ),
    ).toBeInTheDocument();

    expect(mockedGetDocuments).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      sortBy: "createdAt",
      sortOrder: "desc",
    });
    expect(mockedGetEmployees).not.toHaveBeenCalled();
    expect(screen.getByText("contract.pdf")).toBeInTheDocument();
    expect(screen.getByText("Applicant headshot")).toBeInTheDocument();
    expect(screen.getByText("Alan Turing (alan@example.com)")).toBeInTheDocument();
    expect(screen.getByText("Ada Lovelace (EMP-001)")).toBeInTheDocument();
    expect(screen.getAllByText(enMessages.documents.categories.profileImage).length)
      .toBeGreaterThan(0);

    const row = getRow(enMessages.documents.directory.caption, "Employment contract");
    expect(
      within(row).getByRole("button", {
        name: replaceText(enMessages.documents.directory.rowActions.view, {
          name: "Employment contract",
        }),
      }),
    ).toBeInTheDocument();
    expect(
      within(row).queryByRole("button", {
        name: replaceText(enMessages.documents.directory.rowActions.edit, {
          name: "Employment contract",
        }),
      }),
    ).not.toBeInTheDocument();
    expect(
      within(row).queryByRole("button", {
        name: replaceText(enMessages.documents.directory.rowActions.delete, {
          name: "Employment contract",
        }),
      }),
    ).not.toBeInTheDocument();
    expect(
      within(row).queryByRole("button", {
        name: replaceText(enMessages.documents.directory.rowActions.replace, {
          name: "Employment contract",
        }),
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: enMessages.documents.directory.upload }),
    ).not.toBeInTheDocument();
  });

  it("shows storage limit warnings, empty and no-match states, and localized content", async () => {
    const user = userEvent.setup();
    subscriptionState.overview = makeOverview(["documents"], {
      usedBytes: 10_485_760,
      limitMb: 10,
      limitBytes: 10_485_760,
      remainingBytes: 0,
    });
    mockedGetDocuments.mockResolvedValueOnce(listResponse([]));
    const view = renderWithClient(<DocumentsPage />, "bn");

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: bnMessages.documents.header.title,
      }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(bnMessages.documents.storage.limitReached),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(bnMessages.documents.directory.emptyTitle),
    ).toBeInTheDocument();

    await user.type(
      screen.getByRole("searchbox", {
        name: bnMessages.documents.directory.searchLabel,
      }),
      "contract",
    );
    expect(
      await screen.findByText(bnMessages.documents.directory.noMatchesTitle),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("button", {
        name: bnMessages.documents.directory.clearFilters,
      }).length,
    ).toBeGreaterThan(0);
    view.unmount();

    mockedGetDocuments.mockResolvedValue(listResponse(documentsFixture));
    subscriptionState.overview = makeOverview(["documents"], {
      usedBytes: 1000,
      limitMb: null,
      limitBytes: null,
      remainingBytes: null,
    });
    renderWithClient(<DocumentsPage />);
    expect(await screen.findByText("Employment contract")).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.documents.storage.noLimit),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        replaceText(enMessages.documents.storage.usedOnly, { used: "1,000 B" }),
      ),
    ).toBeInTheDocument();
  });
});

describe("Documents directory filters and pagination", () => {
  it("supports debounced search, filters, sorting, clearing and pagination", async () => {
    const user = userEvent.setup();
    renderWithClient(<DocumentsPage />);
    await screen.findByText("Employment contract");

    await waitFor(() => {
      expect(mockedGetEmployees).toHaveBeenCalledWith({
        ...DOCUMENT_EMPLOYEE_OPTIONS_QUERY,
      });
    });

    fireEvent.change(
      screen.getByRole("searchbox", {
        name: enMessages.documents.directory.searchLabel,
      }),
      { target: { value: "  contract  " } },
    );
    await waitFor(() => {
      expect(mockedGetDocuments).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        search: "contract",
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    await selectOption(
      user,
      enMessages.documents.directory.categoryLabel,
      enMessages.documents.categories.employeeDocument,
    );
    await waitFor(() => {
      expect(mockedGetDocuments).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        category: "EMPLOYEE_DOCUMENT",
        search: "contract",
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    await selectOption(
      user,
      enMessages.documents.directory.visibilityLabel,
      enMessages.documents.visibilities.private,
    );
    await waitFor(() => {
      expect(mockedGetDocuments).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        category: "EMPLOYEE_DOCUMENT",
        visibility: "PRIVATE",
        search: "contract",
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    await selectOption(
      user,
      enMessages.documents.directory.employeeLabel,
      "Ada Lovelace",
    );
    await waitFor(() => {
      expect(mockedGetDocuments).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        category: "EMPLOYEE_DOCUMENT",
        visibility: "PRIVATE",
        employeeId: "emp-1",
        search: "contract",
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getByRole("button", {
        name: enMessages.documents.directory.clearFilters,
      }),
    );
    await waitFor(() => {
      expect(mockedGetDocuments).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    await selectOption(
      user,
      enMessages.documents.directory.sortByLabel,
      enMessages.documents.directory.sort.sizeBytes,
    );
    await waitFor(() => {
      expect(mockedGetDocuments).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        sortBy: "sizeBytes",
        sortOrder: "desc",
      });
    });

    await selectOption(
      user,
      enMessages.documents.directory.sortOrderLabel,
      enMessages.documents.directory.order.ascending,
    );
    await waitFor(() => {
      expect(mockedGetDocuments).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        sortBy: "sizeBytes",
        sortOrder: "asc",
      });
    });
  });

  it("loads pages and handles directory API error, forbidden and retry states", async () => {
    const user = userEvent.setup();
    mockedGetDocuments.mockImplementation(async (query) =>
      listResponse(documentsFixture, {
        page: query?.page ?? 1,
        limit: 10,
        total: 25,
        totalPages: 3,
      }),
    );
    const first = renderWithClient(<DocumentsPage />);
    await screen.findByText("Employment contract");
    await user.click(
      screen.getByRole("button", { name: enMessages.common.pagination.nextPage }),
    );
    await waitFor(() => {
      expect(mockedGetDocuments).toHaveBeenCalledWith({
        page: 2,
        limit: 10,
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });
    first.unmount();

    mockedGetDocuments.mockReset();
    mockedGetDocuments.mockRejectedValueOnce(new NetworkError());
    const second = renderWithClient(<DocumentsPage />);
    expect(
      await screen.findByText(enMessages.documents.directory.errorTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.documents.errors.network),
    ).toBeInTheDocument();
    mockedGetDocuments.mockResolvedValueOnce(listResponse(documentsFixture));
    await user.click(
      screen.getByRole("button", { name: enMessages.common.retry }),
    );
    expect(await screen.findByText("Employment contract")).toBeInTheDocument();
    second.unmount();

    mockedGetDocuments.mockReset();
    mockedGetDocuments.mockRejectedValueOnce(
      new ApiError({
        status: 403,
        code: "FEATURE_NOT_AVAILABLE",
        message: "Feature unavailable",
      }),
    );
    const third = renderWithClient(<DocumentsPage />);
    expect(
      await screen.findByText(enMessages.documents.access.featureTitle),
    ).toBeInTheDocument();
    third.unmount();

    mockedGetDocuments.mockReset();
    mockedGetDocuments.mockRejectedValueOnce(
      new ApiError({
        status: 403,
        code: "FORBIDDEN",
        message: "Forbidden",
      }),
    );
    renderWithClient(<DocumentsPage />);
    expect(
      await screen.findByText(
        enMessages.documents.access.directoryRestrictedDescription,
      ),
    ).toBeInTheDocument();
  });

  it("hides the employee filter when employee read or core_hr feature is unavailable", async () => {
    authState.permissions = [
      PERMISSIONS.DOCUMENT_READ,
      PERMISSIONS.DOCUMENT_UPLOAD,
      PERMISSIONS.DOCUMENT_DELETE,
      PERMISSIONS.DOCUMENT_SELF,
      PERMISSIONS.EMPLOYEE_READ,
    ];
    subscriptionState.overview = makeOverview(["documents"]);
    renderWithClient(<DocumentsPage />);
    await screen.findByText("Employment contract");

    expect(
      screen.queryByRole("combobox", {
        name: enMessages.documents.directory.employeeLabel,
      }),
    ).not.toBeInTheDocument();
    expect(mockedGetEmployees).not.toHaveBeenCalled();
  });
});

describe("DocumentsAvatarCard", () => {
  it("validates avatar files, shows progress, uploads and reloads the session", async () => {
    const user = userEvent.setup();
    authState.permissions = [PERMISSIONS.DOCUMENT_SELF];
    subscriptionState.overview = makeOverview(["documents"]);
    renderWithClient(<DocumentsPage />);

    let input = screen.getByLabelText(
      new RegExp(enMessages.documents.avatar.choose),
    );
    changeFileInput(
      input,
      makeFile("resume.pdf", "application/pdf"),
    );
    expect(
      await screen.findByText(enMessages.documents.avatar.validation.imageOnly),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: enMessages.documents.avatar.upload }),
    );
    expect(mockedUploadAvatar).not.toHaveBeenCalled();

    input = screen.getByLabelText(
      new RegExp(enMessages.documents.avatar.choose),
    );
    const image = makeFile("avatar.png", "image/png");
    changeFileInput(input, image);
    expect(
      screen.getByText(
        replaceText(enMessages.documents.avatar.selected, {
          name: "avatar.png",
          size: "7 B",
        }),
      ),
    ).toBeInTheDocument();

    const pending = deferred<{ avatarUrl: string }>();
    mockedUploadAvatar.mockImplementation(({ onProgress }) => {
      onProgress?.(40);
      return pending.promise;
    });
    await user.click(
      screen.getByRole("button", { name: enMessages.documents.avatar.upload }),
    );
    await waitFor(() => {
      expect(mockedUploadAvatar).toHaveBeenCalledWith(
        expect.objectContaining({
          file: image,
          signal: expect.any(AbortSignal),
        }),
      );
    });
    const status = await screen.findByRole("status");
    expect(
      within(status).getByText(
        replaceText(enMessages.documents.avatar.uploading, { percent: "40" }),
      ),
    ).toBeInTheDocument();

    await act(async () => {
      pending.resolve({ avatarUrl: "https://example.com/avatar.jpg" });
    });
    await waitFor(() => {
      expect(toastSuccess).toHaveBeenCalledWith(
        enMessages.documents.avatar.success,
      );
    });
    await waitFor(() => {
      expect(authState.reloadSession).toHaveBeenCalledTimes(1);
    });
    expect(mockedUploadAvatar).toHaveBeenCalledTimes(1);
    expect(
      screen.queryByText(/avatar\.png/),
    ).not.toBeInTheDocument();
  });

  it("shows avatar API errors and cancellation notices", async () => {
    const user = userEvent.setup();
    authState.permissions = [PERMISSIONS.DOCUMENT_SELF];
    subscriptionState.overview = makeOverview(["documents"]);
    const view = renderWithClient(<DocumentsPage />);

    mockedUploadAvatar.mockRejectedValueOnce(
      new ApiError({
        status: 403,
        code: "PLAN_LIMIT_REACHED",
        message: "Storage limit reached",
      }),
    );
    changeFileInput(
      screen.getByLabelText(new RegExp(enMessages.documents.avatar.choose)),
      makeFile("avatar.png", "image/png"),
    );
    await user.click(
      screen.getByRole("button", { name: enMessages.documents.avatar.upload }),
    );
    expect(
      await screen.findByText(enMessages.documents.avatar.errorTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.documents.errors.codes.PLAN_LIMIT_REACHED),
    ).toBeInTheDocument();
    expect(toastError).toHaveBeenCalledWith(
      enMessages.documents.errors.codes.PLAN_LIMIT_REACHED,
    );
    expect(authState.reloadSession).not.toHaveBeenCalled();
    view.unmount();

    authState.reloadSession.mockReset();
    mockedUploadAvatar.mockReset();
    mockedUploadAvatar.mockImplementation(
      ({ onProgress, signal }) =>
        new Promise((_resolve, reject) => {
          onProgress?.(30);
          signal?.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"));
          });
        }),
    );
    renderWithClient(<DocumentsPage />);
    changeFileInput(
      screen.getByLabelText(new RegExp(enMessages.documents.avatar.choose)),
      makeFile("new-avatar.png", "image/png"),
    );
    await user.click(
      screen.getByRole("button", { name: enMessages.documents.avatar.upload }),
    );
    const status = await screen.findByRole("status");
    expect(
      within(status).getByText(
        replaceText(enMessages.documents.avatar.uploading, { percent: "30" }),
      ),
    ).toBeInTheDocument();
    await user.click(
      within(status).getByRole("button", {
        name: enMessages.documents.avatar.cancel,
      }),
    );
    expect(
      await screen.findByText(enMessages.documents.avatar.cancelled),
    ).toBeInTheDocument();
    expect(authState.reloadSession).not.toHaveBeenCalled();
  });
});

describe("Documents upload flow", () => {
  async function openUploadSheet() {
    const user = userEvent.setup();
    await user.click(
      screen.getByRole("button", { name: enMessages.documents.directory.upload }),
    );
    const dialog = await screen.findByRole("dialog");
    return { user, dialog };
  }

  it("validates files, uploads with progress and invalidates document and storage queries", async () => {
    const { invalidateSpy } = renderWithClient(<DocumentsPage />);
    await screen.findByText("Employment contract");
    const { user, dialog } = await openUploadSheet();

    await waitFor(() => {
      expect(mockedGetEmployees).toHaveBeenCalled();
      expect(mockedGetApplicants).toHaveBeenCalled();
    });
    expect(mockedGetApplicants).toHaveBeenCalledWith({
      ...DOCUMENT_APPLICANT_OPTIONS_QUERY,
    });

    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.documents.form.submit,
      }),
    );
    expect(
      await within(dialog).findByText(
        enMessages.documents.form.validation.fileRequired,
      ),
    ).toBeInTheDocument();
    expect(mockedUploadDocument).not.toHaveBeenCalled();

    const fileInput = within(dialog).getByLabelText(
      new RegExp(enMessages.documents.form.fileLabel),
    );
    changeFileInput(fileInput, makeFile("notes.txt", "text/plain"));
    expect(
      within(dialog).getByText(
        enMessages.documents.form.validation.invalidFileType,
      ),
    ).toBeInTheDocument();

    const pdf = makeFile("handbook.pdf", "application/pdf");
    changeFileInput(fileInput, pdf);
    await user.type(
      within(dialog).getByLabelText(
        new RegExp(enMessages.documents.form.nameLabel),
      ),
      "  New handbook  ",
    );

    const created: DocumentRecord = {
      ...privatePdfDocument,
      id: "doc-new",
      name: "New handbook",
      originalName: "handbook.pdf",
    };
    const pending = deferred<DocumentRecord>();
    mockedUploadDocument.mockImplementation(({ onProgress }) => {
      onProgress?.(45);
      return pending.promise;
    });

    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.documents.form.submit,
      }),
    );
    await waitFor(() => {
      expect(mockedUploadDocument).toHaveBeenCalledWith(
        expect.objectContaining({
          file: pdf,
          fields: {
            visibility: "PRIVATE",
            name: "New handbook",
          },
          signal: expect.any(AbortSignal),
        }),
      );
    });
    const status = await within(dialog).findByRole("status");
    expect(
      within(status).getByText(
        replaceText(enMessages.documents.form.uploadProgress, {
          percent: "45",
        }),
      ),
    ).toBeInTheDocument();

    await act(async () => {
      pending.resolve(created);
    });
    await waitFor(() => {
      expect(toastSuccess).toHaveBeenCalledWith(
        enMessages.documents.form.created,
      );
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: queryKeys.documents.all,
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: queryKeys.documents.detail("doc-new"),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: queryKeys.subscription,
    });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("reports upload cancellation, API errors and custom validation before uploading", async () => {
    const first = renderWithClient(<DocumentsPage />);
    await screen.findByText("Employment contract");
    let opened = await openUploadSheet();
    let dialog = opened.dialog;

    const pdf = makeFile("new.pdf", "application/pdf");
    changeFileInput(
      within(dialog).getByLabelText(
        new RegExp(enMessages.documents.form.fileLabel),
      ),
      pdf,
    );
    mockedUploadDocument.mockImplementation(
      ({ onProgress, signal }) =>
        new Promise((_resolve, reject) => {
          onProgress?.(25);
          signal?.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"));
          });
        }),
    );
    await opened.user.click(
      within(dialog).getByRole("button", {
        name: enMessages.documents.form.submit,
      }),
    );
    await waitFor(() => {
      expect(
        within(dialog).getByText(
          replaceText(enMessages.documents.form.uploadProgress, {
            percent: "25",
          }),
        ),
      ).toBeInTheDocument();
    });
    await opened.user.click(
      within(dialog).getByRole("button", {
        name: enMessages.documents.form.cancelUpload,
      }),
    );
    expect(
      await within(dialog).findByText(enMessages.documents.form.cancelled),
    ).toBeInTheDocument();
    await opened.user.click(
      within(dialog).getByRole("button", {
        name: enMessages.common.cancel,
      }),
    );
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    first.unmount();

    mockedUploadDocument.mockReset();
    const second = renderWithClient(<DocumentsPage />);
    await screen.findByText("Employment contract");
    opened = await openUploadSheet();
    dialog = opened.dialog;
    changeFileInput(
      within(dialog).getByLabelText(
        new RegExp(enMessages.documents.form.fileLabel),
      ),
      makeFile("blocked.pdf", "application/pdf"),
    );
    await opened.user.type(
      within(dialog).getByLabelText(
        new RegExp(enMessages.documents.form.nameLabel),
      ),
      "N".repeat(201),
    );
    await opened.user.click(
      within(dialog).getByRole("button", {
        name: enMessages.documents.form.submit,
      }),
    );
    expect(
      await within(dialog).findByText(
        replaceText(enMessages.documents.form.validation.nameTooLong, {
          max: "200",
        }),
      ),
    ).toBeInTheDocument();
    expect(mockedUploadDocument).not.toHaveBeenCalled();

    const nameInput = within(dialog).getByLabelText(
      new RegExp(enMessages.documents.form.nameLabel),
    );
    await opened.user.clear(nameInput);
    await opened.user.type(nameInput, "Blocked file");
    mockedUploadDocument.mockRejectedValueOnce(
      new ApiError({
        status: 403,
        code: "PLAN_LIMIT_REACHED",
        message: "Storage full",
      }),
    );
    await opened.user.click(
      within(dialog).getByRole("button", {
        name: enMessages.documents.form.submit,
      }),
    );
    expect(
      await within(dialog).findByText(
        enMessages.documents.errors.codes.PLAN_LIMIT_REACHED,
      ),
    ).toBeInTheDocument();
    expect(toastError).toHaveBeenCalledWith(
      enMessages.documents.errors.codes.PLAN_LIMIT_REACHED,
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    second.unmount();
  });

  it("validates client file size/type rules and gates employee/applicant target options", async () => {
    const user = userEvent.setup();
    authState.permissions = [
      PERMISSIONS.DOCUMENT_READ,
      PERMISSIONS.DOCUMENT_UPLOAD,
    ];
    subscriptionState.overview = makeOverview(["documents"]);
    renderWithClient(<DocumentsPage />);
    await screen.findByText("Employment contract");
    const { dialog } = await openUploadSheet();

    expect(mockedGetEmployees).not.toHaveBeenCalled();
    expect(mockedGetApplicants).not.toHaveBeenCalled();

    const fileInput = within(dialog).getByLabelText(
      new RegExp(enMessages.documents.form.fileLabel),
    );
    const tooLarge = makeFile("huge.pdf", "application/pdf");
    Object.defineProperty(tooLarge, "size", { value: 10 * 1024 * 1024 + 1 });
    changeFileInput(fileInput, tooLarge);
    expect(
      within(dialog).getByText(
        replaceText(enMessages.documents.form.validation.fileTooLarge, {
          max: "10 MB",
        }),
      ),
    ).toBeInTheDocument();

    const empty = makeFile("empty.pdf", "application/pdf", "");
    changeFileInput(fileInput, empty);
    expect(
      within(dialog).getByText(
        enMessages.documents.form.validation.emptyFile,
      ),
    ).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole("combobox", {
        name: enMessages.documents.form.targetLabel,
      }),
    );
    expect(
      await screen.findByRole("option", {
        name: enMessages.documents.form.targetApplicant,
      }),
    ).toHaveAttribute("aria-disabled", "true");
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.documents.form.targetEmployee,
      }),
    );
    const employeeSelect = within(dialog).getByRole("combobox", {
      name: enMessages.documents.form.employeeLabel,
    });
    expect(employeeSelect).toBeEnabled();
    expect(
      within(dialog).queryByText(enMessages.documents.form.employeeUnavailable),
    ).not.toBeInTheDocument();
  });

  it("allows the self employee fallback without employee read permission or core_hr", async () => {
    const user = userEvent.setup();
    authState.permissions = [
      PERMISSIONS.DOCUMENT_READ,
      PERMISSIONS.DOCUMENT_UPLOAD,
    ];
    authState.user = {
      id: "user-1",
      name: "Grace Hopper",
      email: "grace@example.com",
      employeeId: "emp-1",
      avatarUrl: null,
    };
    subscriptionState.overview = makeOverview(["documents"]);
    renderWithClient(<DocumentsPage />);
    await screen.findByText("Employment contract");
    const { dialog } = await openUploadSheet();

    await user.click(
      within(dialog).getByRole("combobox", {
        name: enMessages.documents.form.targetLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.documents.form.targetEmployee,
      }),
    );
    expect(mockedGetEmployees).not.toHaveBeenCalled();

    await user.click(
      within(dialog).getByRole("combobox", {
        name: enMessages.documents.form.employeeLabel,
      }),
    );
    const selfOption = await screen.findByRole("option", {
      name: replaceText(enMessages.documents.targets.self, {
        name: "Grace Hopper",
      }),
    });
    await user.click(selfOption);

    const pdf = makeFile("self.pdf", "application/pdf");
    changeFileInput(
      within(dialog).getByLabelText(
        new RegExp(enMessages.documents.form.fileLabel),
      ),
      pdf,
    );
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.documents.form.submit,
      }),
    );
    await waitFor(() => {
      expect(mockedUploadDocument).toHaveBeenCalledWith(
        expect.objectContaining({
          file: pdf,
          fields: {
            visibility: "PRIVATE",
            employeeId: "emp-1",
          },
        }),
      );
    });
  });

  it("loads employee and applicant lookup options when permissions and features allow", async () => {
    const user = userEvent.setup();
    renderWithClient(<DocumentsPage />);
    await screen.findByText("Employment contract");
    const { dialog } = await openUploadSheet();

    await waitFor(() => {
      expect(mockedGetEmployees).toHaveBeenCalledWith({
        ...DOCUMENT_EMPLOYEE_OPTIONS_QUERY,
      });
      expect(mockedGetApplicants).toHaveBeenCalledWith({
        ...DOCUMENT_APPLICANT_OPTIONS_QUERY,
      });
    });

    await user.click(
      within(dialog).getByRole("combobox", {
        name: enMessages.documents.form.targetLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.documents.form.targetApplicant,
      }),
    );
    await user.click(
      within(dialog).getByRole("combobox", {
        name: enMessages.documents.form.applicantLabel,
      }),
    );
    expect(
      await screen.findByRole("option", {
        name: "Alan Turing (alan@example.com)",
      }),
    ).toBeInTheDocument();
  });
});

describe("Documents edit, replace and delete flows", () => {
  it("validates and edits document details, then shows API errors", async () => {
    const user = userEvent.setup();
    const { invalidateSpy } = renderWithClient(<DocumentsPage />);
    await screen.findByText("Employment contract");

    await user.click(
      within(
        getRow(enMessages.documents.directory.caption, "Employment contract"),
      ).getByRole("button", {
        name: replaceText(enMessages.documents.directory.rowActions.edit, {
          name: "Employment contract",
        }),
      }),
    );
    let dialog = await screen.findByRole("dialog");
    const nameInput = within(dialog).getByLabelText(
      new RegExp(enMessages.documents.edit.nameLabel),
    );
    expect(nameInput).toHaveValue("Employment contract");
    await user.clear(nameInput);
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.documents.edit.submit,
      }),
    );
    expect(
      await within(dialog).findByText(
        enMessages.documents.edit.validation.nameRequired,
      ),
    ).toBeInTheDocument();
    expect(mockedUpdateDocument).not.toHaveBeenCalled();

    await user.type(nameInput, "Renamed contract");
    await user.click(
      within(dialog).getByRole("combobox", {
        name: enMessages.documents.edit.categoryLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.documents.categories.other,
      }),
    );
    mockedUpdateDocument.mockResolvedValueOnce({
      ...privatePdfDocument,
      name: "Renamed contract",
      category: "OTHER",
    });
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.documents.edit.submit,
      }),
    );
    await waitFor(() => {
      expect(mockedUpdateDocument).toHaveBeenCalledWith("doc-1", {
        name: "Renamed contract",
        category: "OTHER",
      });
    });
    await waitFor(() => {
      expect(toastSuccess).toHaveBeenCalledWith(
        enMessages.documents.edit.updated,
      );
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: queryKeys.documents.all,
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: queryKeys.documents.detail("doc-1"),
    });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    mockedUpdateDocument.mockRejectedValueOnce(
      new ApiError({
        status: 403,
        code: "DOCUMENT_SCOPE_FORBIDDEN",
        message: "Outside scope",
      }),
    );
    await user.click(
      within(
        getRow(enMessages.documents.directory.caption, "Employment contract"),
      ).getByRole("button", {
        name: replaceText(enMessages.documents.directory.rowActions.edit, {
          name: "Employment contract",
        }),
      }),
    );
    dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.documents.edit.submit,
      }),
    );
    expect(
      await within(dialog).findByText(
        enMessages.documents.errors.codes.DOCUMENT_SCOPE_FORBIDDEN,
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("validates profile image replacements, shows progress and invalidates storage", async () => {
    const user = userEvent.setup();
    const { invalidateSpy } = renderWithClient(<DocumentsPage />);
    await screen.findByText("Employment contract");

    await user.click(
      within(getRow(enMessages.documents.directory.caption, "Applicant headshot"))
        .getByRole("button", {
          name: replaceText(enMessages.documents.directory.rowActions.replace, {
            name: "Applicant headshot",
          }),
        }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText(
        replaceText(enMessages.documents.replace.description, {
          name: "Applicant headshot",
        }),
      ),
    ).toBeInTheDocument();
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.documents.replace.submit,
      }),
    );
    expect(
      await within(dialog).findByText(
        enMessages.documents.replace.validation.fileRequired,
      ),
    ).toBeInTheDocument();

    const fileInput = within(dialog).getByLabelText(
      new RegExp(enMessages.documents.replace.fileLabel),
    );
    changeFileInput(fileInput, makeFile("replacement.pdf", "application/pdf"));
    expect(
      await within(dialog).findByText(
        enMessages.documents.replace.validation.imageOnly,
      ),
    ).toBeInTheDocument();
    expect(mockedReplaceDocumentFile).not.toHaveBeenCalled();

    const image = makeFile("replacement.jpg", "image/jpeg");
    changeFileInput(fileInput, image);
    const saved: DocumentRecord = {
      ...publicImageDocument,
      originalName: "replacement.jpg",
    };
    const pending = deferred<DocumentRecord>();
    mockedReplaceDocumentFile.mockImplementation((_id, { onProgress }) => {
      onProgress?.(65);
      return pending.promise;
    });
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.documents.replace.submit,
      }),
    );
    await waitFor(() => {
      expect(mockedReplaceDocumentFile).toHaveBeenCalledWith(
        "doc-2",
        expect.objectContaining({
          file: image,
          signal: expect.any(AbortSignal),
        }),
      );
    });
    const status = await within(dialog).findByRole("status");
    expect(
      within(status).getByText(
        replaceText(enMessages.documents.replace.progress, {
          percent: "65",
        }),
      ),
    ).toBeInTheDocument();
    await act(async () => {
      pending.resolve(saved);
    });
    await waitFor(() => {
      expect(toastSuccess).toHaveBeenCalledWith(
        enMessages.documents.replace.replaced,
      );
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: queryKeys.documents.all,
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: queryKeys.documents.detail("doc-2"),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: queryKeys.subscription,
    });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("reports replace cancellation and API errors", async () => {
    const user = userEvent.setup();
    renderWithClient(<DocumentsPage />);
    await screen.findByText("Employment contract");

    await user.click(
      within(
        getRow(enMessages.documents.directory.caption, "Employment contract"),
      ).getByRole("button", {
        name: replaceText(enMessages.documents.directory.rowActions.replace, {
          name: "Employment contract",
        }),
      }),
    );
    let dialog = await screen.findByRole("dialog");
    const fileInput = within(dialog).getByLabelText(
      new RegExp(enMessages.documents.replace.fileLabel),
    );
    changeFileInput(fileInput, makeFile("updated.pdf", "application/pdf"));
    mockedReplaceDocumentFile.mockImplementationOnce(
      (_id, { onProgress, signal }) =>
        new Promise((_resolve, reject) => {
          onProgress?.(50);
          signal?.addEventListener("abort", () =>
            reject(new DOMException("Aborted", "AbortError")),
          );
        }),
    );
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.documents.replace.submit,
      }),
    );
    const status = await within(dialog).findByRole("status");
    expect(
      within(status).getByText(
        replaceText(enMessages.documents.replace.progress, { percent: "50" }),
      ),
    ).toBeInTheDocument();
    await user.click(
      within(status).getByRole("button", {
        name: enMessages.documents.replace.cancelUpload,
      }),
    );
    expect(
      await within(dialog).findByText(enMessages.documents.replace.cancelled),
    ).toBeInTheDocument();
    await user.click(
      within(dialog).getByRole("button", { name: enMessages.common.cancel }),
    );
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    await user.click(
      within(
        getRow(enMessages.documents.directory.caption, "Employment contract"),
      ).getByRole("button", {
        name: replaceText(enMessages.documents.directory.rowActions.replace, {
          name: "Employment contract",
        }),
      }),
    );
    dialog = await screen.findByRole("dialog");
    changeFileInput(
      within(dialog).getByLabelText(
        new RegExp(enMessages.documents.replace.fileLabel),
      ),
      makeFile("updated.pdf", "application/pdf"),
    );
    mockedReplaceDocumentFile.mockRejectedValueOnce(
      new ApiError({
        status: 502,
        code: "CLOUDINARY_ERROR",
        message: "Storage provider failed",
      }),
    );
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.documents.replace.submit,
      }),
    );
    expect(
      await within(dialog).findByText(
        enMessages.documents.replace.errorTitle,
      ),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        enMessages.documents.errors.codes.CLOUDINARY_ERROR,
      ),
    ).toBeInTheDocument();
  });

  it("deletes a document, invalidates queries and adjusts the page", async () => {
    const user = userEvent.setup();
    mockedGetDocuments.mockImplementation(async (query) =>
      query?.page === 2
        ? listResponse([privatePdfDocument], {
            page: 2,
            limit: 10,
            total: 11,
            totalPages: 2,
          })
        : listResponse(documentsFixture, {
            page: 1,
            limit: 10,
            total: 11,
            totalPages: 2,
          }),
    );
    const { invalidateSpy } = renderWithClient(<DocumentsPage />);
    await screen.findByText("Employment contract");
    await user.click(
      screen.getByRole("button", { name: enMessages.common.pagination.nextPage }),
    );
    await waitFor(() => {
      expect(mockedGetDocuments).toHaveBeenCalledWith({
        page: 2,
        limit: 10,
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });
    await user.click(
      within(
        getRow(enMessages.documents.directory.caption, "Employment contract"),
      ).getByRole("button", {
        name: replaceText(enMessages.documents.directory.rowActions.delete, {
          name: "Employment contract",
        }),
      }),
    );
    const confirmDialog = await screen.findByRole("alertdialog");
    expect(
      within(confirmDialog).getByText(
        replaceText(enMessages.documents.directory.deleteTitle, {
          name: "Employment contract",
        }),
      ),
    ).toBeInTheDocument();
    await user.click(
      within(confirmDialog).getByRole("button", {
        name: enMessages.documents.directory.deleteConfirm,
      }),
    );
    await waitFor(() => {
      expect(mockedDeleteDocument).toHaveBeenCalledWith("doc-1");
    });
    expect(toastSuccess).toHaveBeenCalledWith(
      enMessages.documents.directory.deleted,
    );
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: queryKeys.documents.all,
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: queryKeys.documents.detail("doc-1"),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: queryKeys.subscription,
    });
    await waitFor(() => {
      expect(mockedGetDocuments).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });
  });

  it("shows delete errors without closing the confirmation dialog", async () => {
    const user = userEvent.setup();
    renderWithClient(<DocumentsPage />);
    await screen.findByText("Employment contract");
    mockedDeleteDocument.mockRejectedValueOnce(
      new ApiError({
        status: 403,
        code: "DOCUMENT_SCOPE_FORBIDDEN",
        message: "Outside scope",
      }),
    );
    await user.click(
      within(
        getRow(enMessages.documents.directory.caption, "Employment contract"),
      ).getByRole("button", {
        name: replaceText(enMessages.documents.directory.rowActions.delete, {
          name: "Employment contract",
        }),
      }),
    );
    const confirmDialog = await screen.findByRole("alertdialog");
    await user.click(
      within(confirmDialog).getByRole("button", {
        name: enMessages.documents.directory.deleteConfirm,
      }),
    );
    expect(
      await screen.findByText(enMessages.documents.directory.deleteErrorTitle),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(
        enMessages.documents.errors.codes.DOCUMENT_SCOPE_FORBIDDEN,
      ).length,
    ).toBeGreaterThan(0);
    expect(toastError).toHaveBeenCalledWith(
      enMessages.documents.errors.codes.DOCUMENT_SCOPE_FORBIDDEN,
    );
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  });
});

describe("Documents detail sheet", () => {
  it("renders metadata, opens safe signed links and wires management actions", async () => {
    const user = userEvent.setup();
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    renderWithClient(<DocumentsPage />);
    await screen.findByText("Employment contract");

    await user.click(
      within(
        getRow(enMessages.documents.directory.caption, "Employment contract"),
      ).getByRole("button", {
        name: replaceText(enMessages.documents.directory.rowActions.view, {
          name: "Employment contract",
        }),
      }),
    );
    const dialog = await screen.findByRole("dialog");
    await waitFor(() => {
      expect(mockedGetDocument).toHaveBeenCalledWith("doc-1");
    });
    expect(
      await within(dialog).findByRole("heading", { name: "Employment contract" }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getAllByText("contract.pdf").length,
    ).toBeGreaterThan(0);
    expect(within(dialog).getByText("grace@example.com")).toBeInTheDocument();
    expect(
      within(dialog).getByText(enMessages.documents.detail.privateNotice),
    ).toBeInTheDocument();
    expect(
      within(dialog).queryByRole("img"),
    ).not.toBeInTheDocument();

    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.documents.detail.actions.preview,
      }),
    );
    await waitFor(() => {
      expect(mockedGetDocumentDownloadLink).toHaveBeenCalledWith("doc-1");
    });
    await waitFor(() => {
      expect(toastSuccess).toHaveBeenCalledWith(
        enMessages.documents.directory.previewReady,
      );
    });
    expect(clickSpy).toHaveBeenCalled();

    clickSpy.mockClear();
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.documents.detail.actions.download,
      }),
    );
    await waitFor(() => {
      expect(toastSuccess).toHaveBeenCalledWith(
        enMessages.documents.directory.downloadReady,
      );
    });
    expect(clickSpy).toHaveBeenCalled();

    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.documents.detail.actions.replace,
      }),
    );
    expect(
      await screen.findByRole("heading", {
        name: enMessages.documents.replace.title,
      }),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: enMessages.common.cancel }),
    );
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    await user.click(
      within(
        getRow(enMessages.documents.directory.caption, "Employment contract"),
      ).getByRole("button", {
        name: replaceText(enMessages.documents.directory.rowActions.view, {
          name: "Employment contract",
        }),
      }),
    );
    const detailAgain = await screen.findByRole("dialog");
    await user.click(
      within(detailAgain).getByRole("button", {
        name: enMessages.documents.detail.actions.edit,
      }),
    );
    expect(
      await screen.findByRole("heading", {
        name: enMessages.documents.edit.title,
      }),
    ).toBeInTheDocument();
    clickSpy.mockRestore();
  });

  it("shows public image previews and never previews private image URLs", async () => {
    const first = renderWithClient(<DocumentsPage />);
    await screen.findByText("Applicant headshot");
    await userEvent.setup().click(
      within(getRow(enMessages.documents.directory.caption, "Applicant headshot"))
        .getByRole("button", {
          name: replaceText(enMessages.documents.directory.rowActions.view, {
            name: "Applicant headshot",
          }),
        }),
    );
    let dialog = await screen.findByRole("dialog");
    const image = await within(dialog).findByRole("img", {
      name: replaceText(enMessages.documents.detail.publicPreviewAlt, {
        name: "Applicant headshot",
      }),
    });
    expect(image).toHaveAttribute(
      "src",
      "https://res.cloudinary.com/demo/image/upload/headshot.jpg",
    );
    expect(
      within(dialog).getByText(enMessages.documents.detail.publicNotice),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("800 × 600 px")).toBeInTheDocument();
    first.unmount();

    mockedGetDocument.mockImplementationOnce(async () => ({
      ...publicImageDocument,
      id: "doc-private-image",
      name: "Private headshot",
      visibility: "PRIVATE",
      secureUrl: "https://res.cloudinary.com/demo/image/upload/private.jpg",
    }));
    mockedGetDocuments.mockResolvedValueOnce(
      listResponse([
        {
          ...publicImageDocument,
          id: "doc-private-image",
          name: "Private headshot",
          visibility: "PRIVATE",
          secureUrl: "https://res.cloudinary.com/demo/image/upload/private.jpg",
        },
      ]),
    );
    renderWithClient(<DocumentsPage />);
    await screen.findByText("Private headshot");
    await userEvent.setup().click(
      within(getRow(enMessages.documents.directory.caption, "Private headshot"))
        .getByRole("button", {
          name: replaceText(enMessages.documents.directory.rowActions.view, {
            name: "Private headshot",
          }),
        }),
    );
    dialog = await screen.findByRole("dialog");
    expect(
      await within(dialog).findByText(enMessages.documents.detail.privateNotice),
    ).toBeInTheDocument();
    expect(within(dialog).queryByRole("img")).not.toBeInTheDocument();
  });

  it("rejects unsafe signed links and shows link errors", async () => {
    const user = userEvent.setup();
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    renderWithClient(<DocumentsPage />);
    await screen.findByText("Employment contract");
    await user.click(
      within(
        getRow(enMessages.documents.directory.caption, "Employment contract"),
      ).getByRole("button", {
        name: replaceText(enMessages.documents.directory.rowActions.view, {
          name: "Employment contract",
        }),
      }),
    );
    const dialog = await screen.findByRole("dialog");
    mockedGetDocumentDownloadLink.mockResolvedValueOnce({
      url: "javascript:alert(1)",
      expiresAt: "2026-01-10T10:05:00.000Z",
    });
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.documents.detail.actions.download,
      }),
    );
    expect(
      await within(dialog).findByText(enMessages.documents.directory.invalidLinkTitle),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(enMessages.documents.directory.invalidLink),
    ).toBeInTheDocument();
    expect(toastError).toHaveBeenCalledWith(
      enMessages.documents.directory.invalidLink,
    );
    expect(clickSpy).not.toHaveBeenCalled();

    mockedGetDocumentDownloadLink.mockRejectedValueOnce(
      new ApiError({
        status: 404,
        code: "DOCUMENT_NOT_FOUND",
        message: "Document not found",
      }),
    );
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.documents.detail.actions.preview,
      }),
    );
    expect(
      await within(dialog).findByText(
        enMessages.documents.directory.linkErrorTitle,
      ),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        enMessages.documents.errors.codes.DOCUMENT_NOT_FOUND,
      ),
    ).toBeInTheDocument();
    clickSpy.mockRestore();
  });

  it("renders detail loading, not-found, feature, forbidden and retryable error states", async () => {
    const user = userEvent.setup();
    const view = renderWithClient(<DocumentsPage />);
    await screen.findByText("Employment contract");

    async function openDetailAndExpect(text: string) {
      await user.click(
        within(
          getRow(enMessages.documents.directory.caption, "Employment contract"),
        ).getByRole("button", {
          name: replaceText(enMessages.documents.directory.rowActions.view, {
            name: "Employment contract",
          }),
        }),
      );
      const dialog = await screen.findByRole("dialog");
      expect(await within(dialog).findByText(text)).toBeInTheDocument();
      await user.click(
        within(dialog).getByRole("button", { name: enMessages.common.close }),
      );
      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
    }

    mockedGetDocument.mockRejectedValueOnce(
      new ApiError({
        status: 404,
        code: "DOCUMENT_NOT_FOUND",
        message: "Document not found",
      }),
    );
    await openDetailAndExpect(enMessages.documents.detail.notFoundTitle);

    mockedGetDocument.mockRejectedValueOnce(
      new ApiError({
        status: 403,
        code: "FEATURE_NOT_AVAILABLE",
        message: "Feature unavailable",
      }),
    );
    await openDetailAndExpect(enMessages.documents.access.featureTitle);

    mockedGetDocument.mockRejectedValueOnce(
      new ApiError({
        status: 403,
        code: "FORBIDDEN",
        message: "Forbidden",
      }),
    );
    await openDetailAndExpect(enMessages.documents.access.title);

    mockedGetDocument.mockRejectedValueOnce(new NetworkError());
    mockedGetDocument.mockResolvedValueOnce(privatePdfDocument);
    await user.click(
      within(
        getRow(enMessages.documents.directory.caption, "Employment contract"),
      ).getByRole("button", {
        name: replaceText(enMessages.documents.directory.rowActions.view, {
          name: "Employment contract",
        }),
      }),
    );
    const retryDialog = await screen.findByRole("dialog");
    expect(
      await within(retryDialog).findByText(enMessages.documents.detail.errorTitle),
    ).toBeInTheDocument();
    expect(
      within(retryDialog).getByText(enMessages.documents.errors.network),
    ).toBeInTheDocument();
    await user.click(
      within(retryDialog).getByRole("button", { name: enMessages.common.retry }),
    );
    expect(
      await within(retryDialog).findByText(
        enMessages.documents.detail.detailsTitle,
      ),
    ).toBeInTheDocument();
    expect(mockedGetDocument).toHaveBeenLastCalledWith("doc-1");
    view.unmount();
  });

  it("hides management actions when upload/delete permissions are absent", async () => {
    const user = userEvent.setup();
    authState.permissions = [PERMISSIONS.DOCUMENT_READ];
    renderWithClient(<DocumentsPage />);
    await screen.findByText("Employment contract");
    await user.click(
      within(
        getRow(enMessages.documents.directory.caption, "Employment contract"),
      ).getByRole("button", {
        name: replaceText(enMessages.documents.directory.rowActions.view, {
          name: "Employment contract",
        }),
      }),
    );
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByText(enMessages.documents.detail.detailsTitle);
    expect(
      within(dialog).getByRole("button", {
        name: enMessages.documents.detail.actions.preview,
      }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("button", {
        name: enMessages.documents.detail.actions.download,
      }),
    ).toBeInTheDocument();
    expect(
      within(dialog).queryByRole("button", {
        name: enMessages.documents.detail.actions.edit,
      }),
    ).not.toBeInTheDocument();
    expect(
      within(dialog).queryByRole("button", {
        name: enMessages.documents.detail.actions.replace,
      }),
    ).not.toBeInTheDocument();
    expect(
      within(dialog).queryByRole("button", {
        name: enMessages.documents.detail.actions.delete,
      }),
    ).not.toBeInTheDocument();
  });
});
