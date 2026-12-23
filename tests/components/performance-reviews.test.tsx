import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { configure, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render";
import { PerformancePage } from "@/features/performance/performance-page";
import { getPerformanceYears } from "@/features/performance/performance-config";
import type { Locale } from "@/i18n/routing";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import { ApiError, NetworkError } from "@/lib/api/errors";
import {
  completeReview,
  createReview,
  deleteReview,
  getMyReviews,
  getReview,
  getReviews,
  submitReview,
  updateReview,
} from "@/lib/api/performance";
import { getEmployees } from "@/lib/api/employees";
import { getDepartments } from "@/lib/api/departments";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { formatDate, formatDateOnly, formatNumber } from "@/lib/utils/format";
import type {
  Department,
  Employee,
  PerformanceReview,
  SubscriptionOverview,
} from "@/types/api";

configure({ asyncUtilTimeout: 5000 });

const authState = vi.hoisted(() => ({
  permissions: [] as string[],
  user: null as {
    id: string;
    name: string;
    email: string;
    employeeId: string | null;
  } | null,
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
  }),
}));

vi.mock("@/lib/subscription/subscription-context", () => ({
  useSubscription: () => ({
    overview: subscriptionState.overview,
    features: subscriptionState.overview?.features ?? [],
    hasFeature: (feature: string) =>
      subscriptionState.overview?.features.some((value) => value === feature) ?? false,
    isLoading: subscriptionState.isLoading,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock("@/lib/api/performance", () => ({
  getReviews: vi.fn(),
  getMyReviews: vi.fn(),
  getReview: vi.fn(),
  createReview: vi.fn(),
  updateReview: vi.fn(),
  deleteReview: vi.fn(),
  submitReview: vi.fn(),
  completeReview: vi.fn(),
}));

vi.mock("@/lib/api/employees", () => ({
  getEmployees: vi.fn(),
}));

vi.mock("@/lib/api/departments", () => ({
  getDepartments: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

const mockedGetReviews = vi.mocked(getReviews);
const mockedGetMyReviews = vi.mocked(getMyReviews);
const mockedGetReview = vi.mocked(getReview);
const mockedCreateReview = vi.mocked(createReview);
const mockedUpdateReview = vi.mocked(updateReview);
const mockedDeleteReview = vi.mocked(deleteReview);
const mockedSubmitReview = vi.mocked(submitReview);
const mockedCompleteReview = vi.mocked(completeReview);
const mockedGetEmployees = vi.mocked(getEmployees);
const mockedGetDepartments = vi.mocked(getDepartments);

const ALL_PERMISSIONS = [
  PERMISSIONS.PERFORMANCE_READ,
  PERMISSIONS.PERFORMANCE_MANAGE,
  PERMISSIONS.PERFORMANCE_SELF,
  PERMISSIONS.EMPLOYEE_READ,
  PERMISSIONS.DEPARTMENT_READ,
];

function makeReview(
  id: string,
  overrides: Partial<PerformanceReview> & {
    employee?: Partial<PerformanceReview["employee"]>;
  } = {},
): PerformanceReview {
  const { employee, ...rest } = overrides;
  const employeeName = employee?.fullName ?? "Ada Lovelace";
  return {
    id,
    employeeId: "emp-1",
    employee: {
      id: "emp-1",
      employeeCode: "EMP-001",
      firstName: "Ada",
      lastName: "Lovelace",
      fullName: employeeName,
      departmentId: "dep-1",
      department: { id: "dep-1", name: "Engineering" },
      ...employee,
    },
    reviewerUserId: "user-1",
    reviewer: { id: "user-1", name: "Grace Hopper", email: "grace@example.com" },
    cycleName: "2026 H1 Review",
    periodStart: "2026-01-01",
    periodEnd: "2026-06-30",
    overallRating: 4,
    status: "DRAFT",
    strengths: "Analytical thinking",
    areasForImprovement: "Delegation",
    comments: "Consistent delivery",
    submittedAt: null,
    completedAt: null,
    feedbackCount: 2,
    createdAt: "2026-01-10T10:00:00.000Z",
    updatedAt: "2026-01-12T10:00:00.000Z",
    ...rest,
  };
}

const draftReview = makeReview("rev-draft");
const submittedReview = makeReview("rev-submitted", {
  employeeId: "emp-2",
  employee: {
    id: "emp-2",
    employeeCode: "EMP-002",
    firstName: "Bernard",
    lastName: "Lowe",
    fullName: "Bernard Lowe",
    departmentId: "dep-1",
    department: { id: "dep-1", name: "Engineering" },
  },
  status: "SUBMITTED",
  overallRating: 3,
  feedbackCount: 1,
  submittedAt: "2026-07-02T10:00:00.000Z",
  updatedAt: "2026-07-02T10:00:00.000Z",
});
const completedReview = makeReview("rev-completed", {
  employeeId: "emp-3",
  employee: {
    id: "emp-3",
    employeeCode: "EMP-003",
    firstName: "Alan",
    lastName: "Turing",
    fullName: "Alan Turing",
    departmentId: null,
    department: null,
  },
  cycleName: "2025 Annual Review",
  periodStart: "2025-01-01",
  periodEnd: "2025-12-31",
  status: "COMPLETED",
  overallRating: 5,
  feedbackCount: 0,
  submittedAt: "2026-01-05T10:00:00.000Z",
  completedAt: "2026-01-08T10:00:00.000Z",
  updatedAt: "2026-01-08T10:00:00.000Z",
});

const reviewsFixture = [draftReview, submittedReview, completedReview];

const employeesFixture: Employee[] = [
  {
    id: "emp-1",
    employeeCode: "EMP-001",
    firstName: "Ada",
    lastName: "Lovelace",
    fullName: "Ada Lovelace",
    email: "ada@example.com",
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
  },
  {
    id: "emp-2",
    employeeCode: "EMP-002",
    firstName: "Bernard",
    lastName: "Lowe",
    fullName: "Bernard Lowe",
    email: "bernard@example.com",
    phone: null,
    dateOfBirth: null,
    gender: null,
    dateOfJoining: "2024-02-01",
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
    userId: null,
    user: null,
    address: null,
    city: null,
    state: null,
    country: null,
    postalCode: null,
    emergencyContactName: null,
    emergencyContactPhone: null,
    createdAt: "2024-02-01T08:00:00.000Z",
    updatedAt: "2024-02-01T08:00:00.000Z",
    deletedAt: null,
  },
];

const departmentsFixture: Department[] = [
  {
    id: "dep-1",
    name: "Engineering",
    description: "Product engineering",
    managerId: null,
    manager: null,
    employeeCount: 2,
    createdAt: "2024-01-01T08:00:00.000Z",
    updatedAt: "2024-01-01T08:00:00.000Z",
  },
];

function makeOverview(features: SubscriptionOverview["features"]): SubscriptionOverview {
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
        usedBytes: 0,
        limitMb: 10240,
        limitBytes: 10_737_418_240,
        remainingBytes: 10_737_418_240,
      },
    },
  };
}

function listResponse(
  data: PerformanceReview[] = reviewsFixture,
  meta?: { page: number; limit: number; total: number; totalPages: number },
) {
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

function getReviewRow(name: string, locale: Locale = "en"): HTMLElement {
  const caption =
    locale === "en"
      ? enMessages.performance.reviews.caption
      : locale === "bn"
        ? bnMessages.performance.reviews.caption
        : enMessages.performance.reviews.caption;
  const table = screen.getByRole("table", { name: caption });
  const cell = within(table).getByText(name);
  const row = cell.closest("tr");
  if (!row) {
    throw new Error(`No table row found for ${name}`);
  }
  return row;
}

function replaceText(template: string, values: Record<string, string>): string {
  return Object.entries(values).reduce(
    (result, [key, value]) => result.replace(`{${key}}`, value),
    template,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mockedGetReviews.mockReset();
  mockedGetMyReviews.mockReset();
  mockedGetReview.mockReset();
  mockedCreateReview.mockReset();
  mockedUpdateReview.mockReset();
  mockedDeleteReview.mockReset();
  mockedSubmitReview.mockReset();
  mockedCompleteReview.mockReset();
  mockedGetEmployees.mockReset();
  mockedGetDepartments.mockReset();
  toastSuccess.mockReset();
  toastError.mockReset();

  authState.permissions = [...ALL_PERMISSIONS];
  authState.user = {
    id: "user-1",
    name: "Grace Hopper",
    email: "grace@example.com",
    employeeId: "emp-1",
  };
  subscriptionState.overview = makeOverview(["performance", "core_hr"]);
  subscriptionState.isLoading = false;

  mockedGetReviews.mockResolvedValue(listResponse());
  mockedGetMyReviews.mockResolvedValue(listResponse([submittedReview, completedReview]));
  mockedGetReview.mockResolvedValue(draftReview);
  mockedCreateReview.mockResolvedValue({ ...draftReview, id: "rev-new" });
  mockedUpdateReview.mockResolvedValue({
    ...draftReview,
    cycleName: "2026 H1 Revised",
    overallRating: 3,
  });
  mockedDeleteReview.mockResolvedValue({ deleted: true });
  mockedSubmitReview.mockResolvedValue({
    ...draftReview,
    status: "SUBMITTED",
    submittedAt: "2026-07-02T10:00:00.000Z",
  });
  mockedCompleteReview.mockResolvedValue({
    ...submittedReview,
    status: "COMPLETED",
    completedAt: "2026-07-05T10:00:00.000Z",
  });
  mockedGetEmployees.mockResolvedValue({
    data: employeesFixture,
    meta: { page: 1, limit: 100, total: 2, totalPages: 1 },
  });
  mockedGetDepartments.mockResolvedValue({
    data: departmentsFixture,
    meta: { page: 1, limit: 100, total: 1, totalPages: 1 },
  });
});

describe("PerformancePage gating and reviews directory", () => {
  it("renders the access state when the user has no performance permission", () => {
    authState.permissions = [];
    renderWithClient(<PerformancePage />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: enMessages.performance.access.title,
      }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    expect(mockedGetReviews).not.toHaveBeenCalled();
    expect(mockedGetMyReviews).not.toHaveBeenCalled();
  });

  it("renders the feature locked state when the plan lacks performance", () => {
    subscriptionState.overview = makeOverview(["core_hr"]);
    renderWithClient(<PerformancePage />);

    expect(
      screen.getByText(enMessages.performance.access.featureTitle),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.performance.access.featureDescription)).toBeInTheDocument();
    expect(mockedGetReviews).not.toHaveBeenCalled();
  });

  it("renders a loading skeleton while the subscription loads", () => {
    subscriptionState.overview = null;
    subscriptionState.isLoading = true;
    renderWithClient(<PerformancePage />);

    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.getByText(enMessages.performance.loading)).toBeInTheDocument();
    expect(mockedGetReviews).not.toHaveBeenCalled();
  });

  it("renders reviews, filters and status-specific row actions", async () => {
    renderWithClient(<PerformancePage />);

    expect(await screen.findByText("Ada Lovelace")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: enMessages.performance.header.title,
      }),
    ).toBeInTheDocument();

    expect(mockedGetReviews).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      sortBy: "createdAt",
      sortOrder: "desc",
    });
    expect(mockedGetEmployees).toHaveBeenCalledWith({
      page: 1,
      limit: 100,
      sortBy: "firstName",
      sortOrder: "asc",
    });
    expect(mockedGetDepartments).toHaveBeenCalledWith({
      page: 1,
      limit: 100,
      sortBy: "name",
      sortOrder: "asc",
    });

    const draftRow = getReviewRow("Ada Lovelace");
    expect(within(draftRow).getByText("2026 H1 Review")).toBeInTheDocument();
    expect(within(draftRow).getByText("EMP-001 · Engineering")).toBeInTheDocument();
    expect(
      within(draftRow).getByText(
        replaceText(enMessages.performance.reviews.periodRange, {
          start: formatDateOnly("2026-01-01", "en"),
          end: formatDateOnly("2026-06-30", "en"),
        }),
      ),
    ).toBeInTheDocument();
    expect(
      within(draftRow).getByText(
        replaceText(enMessages.performance.reviews.ratingValue, {
          rating: formatNumber(4, "en"),
          max: formatNumber(5, "en"),
        }),
      ),
    ).toBeInTheDocument();
    expect(within(draftRow).getByText(enMessages.performance.statuses.draft)).toBeInTheDocument();
    expect(
      within(draftRow).getByText(
        replaceText(enMessages.performance.reviews.feedbackCountValue, {
          count: formatNumber(2, "en"),
        }),
      ),
    ).toBeInTheDocument();
    expect(within(draftRow).getByText(formatDate(draftReview.updatedAt, "en"))).toBeInTheDocument();

    expect(
      within(draftRow).getByRole("button", {
        name: replaceText(enMessages.performance.reviews.rowActions.view, {
          name: "Ada Lovelace",
        }),
      }),
    ).toBeInTheDocument();
    expect(
      within(draftRow).getByRole("button", {
        name: replaceText(enMessages.performance.reviews.rowActions.edit, {
          name: "Ada Lovelace",
        }),
      }),
    ).toBeInTheDocument();
    expect(
      within(draftRow).getByRole("button", {
        name: replaceText(enMessages.performance.reviews.rowActions.submit, {
          name: "Ada Lovelace",
        }),
      }),
    ).toBeInTheDocument();
    expect(
      within(draftRow).getByRole("button", {
        name: replaceText(enMessages.performance.reviews.rowActions.delete, {
          name: "Ada Lovelace",
        }),
      }),
    ).toBeInTheDocument();

    const submittedRow = getReviewRow("Bernard Lowe");
    expect(
      within(submittedRow).getByRole("button", {
        name: replaceText(enMessages.performance.reviews.rowActions.complete, {
          name: "Bernard Lowe",
        }),
      }),
    ).toBeInTheDocument();
    expect(
      within(submittedRow).queryByRole("button", {
        name: replaceText(enMessages.performance.reviews.rowActions.edit, {
          name: "Bernard Lowe",
        }),
      }),
    ).not.toBeInTheDocument();

    const completedRow = getReviewRow("Alan Turing");
    expect(within(completedRow).getByText(enMessages.performance.statuses.completed)).toBeInTheDocument();
    expect(
      within(completedRow).queryByRole("button", {
        name: replaceText(enMessages.performance.reviews.rowActions.complete, {
          name: "Alan Turing",
        }),
      }),
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole("combobox", { name: enMessages.performance.reviews.employeeLabel }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("combobox", { name: enMessages.performance.reviews.departmentLabel }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("combobox", { name: enMessages.performance.reviews.statusLabel }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("combobox", { name: enMessages.performance.reviews.yearLabel }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("combobox", { name: enMessages.performance.reviews.sortByLabel }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("combobox", { name: enMessages.performance.reviews.sortOrderLabel }),
    ).toBeInTheDocument();
  });

  it("restricts management actions for read-only users", async () => {
    authState.permissions = [PERMISSIONS.PERFORMANCE_READ];
    renderWithClient(<PerformancePage />);

    expect(await screen.findByText("Ada Lovelace")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: enMessages.performance.reviews.add }),
    ).not.toBeInTheDocument();
    expect(mockedGetEmployees).not.toHaveBeenCalled();
    expect(mockedGetDepartments).not.toHaveBeenCalled();
    expect(
      screen.queryByRole("combobox", { name: enMessages.performance.reviews.employeeLabel }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("combobox", { name: enMessages.performance.reviews.departmentLabel }),
    ).not.toBeInTheDocument();

    const draftRow = getReviewRow("Ada Lovelace");
    expect(
      within(draftRow).getByRole("button", {
        name: replaceText(enMessages.performance.reviews.rowActions.view, {
          name: "Ada Lovelace",
        }),
      }),
    ).toBeInTheDocument();
    expect(
      within(draftRow).queryByRole("button", {
        name: replaceText(enMessages.performance.reviews.rowActions.edit, {
          name: "Ada Lovelace",
        }),
      }),
    ).not.toBeInTheDocument();
    expect(
      within(draftRow).queryByRole("button", {
        name: replaceText(enMessages.performance.reviews.rowActions.delete, {
          name: "Ada Lovelace",
        }),
      }),
    ).not.toBeInTheDocument();
  });

  it("maps feature and forbidden list errors to gated states", async () => {
    mockedGetReviews.mockRejectedValueOnce(
      new ApiError({
        status: 403,
        code: "FEATURE_NOT_AVAILABLE",
        message: "Feature unavailable",
      }),
    );
    const first = renderWithClient(<PerformancePage />);
    expect(
      await screen.findByText(enMessages.performance.access.featureTitle),
    ).toBeInTheDocument();
    first.unmount();

    mockedGetReviews.mockRejectedValueOnce(
      new ApiError({ status: 403, code: "FORBIDDEN", message: "Forbidden" }),
    );
    renderWithClient(<PerformancePage />);
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: enMessages.performance.access.title,
      }),
    ).toBeInTheDocument();
  });

  it("shows a localized Bengali empty state", async () => {
    mockedGetReviews.mockResolvedValueOnce(
      listResponse([], { page: 1, limit: 10, total: 0, totalPages: 0 }),
    );
    renderWithClient(<PerformancePage />, "bn");

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: bnMessages.performance.header.title,
      }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(bnMessages.performance.reviews.emptyTitle),
    ).toBeInTheDocument();
  });
});

describe("PerformancePage filters and pagination", () => {
  it("applies search, filters, sorting, pagination and clear", async () => {
    const user = userEvent.setup();
    mockedGetReviews.mockImplementation(async () =>
      listResponse(reviewsFixture, {
        page: 1,
        limit: 10,
        total: 24,
        totalPages: 3,
      }),
    );
    renderWithClient(<PerformancePage />);
    await screen.findByText("Ada Lovelace");

    await user.click(
      screen.getByRole("button", { name: enMessages.common.pagination.nextPage }),
    );
    await waitFor(() => {
      expect(mockedGetReviews).toHaveBeenCalledWith({
        page: 2,
        limit: 10,
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    fireEvent.change(
      screen.getByRole("searchbox", { name: enMessages.performance.reviews.searchLabel }),
      { target: { value: "  h1  " } },
    );
    await waitFor(() => {
      expect(mockedGetReviews).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        cycleName: "h1",
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getByRole("combobox", { name: enMessages.performance.reviews.statusLabel }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.performance.statuses.draft,
      }),
    );
    await waitFor(() => {
      expect(mockedGetReviews).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        cycleName: "h1",
        status: "DRAFT",
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    const year = getPerformanceYears()[0]!;
    await user.click(
      screen.getByRole("combobox", { name: enMessages.performance.reviews.yearLabel }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: formatNumber(year, "en", { useGrouping: false }),
      }),
    );
    await waitFor(() => {
      expect(mockedGetReviews).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        cycleName: "h1",
        status: "DRAFT",
        year,
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getByRole("combobox", { name: enMessages.performance.reviews.sortByLabel }),
    );
    await user.click(
      await screen.findByRole("option", { name: enMessages.performance.reviews.sort.periodEnd }),
    );
    await waitFor(() => {
      expect(mockedGetReviews).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        cycleName: "h1",
        status: "DRAFT",
        year,
        sortBy: "periodEnd",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getByRole("combobox", { name: enMessages.performance.reviews.sortOrderLabel }),
    );
    await user.click(
      await screen.findByRole("option", { name: enMessages.performance.reviews.order.ascending }),
    );
    await waitFor(() => {
      expect(mockedGetReviews).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        cycleName: "h1",
        status: "DRAFT",
        year,
        sortBy: "periodEnd",
        sortOrder: "asc",
      });
    });

    await user.click(
      screen.getByRole("combobox", { name: enMessages.performance.reviews.employeeLabel }),
    );
    await user.click(await screen.findByRole("option", { name: "Ada Lovelace" }));
    await waitFor(() => {
      expect(mockedGetReviews).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        employeeId: "emp-1",
        cycleName: "h1",
        status: "DRAFT",
        year,
        sortBy: "periodEnd",
        sortOrder: "asc",
      });
    });

    await user.click(
      screen.getByRole("combobox", { name: enMessages.performance.reviews.departmentLabel }),
    );
    await user.click(await screen.findByRole("option", { name: "Engineering" }));
    await waitFor(() => {
      expect(mockedGetReviews).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        employeeId: "emp-1",
        departmentId: "dep-1",
        cycleName: "h1",
        status: "DRAFT",
        year,
        sortBy: "periodEnd",
        sortOrder: "asc",
      });
    });

    await user.click(
      screen.getByRole("button", { name: enMessages.performance.reviews.clearFilters }),
    );
    await waitFor(() => {
      expect(mockedGetReviews).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        sortBy: "periodEnd",
        sortOrder: "asc",
      });
    });
  });
});

describe("PerformancePage review form and lifecycle", () => {
  it("creates a review from the form sheet and invalidates related queries", async () => {
    const user = userEvent.setup();
    const { invalidateSpy } = renderWithClient(<PerformancePage />);
    await screen.findByText("Ada Lovelace");

    await user.click(
      screen.getByRole("button", { name: enMessages.performance.reviews.add }),
    );
    expect(
      screen.getByText(enMessages.performance.reviewForm.createTitle),
    ).toBeInTheDocument();

    const dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("combobox", {
        name: enMessages.performance.reviewForm.employeeLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: replaceText(enMessages.performance.reviewForm.employeeSelfOption, {
          name: "Ada Lovelace",
        }),
      }),
    );
    await user.type(
      within(dialog).getByLabelText(
        new RegExp(enMessages.performance.reviewForm.cycleNameLabel),
      ),
      "2026 H2 Review",
    );
    fireEvent.change(
      within(dialog).getByLabelText(
        new RegExp(enMessages.performance.reviewForm.periodStartLabel),
      ),
      { target: { value: "2026-07-01" } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(
        new RegExp(enMessages.performance.reviewForm.periodEndLabel),
      ),
      { target: { value: "2026-12-31" } },
    );
    await user.click(
      within(dialog).getByRole("combobox", {
        name: enMessages.performance.reviewForm.ratingLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: replaceText(enMessages.performance.reviewForm.ratingOption, {
          rating: formatNumber(5, "en"),
          max: formatNumber(5, "en"),
        }),
      }),
    );
    await user.type(
      within(dialog).getByLabelText(
        new RegExp(enMessages.performance.reviewForm.strengthsLabel),
      ),
      "  Great execution  ",
    );
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.performance.reviewForm.submitCreate,
      }),
    );

    await waitFor(() => {
      expect(mockedCreateReview).toHaveBeenCalledWith({
        employeeId: "emp-1",
        cycleName: "2026 H2 Review",
        periodStart: "2026-07-01",
        periodEnd: "2026-12-31",
        overallRating: 5,
        strengths: "Great execution",
        areasForImprovement: null,
        comments: null,
      });
    });
    expect(toastSuccess).toHaveBeenCalledWith(
      enMessages.performance.reviewForm.created,
    );
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: queryKeys.performance.reviewsAll,
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: queryKeys.performance.review("rev-new"),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: queryKeys.analytics.performanceAll,
    });
  });

  it("validates the review form before submitting", async () => {
    const user = userEvent.setup();
    renderWithClient(<PerformancePage />);
    await screen.findByText("Ada Lovelace");

    await user.click(
      screen.getByRole("button", { name: enMessages.performance.reviews.add }),
    );
    await user.click(
      screen.getByRole("button", { name: enMessages.performance.reviewForm.submitCreate }),
    );

    expect(
      await screen.findByText(enMessages.performance.reviewValidation.employeeRequired, {
        selector: "p",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.performance.reviewValidation.cycleNameRequired),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.performance.reviewValidation.periodStartRequired),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.performance.reviewValidation.periodEndRequired),
    ).toBeInTheDocument();
    expect(mockedCreateReview).not.toHaveBeenCalled();
  });

  it("falls back to self selection when employee directory access is denied", async () => {
    const user = userEvent.setup();
    authState.permissions = [
      PERMISSIONS.PERFORMANCE_READ,
      PERMISSIONS.PERFORMANCE_MANAGE,
      PERMISSIONS.PERFORMANCE_SELF,
    ];
    renderWithClient(<PerformancePage />);
    await screen.findByText("Ada Lovelace");

    expect(mockedGetEmployees).not.toHaveBeenCalled();
    await user.click(
      screen.getByRole("button", { name: enMessages.performance.reviews.add }),
    );
    expect(
      screen.getByText(enMessages.performance.reviewForm.employeeLookupRestricted),
    ).toBeInTheDocument();
    const dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("combobox", {
        name: enMessages.performance.reviewForm.employeeLabel,
      }),
    );
    const selfOption = await screen.findByRole("option", {
      name: replaceText(enMessages.performance.reviewForm.employeeSelfOption, {
        name: "Grace Hopper",
      }),
    });
    await user.click(selfOption);
    await user.type(
      within(dialog).getByLabelText(
        new RegExp(enMessages.performance.reviewForm.cycleNameLabel),
      ),
      "Self Review",
    );
    fireEvent.change(
      within(dialog).getByLabelText(
        new RegExp(enMessages.performance.reviewForm.periodStartLabel),
      ),
      { target: { value: "2026-01-01" } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(
        new RegExp(enMessages.performance.reviewForm.periodEndLabel),
      ),
      { target: { value: "2026-06-30" } },
    );
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.performance.reviewForm.submitCreate,
      }),
    );
    await waitFor(() => {
      expect(mockedCreateReview).toHaveBeenCalledWith({
        employeeId: "emp-1",
        cycleName: "Self Review",
        periodStart: "2026-01-01",
        periodEnd: "2026-06-30",
        overallRating: null,
        strengths: null,
        areasForImprovement: null,
        comments: null,
      });
    });
  });

  it("edits a draft review with the employee locked", async () => {
    const user = userEvent.setup();
    renderWithClient(<PerformancePage />);
    await screen.findByText("Ada Lovelace");

    const draftRow = getReviewRow("Ada Lovelace");
    await user.click(
      within(draftRow).getByRole("button", {
        name: replaceText(enMessages.performance.reviews.rowActions.edit, {
          name: "Ada Lovelace",
        }),
      }),
    );

    expect(
      screen.getByText(
        replaceText(enMessages.performance.reviewForm.editDescription, {
          name: "Ada Lovelace",
        }),
      ),
    ).toBeInTheDocument();
    const dialog = await screen.findByRole("dialog");
    const employeeInput = within(dialog).getByLabelText(
      new RegExp(enMessages.performance.reviewForm.employeeLabel),
    );
    expect(employeeInput).toHaveValue("Ada Lovelace");
    expect(employeeInput).toHaveAttribute("readonly");

    const cycleInput = within(dialog).getByLabelText(
      new RegExp(enMessages.performance.reviewForm.cycleNameLabel),
    );
    expect(cycleInput).toHaveValue("2026 H1 Review");
    await user.clear(cycleInput);
    await user.type(cycleInput, "2026 H1 Revised");
    await user.click(
      within(dialog).getByRole("combobox", {
        name: enMessages.performance.reviewForm.ratingLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: replaceText(enMessages.performance.reviewForm.ratingOption, {
          rating: formatNumber(3, "en"),
          max: formatNumber(5, "en"),
        }),
      }),
    );
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.performance.reviewForm.submitEdit,
      }),
    );

    await waitFor(() => {
      expect(mockedUpdateReview).toHaveBeenCalledTimes(1);
    });
    const [reviewId, payload] = mockedUpdateReview.mock.calls[0] ?? [];
    expect(reviewId).toBe("rev-draft");
    expect(payload).toEqual({
      cycleName: "2026 H1 Revised",
      periodStart: "2026-01-01",
      periodEnd: "2026-06-30",
      overallRating: 3,
      strengths: "Analytical thinking",
      areasForImprovement: "Delegation",
      comments: "Consistent delivery",
    });
    expect(payload).not.toHaveProperty("employeeId");
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.performance.reviewForm.updated);
  });

  it("submits a draft review and keeps the dialog open on state conflicts", async () => {
    const user = userEvent.setup();
    renderWithClient(<PerformancePage />);
    await screen.findByText("Ada Lovelace");

    let draftRow = getReviewRow("Ada Lovelace");
    await user.click(
      within(draftRow).getByRole("button", {
        name: replaceText(enMessages.performance.reviews.rowActions.submit, {
          name: "Ada Lovelace",
        }),
      }),
    );
    expect(
      screen.getByText(
        replaceText(enMessages.performance.reviewLifecycle.submitTitle, {
          name: "Ada Lovelace",
        }),
      ),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: enMessages.performance.reviewLifecycle.submitConfirm }),
    );
    await waitFor(() => {
      expect(mockedSubmitReview).toHaveBeenCalledWith("rev-draft");
    });
    expect(toastSuccess).toHaveBeenCalledWith(
      enMessages.performance.reviewLifecycle.submitted,
    );
    await waitFor(() => {
      expect(
        screen.queryByText(
          replaceText(enMessages.performance.reviewLifecycle.submitTitle, {
            name: "Ada Lovelace",
          }),
        ),
      ).not.toBeInTheDocument();
    });

    const conflict = new ApiError({
      status: 409,
      code: "PERFORMANCE_REVIEW_INVALID_STATE",
      message: "Only draft reviews can be submitted",
      errors: { status: "SUBMITTED" },
    });
    mockedSubmitReview.mockRejectedValueOnce(conflict);
    draftRow = getReviewRow("Ada Lovelace");
    await user.click(
      within(draftRow).getByRole("button", {
        name: replaceText(enMessages.performance.reviews.rowActions.submit, {
          name: "Ada Lovelace",
        }),
      }),
    );
    await user.click(
      screen.getByRole("button", { name: enMessages.performance.reviewLifecycle.submitConfirm }),
    );

    const expectedMessage = replaceText(enMessages.performance.errors.invalidState, {
      status: enMessages.performance.statuses.submitted,
    });
    await waitFor(() => {
      expect(toastError).toHaveBeenCalledWith(expectedMessage);
    });
    expect(
      screen.getByText(
        replaceText(enMessages.performance.reviewLifecycle.submitTitle, {
          name: "Ada Lovelace",
        }),
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(expectedMessage)).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.performance.reviewLifecycle.submitErrorTitle),
    ).toBeInTheDocument();
  });

  it("completes a submitted review and deletes a draft with conflict handling", async () => {
    const user = userEvent.setup();
    renderWithClient(<PerformancePage />);
    await screen.findByText("Bernard Lowe");

    const submittedRow = getReviewRow("Bernard Lowe");
    await user.click(
      within(submittedRow).getByRole("button", {
        name: replaceText(enMessages.performance.reviews.rowActions.complete, {
          name: "Bernard Lowe",
        }),
      }),
    );
    expect(
      screen.getByText(
        replaceText(enMessages.performance.reviewLifecycle.completeTitle, {
          name: "Bernard Lowe",
        }),
      ),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", {
        name: enMessages.performance.reviewLifecycle.completeConfirm,
      }),
    );
    await waitFor(() => {
      expect(mockedCompleteReview).toHaveBeenCalledWith("rev-submitted");
    });
    expect(toastSuccess).toHaveBeenCalledWith(
      enMessages.performance.reviewLifecycle.completed,
    );

    const draftRow = getReviewRow("Ada Lovelace");
    await user.click(
      within(draftRow).getByRole("button", {
        name: replaceText(enMessages.performance.reviews.rowActions.delete, {
          name: "Ada Lovelace",
        }),
      }),
    );
    expect(
      screen.getByText(
        replaceText(enMessages.performance.reviewLifecycle.deleteTitle, {
          name: "Ada Lovelace",
        }),
      ),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: enMessages.performance.reviewLifecycle.deleteConfirm }),
    );
    await waitFor(() => {
      expect(mockedDeleteReview).toHaveBeenCalledWith("rev-draft");
    });
    expect(toastSuccess).toHaveBeenCalledWith(
      enMessages.performance.reviewLifecycle.deleted,
    );

    mockedDeleteReview.mockRejectedValueOnce(
      new ApiError({
        status: 409,
        code: "PERFORMANCE_REVIEW_INVALID_STATE",
        message: "Only draft reviews can be deleted",
        errors: { status: "SUBMITTED" },
      }),
    );
    await user.click(
      within(getReviewRow("Ada Lovelace")).getByRole("button", {
        name: replaceText(enMessages.performance.reviews.rowActions.delete, {
          name: "Ada Lovelace",
        }),
      }),
    );
    await user.click(
      screen.getByRole("button", { name: enMessages.performance.reviewLifecycle.deleteConfirm }),
    );
    const expectedMessage = replaceText(enMessages.performance.errors.invalidState, {
      status: enMessages.performance.statuses.submitted,
    });
    await waitFor(() => {
      expect(toastError).toHaveBeenCalledWith(expectedMessage);
    });
    expect(
      screen.getByText(
        replaceText(enMessages.performance.reviewLifecycle.deleteTitle, {
          name: "Ada Lovelace",
        }),
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.performance.reviewLifecycle.deleteErrorTitle),
    ).toBeInTheDocument();
  });

  it("surfaces network errors in the form without closing", async () => {
    const user = userEvent.setup();
    mockedCreateReview.mockRejectedValueOnce(new NetworkError());
    renderWithClient(<PerformancePage />);
    await screen.findByText("Ada Lovelace");

    await user.click(
      screen.getByRole("button", { name: enMessages.performance.reviews.add }),
    );
    const dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("combobox", {
        name: enMessages.performance.reviewForm.employeeLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: replaceText(enMessages.performance.reviewForm.employeeSelfOption, {
          name: "Ada Lovelace",
        }),
      }),
    );
    await user.type(
      within(dialog).getByLabelText(
        new RegExp(enMessages.performance.reviewForm.cycleNameLabel),
      ),
      "Network Review",
    );
    fireEvent.change(
      within(dialog).getByLabelText(
        new RegExp(enMessages.performance.reviewForm.periodStartLabel),
      ),
      { target: { value: "2026-01-01" } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(
        new RegExp(enMessages.performance.reviewForm.periodEndLabel),
      ),
      { target: { value: "2026-06-30" } },
    );
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.performance.reviewForm.submitCreate,
      }),
    );

    expect(
      await screen.findByText(enMessages.performance.errors.network),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.performance.reviewForm.saveErrorTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.performance.reviewForm.createTitle),
    ).toBeInTheDocument();
  });
});

describe("PerformancePage detail sheet and my reviews", () => {
  it("opens the review detail sheet with lifecycle actions", async () => {
    const user = userEvent.setup();
    renderWithClient(<PerformancePage />);
    await screen.findByText("Ada Lovelace");

    const draftRow = getReviewRow("Ada Lovelace");
    await user.click(
      within(draftRow).getByRole("button", {
        name: replaceText(enMessages.performance.reviews.rowActions.view, {
          name: "Ada Lovelace",
        }),
      }),
    );

    await waitFor(() => {
      expect(mockedGetReview).toHaveBeenCalledWith("rev-draft");
    });
    expect(
      await screen.findByRole("heading", {
        name: enMessages.performance.reviewDetail.detailsTitle,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.performance.reviewDetail.notesTitle)).toBeInTheDocument();
    expect(screen.getByText("Analytical thinking")).toBeInTheDocument();
    expect(screen.getByText("Delegation")).toBeInTheDocument();
    expect(screen.getByText("Consistent delivery")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: enMessages.performance.reviewDetail.actions.edit }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: enMessages.performance.reviewDetail.actions.submit }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: enMessages.performance.reviewDetail.actions.delete }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: enMessages.performance.reviewDetail.actions.edit }),
    );
    expect(
      await screen.findByText(
        replaceText(enMessages.performance.reviewForm.editDescription, {
          name: "Ada Lovelace",
        }),
      ),
    ).toBeInTheDocument();
  });

  it("shows not-found and error states in the detail sheet", async () => {
    const user = userEvent.setup();
    mockedGetReview.mockRejectedValueOnce(
      new ApiError({
        status: 404,
        code: "PERFORMANCE_REVIEW_NOT_FOUND",
        message: "Not found",
      }),
    );
    const view = renderWithClient(<PerformancePage />);
    await screen.findByText("Ada Lovelace");
    await user.click(
      within(getReviewRow("Ada Lovelace")).getByRole("button", {
        name: replaceText(enMessages.performance.reviews.rowActions.view, {
          name: "Ada Lovelace",
        }),
      }),
    );
    expect(
      await screen.findByText(enMessages.performance.reviewDetail.notFoundTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.performance.reviewDetail.notFoundDescription),
    ).toBeInTheDocument();
    view.unmount();

    mockedGetReview.mockRejectedValueOnce(new NetworkError());
    renderWithClient(<PerformancePage />);
    await screen.findByText("Ada Lovelace");
    await user.click(
      within(getReviewRow("Ada Lovelace")).getByRole("button", {
        name: replaceText(enMessages.performance.reviews.rowActions.view, {
          name: "Ada Lovelace",
        }),
      }),
    );
    expect(
      await screen.findByText(enMessages.performance.reviewDetail.errorTitle),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.performance.errors.network)).toBeInTheDocument();
  });

  it("renders my reviews with filters and opens detail", async () => {
    const user = userEvent.setup();
    renderWithClient(<PerformancePage />);
    await screen.findByText("Ada Lovelace");

    await user.click(
      screen.getByRole("tab", { name: enMessages.performance.tabs.my }),
    );
    await waitFor(() => {
      expect(mockedGetMyReviews).toHaveBeenCalledWith({ page: 1, limit: 10 });
    });
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: enMessages.performance.myReviewsHeader.title,
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText("2025 Annual Review")).toBeInTheDocument();

    const myTable = screen.getByRole("table", {
      name: enMessages.performance.myReviews.caption,
    });
    const submittedRow = within(myTable).getByText("2026 H1 Review").closest("tr");
    if (!submittedRow) {
      throw new Error("Missing my review row");
    }
    expect(
      within(submittedRow).getByText(enMessages.performance.statuses.submitted),
    ).toBeInTheDocument();
    expect(
      within(submittedRow).getByRole("button", {
        name: replaceText(enMessages.performance.myReviews.rowActions.view, {
          cycle: "2026 H1 Review",
        }),
      }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("combobox", { name: enMessages.performance.myReviews.statusLabel }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.performance.statuses.completed,
      }),
    );
    await waitFor(() => {
      expect(mockedGetMyReviews).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        status: "COMPLETED",
      });
    });

    fireEvent.change(
      screen.getByRole("searchbox", { name: enMessages.performance.myReviews.cycleLabel }),
      { target: { value: "  annual  " } },
    );
    await waitFor(() => {
      expect(mockedGetMyReviews).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        status: "COMPLETED",
        cycleName: "annual",
      });
    });

    await user.click(
      screen.getByRole("button", { name: enMessages.performance.myReviews.clearFilters }),
    );
    await waitFor(() => {
      expect(mockedGetMyReviews).toHaveBeenCalledWith({ page: 1, limit: 10 });
    });

    await user.click(
      within(
        screen.getByRole("table", {
          name: enMessages.performance.myReviews.caption,
        }),
      ).getByRole("button", {
        name: replaceText(enMessages.performance.myReviews.rowActions.view, {
          cycle: "2026 H1 Review",
        }),
      }),
    );
    await waitFor(() => {
      expect(mockedGetReview).toHaveBeenCalledWith("rev-submitted");
    });
  });

  it("shows the profile required state when my reviews has no employee profile", () => {
    authState.permissions = [PERMISSIONS.PERFORMANCE_SELF];
    authState.user = {
      id: "user-1",
      name: "Grace Hopper",
      email: "grace@example.com",
      employeeId: null,
    };
    renderWithClient(<PerformancePage />);

    expect(
      screen.getByText(enMessages.performance.myReviews.profileRequiredTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.performance.myReviews.profileRequiredDescription),
    ).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: enMessages.performance.tabs.reviews })).not.toBeInTheDocument();
    expect(mockedGetMyReviews).not.toHaveBeenCalled();
    expect(mockedGetReviews).not.toHaveBeenCalled();
  });

  it("maps my reviews errors to gated and retryable states", async () => {
    authState.permissions = [PERMISSIONS.PERFORMANCE_SELF];
    mockedGetMyReviews.mockRejectedValueOnce(
      new ApiError({
        status: 403,
        code: "FEATURE_NOT_AVAILABLE",
        message: "Feature unavailable",
      }),
    );
    const first = renderWithClient(<PerformancePage />);
    expect(await screen.findByText(enMessages.performance.access.featureTitle)).toBeInTheDocument();
    first.unmount();

    authState.permissions = [PERMISSIONS.PERFORMANCE_SELF];
    mockedGetMyReviews.mockRejectedValueOnce(new NetworkError());
    renderWithClient(<PerformancePage />);
    expect(
      await screen.findByText(enMessages.performance.myReviews.errorTitle),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.performance.errors.network)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: enMessages.common.retry }),
    ).toBeInTheDocument();
  });
});
