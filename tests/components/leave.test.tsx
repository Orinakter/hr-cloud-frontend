import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { configure, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render";
import { LeavePage } from "@/features/leave/leave-page";
import type { Locale } from "@/i18n/routing";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import { ApiError, NetworkError } from "@/lib/api/errors";
import {
  applyLeave,
  approveLeaveRequest,
  cancelLeaveRequest,
  getLeaveRequest,
  getLeaveRequests,
  getLeaveTypes,
  getMyLeaveBalances,
  getMyLeaveRequests,
  rejectLeaveRequest,
} from "@/lib/api/leave";
import { getEmployees } from "@/lib/api/employees";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { formatDateOnly, formatNumber } from "@/lib/utils/format";
import type {
  LeaveBalance,
  LeaveRequest,
  LeaveType,
  SubscriptionOverview,
} from "@/types/api";

configure({ asyncUtilTimeout: 5000 });

interface AuthUserState {
  employeeId: string | null;
  role: "EMPLOYEE" | "DEPARTMENT_MANAGER" | "HR_MANAGER" | "COMPANY_ADMIN";
}

const authState = vi.hoisted(() => ({
  permissions: [] as string[],
  user: {
    employeeId: "emp-1",
    role: "EMPLOYEE",
  } as AuthUserState | null,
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

vi.mock("@/lib/api/leave", () => ({
  getLeaveTypes: vi.fn(),
  getMyLeaveBalances: vi.fn(),
  getMyLeaveRequests: vi.fn(),
  getLeaveRequests: vi.fn(),
  getLeaveRequest: vi.fn(),
  applyLeave: vi.fn(),
  approveLeaveRequest: vi.fn(),
  rejectLeaveRequest: vi.fn(),
  cancelLeaveRequest: vi.fn(),
}));

vi.mock("@/lib/api/employees", () => ({
  getEmployees: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

const mockedGetLeaveTypes = vi.mocked(getLeaveTypes);
const mockedGetMyLeaveBalances = vi.mocked(getMyLeaveBalances);
const mockedGetMyLeaveRequests = vi.mocked(getMyLeaveRequests);
const mockedGetLeaveRequests = vi.mocked(getLeaveRequests);
const mockedGetLeaveRequest = vi.mocked(getLeaveRequest);
const mockedApplyLeave = vi.mocked(applyLeave);
const mockedApproveLeaveRequest = vi.mocked(approveLeaveRequest);
const mockedRejectLeaveRequest = vi.mocked(rejectLeaveRequest);
const mockedCancelLeaveRequest = vi.mocked(cancelLeaveRequest);
const mockedGetEmployees = vi.mocked(getEmployees);

const EMPLOYEE_PERMISSIONS = [
  PERMISSIONS.LEAVE_SELF,
  PERMISSIONS.LEAVE_APPLY,
  PERMISSIONS.LEAVE_READ,
];

const MANAGER_PERMISSIONS = [
  ...EMPLOYEE_PERMISSIONS,
  PERMISSIONS.LEAVE_APPROVE,
  PERMISSIONS.LEAVE_MANAGE,
  PERMISSIONS.EMPLOYEE_READ,
  PERMISSIONS.LEAVE_TYPE_READ,
];

const currentYear = new Date().getFullYear();

const leaveTypesFixture: LeaveType[] = [
  {
    id: "type-1",
    name: "Annual Leave",
    code: "ANNUAL",
    description: "Yearly paid entitlement",
    defaultAnnualDays: 12,
    isPaid: true,
    requiresApproval: true,
    isActive: true,
    createdAt: "2024-01-01T00:00:00.000Z",
    updatedAt: "2026-01-10T10:00:00.000Z",
  },
  {
    id: "type-2",
    name: "Sick Leave",
    code: "SICK",
    description: null,
    defaultAnnualDays: 8,
    isPaid: true,
    requiresApproval: true,
    isActive: true,
    createdAt: "2024-02-01T00:00:00.000Z",
    updatedAt: "2026-01-11T10:00:00.000Z",
  },
];

const balancesFixture: LeaveBalance[] = [
  {
    id: "bal-1",
    employeeId: "emp-1",
    employee: {
      id: "emp-1",
      employeeCode: "EMP-001",
      firstName: "Ayesha",
      lastName: "Rahman",
      fullName: "Ayesha Rahman",
      departmentId: "dep-1",
    },
    leaveTypeId: "type-1",
    leaveType: { id: "type-1", name: "Annual Leave", code: "ANNUAL" },
    year: currentYear,
    allocatedDays: 12,
    usedDays: 3,
    remainingDays: 9,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
  },
];

function makeRequest(overrides: Partial<LeaveRequest> = {}): LeaveRequest {
  return {
    id: "leave-1",
    employeeId: "emp-1",
    employee: {
      id: "emp-1",
      employeeCode: "EMP-001",
      firstName: "Ayesha",
      lastName: "Rahman",
      fullName: "Ayesha Rahman",
      departmentId: "dep-1",
      department: { id: "dep-1", name: "Engineering" },
      managerId: "mgr-1",
    },
    leaveTypeId: "type-1",
    leaveType: { id: "type-1", name: "Annual Leave", code: "ANNUAL" },
    startDate: "2026-03-02T00:00:00.000Z",
    endDate: "2026-03-04T00:00:00.000Z",
    totalDays: 3,
    reason: "Family trip",
    status: "PENDING",
    workflowId: "wf-1",
    workflow: {
      id: "wf-1",
      name: "Leave approval",
      isActive: true,
      steps: [
        { role: "DEPARTMENT_MANAGER", name: "Line manager" },
        { role: "HR_MANAGER" },
      ],
    },
    currentStep: 0,
    currentStepRole: "DEPARTMENT_MANAGER",
    reviewedByUserId: null,
    reviewedBy: null,
    reviewedAt: null,
    reviewNote: null,
    createdAt: "2026-02-20T09:00:00.000Z",
    updatedAt: "2026-02-20T09:00:00.000Z",
    ...overrides,
  };
}

function makeOverview(features: SubscriptionOverview["features"]): SubscriptionOverview {
  return {
    organizationId: "org-1",
    plan: {
      id: "plan-free",
      code: "FREE",
      name: "Free",
      description: "Free plan",
      contactSales: false,
      features,
    },
    subscription: null,
    fallbackToFree: false,
    reason: "DEFAULT_FREE",
    features,
    limits: { maxEmployees: 10, maxStorageMb: 1024, maxAdminSeats: 2 },
    usage: {
      employees: { current: 2, limit: 10, remaining: 8 },
      adminSeats: { current: 1, limit: 2, remaining: 1 },
      storage: {
        usedBytes: 0,
        limitMb: 1024,
        limitBytes: 1_073_741_824,
        remainingBytes: 1_073_741_824,
      },
    },
  };
}

function makeMessages(locale: Locale) {
  if (locale === "bn") return bnMessages;
  if (locale === "hi") return hiMessages;
  return enMessages;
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

function getRequestRow(
  caption: string,
  text: string,
  columnHeader: string,
): HTMLElement {
  const table = screen.getByRole("table", { name: caption });
  const cell = within(table).getByText(text);
  const row = cell.closest("tr");
  if (!row) {
    throw new Error(`Row not found for ${text}`);
  }
  expect(within(row).getByText(columnHeader)).toBeInTheDocument();
  return row;
}

beforeEach(() => {
  authState.permissions = EMPLOYEE_PERMISSIONS;
  authState.user = { employeeId: "emp-1", role: "EMPLOYEE" };
  subscriptionState.overview = makeOverview(["leave"]);
  subscriptionState.isLoading = false;

  toastSuccess.mockReset();
  toastError.mockReset();

  mockedGetLeaveTypes.mockReset();
  mockedGetMyLeaveBalances.mockReset();
  mockedGetMyLeaveRequests.mockReset();
  mockedGetLeaveRequests.mockReset();
  mockedGetLeaveRequest.mockReset();
  mockedApplyLeave.mockReset();
  mockedApproveLeaveRequest.mockReset();
  mockedRejectLeaveRequest.mockReset();
  mockedCancelLeaveRequest.mockReset();
  mockedGetEmployees.mockReset();

  mockedGetLeaveTypes.mockResolvedValue({
    data: leaveTypesFixture,
    meta: { page: 1, limit: 100, total: leaveTypesFixture.length, totalPages: 1 },
  });
  mockedGetMyLeaveBalances.mockResolvedValue({
    data: balancesFixture,
    meta: { total: balancesFixture.length, count: balancesFixture.length },
  });
  mockedGetMyLeaveRequests.mockResolvedValue({
    data: [makeRequest()],
    meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
  });
  mockedGetLeaveRequests.mockResolvedValue({
    data: [makeRequest()],
    meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
  });
  mockedGetEmployees.mockResolvedValue({
    data: [
      {
        id: "emp-1",
        employeeCode: "EMP-001",
        firstName: "Ayesha",
        lastName: "Rahman",
        fullName: "Ayesha Rahman",
        email: "ayesha@example.com",
        phone: null,
        dateOfBirth: null,
        gender: null,
        dateOfJoining: "2024-01-01T00:00:00.000Z",
        dateOfLeaving: null,
        employmentStatus: "ACTIVE",
        employmentType: "FULL_TIME",
        departmentId: "dep-1",
        department: { id: "dep-1", name: "Engineering" },
        designationId: "des-1",
        designation: { id: "des-1", title: "Engineer" },
        managerId: "mgr-1",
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
        createdAt: "2024-01-01T00:00:00.000Z",
        updatedAt: "2024-01-01T00:00:00.000Z",
        deletedAt: null,
      },
    ],
    meta: { page: 1, limit: 100, total: 1, totalPages: 1 },
  });
});

describe("LeavePage gating", () => {
  it("blocks access without self or team leave permissions", () => {
    authState.permissions = [];
    renderWithClient(<LeavePage />);
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: enMessages.leave.access.title,
      }),
    ).toBeInTheDocument();
    expect(mockedGetMyLeaveRequests).not.toHaveBeenCalled();
    expect(mockedGetLeaveRequests).not.toHaveBeenCalled();
  });

  it("shows a loading skeleton while subscription state resolves", () => {
    subscriptionState.overview = null;
    subscriptionState.isLoading = true;
    renderWithClient(<LeavePage />);
    expect(screen.getByText(enMessages.leave.loading)).toBeInTheDocument();
    expect(mockedGetMyLeaveRequests).not.toHaveBeenCalled();
  });

  it("shows the upgrade state when the plan lacks the leave feature", () => {
    subscriptionState.overview = makeOverview(["core_hr"]);
    renderWithClient(<LeavePage />);
    expect(
      screen.getByRole("heading", { name: enMessages.leave.access.featureTitle }),
    ).toBeInTheDocument();
    expect(mockedGetMyLeaveRequests).not.toHaveBeenCalled();
    const links = screen.getAllByRole("link", {
      name: enMessages.leave.access.featureAction,
    });
    expect(links.some((link) => link.getAttribute("href") === "/settings/subscription")).toBe(
      true,
    );
  });

  it("hides the team tab for employees without team permissions", async () => {
    authState.permissions = [
      PERMISSIONS.LEAVE_SELF,
      PERMISSIONS.LEAVE_APPLY,
      PERMISSIONS.LEAVE_READ,
    ];
    renderWithClient(<LeavePage />);
    await screen.findAllByText("Annual Leave");
    expect(
      screen.queryByRole("tab", { name: enMessages.leave.tabs.teamRequests }),
    ).not.toBeInTheDocument();
    expect(mockedGetLeaveRequests).not.toHaveBeenCalled();
  });
});

describe("MyLeaveSection", () => {
  it("loads balances and requests, shows row details and paginates", async () => {
    mockedGetMyLeaveRequests.mockResolvedValue({
      data: [makeRequest()],
      meta: { page: 1, limit: 10, total: 25, totalPages: 3 },
    });
    const user = userEvent.setup();
    renderWithClient(<LeavePage />);

    expect((await screen.findAllByText("Annual Leave")).length).toBeGreaterThan(0);
    expect(
      screen.getByText(
        `ANNUAL · ${formatNumber(currentYear, "en", { useGrouping: false })}`,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(formatNumber(9, "en"))).toBeInTheDocument();
    expect(getRequestRow(enMessages.leave.my.caption, "Annual Leave", "ANNUAL")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", {
        name: enMessages.common.pagination.goToPage.replace("{page}", "3"),
      }),
    );
    await waitFor(() => {
      expect(mockedGetMyLeaveRequests).toHaveBeenLastCalledWith({
        page: 3,
        limit: 10,
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });
  });

  it("filters my requests by status and leave type and clears filters", async () => {
    const user = userEvent.setup();
    renderWithClient(<LeavePage />);
    await screen.findByRole("table", { name: enMessages.leave.my.caption });

    await user.click(
      screen.getByRole("combobox", { name: enMessages.leave.filters.statusLabel }),
    );
    await user.click(
      await screen.findByRole("option", { name: enMessages.leave.status.PENDING }),
    );
    await waitFor(() => {
      expect(mockedGetMyLeaveRequests).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        status: "PENDING",
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getByRole("combobox", { name: enMessages.leave.filters.leaveTypeLabel }),
    );
    await user.click(await screen.findByRole("option", { name: "Sick Leave" }));
    await waitFor(() => {
      expect(mockedGetMyLeaveRequests).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        status: "PENDING",
        leaveTypeId: "type-2",
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getByRole("button", { name: enMessages.leave.filters.clear }),
    );
    await waitFor(() => {
      expect(
        screen.getByRole("combobox", { name: enMessages.leave.filters.statusLabel }),
      ).toHaveTextContent(enMessages.leave.filters.statusAll);
    });
    expect(
      screen.getByRole("combobox", { name: enMessages.leave.filters.leaveTypeLabel }),
    ).toHaveTextContent(enMessages.leave.filters.leaveTypeAll);
  });

  it("shows empty and no-match states and request errors with retry", async () => {
    mockedGetMyLeaveRequests.mockResolvedValueOnce({
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });
    const user = userEvent.setup();
    const view = renderWithClient(<LeavePage />);
    expect(
      await screen.findByText(enMessages.leave.my.emptyTitle),
    ).toBeInTheDocument();
    view.unmount();

    mockedGetMyLeaveRequests.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });
    const second = renderWithClient(<LeavePage />);
    await screen.findByText(enMessages.leave.my.emptyTitle);
    await user.click(
      screen.getByRole("combobox", { name: enMessages.leave.filters.statusLabel }),
    );
    await user.click(
      await screen.findByRole("option", { name: enMessages.leave.status.APPROVED }),
    );
    expect(
      await screen.findByText(enMessages.leave.my.noMatchesTitle),
    ).toBeInTheDocument();
    second.unmount();

    mockedGetMyLeaveRequests.mockResolvedValue({
      data: [makeRequest()],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });
    mockedGetMyLeaveRequests.mockRejectedValueOnce(new NetworkError());
    renderWithClient(<LeavePage />);
    expect(await screen.findByText(enMessages.leave.errors.network)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: enMessages.common.retry }));
    expect((await screen.findAllByText("Annual Leave")).length).toBeGreaterThan(0);
  });

  it("submits a leave application, surfaces balance errors and handles validation", async () => {
    const user = userEvent.setup();
    renderWithClient(<LeavePage />);
    await screen.findAllByText("Annual Leave");

    await user.click(
      screen.getAllByRole("button", { name: enMessages.leave.my.apply })[0]!,
    );
    const dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("button", { name: enMessages.leave.apply.submit }),
    );
    expect(
      await within(dialog).findByText(enMessages.leave.apply.validation.leaveTypeRequired),
    ).toBeInTheDocument();
    expect(mockedApplyLeave).not.toHaveBeenCalled();

    await user.click(
      within(dialog).getByRole("combobox", { name: enMessages.leave.apply.leaveTypeLabel }),
    );
    await user.click(await screen.findByRole("option", { name: "Annual Leave" }));
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.leave.apply.startDateLabel)),
      { target: { value: "2026-03-02" } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.leave.apply.endDateLabel)),
      { target: { value: "2026-03-04" } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(enMessages.leave.apply.reasonLabel),
      { target: { value: "  Family trip  " } },
    );

    mockedApplyLeave.mockRejectedValueOnce(
      new ApiError({
        status: 400,
        code: "LEAVE_BALANCE_INSUFFICIENT",
        message: "Insufficient leave balance",
        errors: { availableDays: 2, requestedDays: 3 },
      }),
    );
    await user.click(
      within(dialog).getByRole("button", { name: enMessages.leave.apply.submit }),
    );
    expect(
      await within(dialog).findByText(
        enMessages.leave.errors.balanceInsufficient
          .replace("{available}", "2")
          .replace("{requested}", "3"),
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(mockedApplyLeave).toHaveBeenLastCalledWith({
      leaveTypeId: "type-1",
      startDate: "2026-03-02",
      endDate: "2026-03-04",
      reason: "Family trip",
    });

    mockedApplyLeave.mockResolvedValueOnce(makeRequest());
    await user.click(
      within(dialog).getByRole("button", { name: enMessages.leave.apply.submit }),
    );
    await waitFor(() => {
      expect(toastSuccess).toHaveBeenCalledWith(enMessages.leave.apply.success);
    });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("cancels a pending request, invalidates queries and keeps dialog on rejection", async () => {
    const user = userEvent.setup();
    const { invalidateSpy } = renderWithClient(<LeavePage />);
    await screen.findAllByText("Annual Leave");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.leave.rowActions.cancel.replace("{name}", "Ayesha Rahman"),
      }),
    );
    const dialog = await screen.findByRole("alertdialog");
    mockedCancelLeaveRequest.mockRejectedValueOnce(
      new ApiError({
        status: 409,
        code: "LEAVE_REQUEST_NOT_CANCELABLE",
        message: "Not cancelable",
      }),
    );
    await user.click(
      within(dialog).getByRole("button", { name: enMessages.leave.cancel.confirm }),
    );
    await waitFor(() => {
      expect(toastError).toHaveBeenCalledWith(
        enMessages.leave.errors.codes.LEAVE_REQUEST_NOT_CANCELABLE,
      );
    });
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();

    mockedCancelLeaveRequest.mockResolvedValueOnce(makeRequest({ status: "CANCELLED" }));
    await user.click(
      within(dialog).getByRole("button", { name: enMessages.leave.cancel.confirm }),
    );
    await waitFor(() => {
      expect(toastSuccess).toHaveBeenCalledWith(enMessages.leave.cancel.success);
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: queryKeys.leave.requestsAll,
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: queryKeys.leave.balancesAll,
    });
    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });
  });

  it("shows request details, workflow steps and approves with a note", async () => {
    authState.permissions = MANAGER_PERMISSIONS;
    authState.user = { employeeId: "mgr-1", role: "DEPARTMENT_MANAGER" };
    mockedGetLeaveRequest.mockResolvedValue(makeRequest());
    mockedApproveLeaveRequest.mockResolvedValue(makeRequest({ status: "APPROVED" }));
    const user = userEvent.setup();
    renderWithClient(<LeavePage />);
    await screen.findAllByText("Annual Leave");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.leave.rowActions.view.replace("{name}", "Ayesha Rahman"),
      }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText("Family trip")).toBeInTheDocument();
    expect(within(dialog).getByText("Leave approval")).toBeInTheDocument();
    expect(within(dialog).getAllByText(enMessages.leave.detail.workflow.stepState.current)).toHaveLength(1);
    expect(within(dialog).getByText(enMessages.leave.detail.workflow.stepState.upcoming)).toBeInTheDocument();
    expect(within(dialog).getByText("Line manager")).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        formatDateOnly("2026-03-02T00:00:00.000Z", "en") +
          " to " +
          formatDateOnly("2026-03-04T00:00:00.000Z", "en"),
      ),
    ).toBeInTheDocument();

    fireEvent.change(
      within(dialog).getByLabelText(enMessages.leave.detail.review.noteLabel),
      { target: { value: "  Approved for travel  " } },
    );
    await user.click(
      within(dialog).getByRole("button", { name: enMessages.leave.detail.review.approve }),
    );
    await waitFor(() => {
      expect(mockedApproveLeaveRequest).toHaveBeenCalledWith("leave-1", {
        note: "Approved for travel",
      });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.leave.detail.review.approved);
  });

  it("rejects a request and hides review actions for ineligible reviewers", async () => {
    authState.permissions = MANAGER_PERMISSIONS;
    authState.user = { employeeId: "mgr-1", role: "DEPARTMENT_MANAGER" };
    mockedGetLeaveRequest.mockResolvedValue(makeRequest());
    mockedRejectLeaveRequest.mockResolvedValueOnce(
      makeRequest({ status: "REJECTED", currentStep: 0 }),
    );
    const user = userEvent.setup();
    const first = renderWithClient(<LeavePage />);
    await screen.findAllByText("Annual Leave");
    await user.click(
      screen.getByRole("button", {
        name: enMessages.leave.rowActions.view.replace("{name}", "Ayesha Rahman"),
      }),
    );
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByText("Family trip");
    await user.click(
      within(dialog).getByRole("button", { name: enMessages.leave.detail.review.reject }),
    );
    await waitFor(() => {
      expect(mockedRejectLeaveRequest).toHaveBeenCalledWith("leave-1", { note: null });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.leave.detail.review.rejected);
    first.unmount();

    authState.user = { employeeId: "hr-1", role: "HR_MANAGER" };
    mockedGetLeaveRequest.mockResolvedValue(makeRequest());
    const second = renderWithClient(<LeavePage />);
    await screen.findAllByText("Annual Leave");
    await user.click(
      screen.getByRole("button", {
        name: enMessages.leave.rowActions.view.replace("{name}", "Ayesha Rahman"),
      }),
    );
    const secondDialog = await screen.findByRole("dialog");
    await within(secondDialog).findByText("Family trip");
    expect(
      within(secondDialog).queryByRole("button", {
        name: enMessages.leave.detail.review.approve,
      }),
    ).not.toBeInTheDocument();
    second.unmount();
  });
});

describe("TeamLeaveRequestsSection", () => {
  it("validates draft date ranges, applies filters and clears them", async () => {
    authState.permissions = MANAGER_PERMISSIONS;
    authState.user = { employeeId: "mgr-1", role: "DEPARTMENT_MANAGER" };
    const user = userEvent.setup();
    renderWithClient(<LeavePage />);

    await user.click(
      await screen.findByRole("tab", { name: enMessages.leave.tabs.teamRequests }),
    );
    await screen.findByRole("table", { name: enMessages.leave.team.caption });

    fireEvent.change(screen.getByLabelText(enMessages.leave.filters.fromLabel), {
      target: { value: "2026-03-10" },
    });
    fireEvent.change(screen.getByLabelText(enMessages.leave.filters.toLabel), {
      target: { value: "2026-03-01" },
    });
    await user.click(
      screen.getByRole("button", { name: enMessages.leave.team.applyFilters }),
    );
    expect(
      await screen.findByText(enMessages.leave.filters.dateRangeInvalid),
    ).toBeInTheDocument();
    expect(mockedGetLeaveRequests).toHaveBeenLastCalledWith({
      page: 1,
      limit: 10,
      sortBy: "createdAt",
      sortOrder: "desc",
    });

    fireEvent.change(screen.getByLabelText(enMessages.leave.filters.toLabel), {
      target: { value: "2026-03-20" },
    });
    await user.click(
      screen.getByRole("combobox", { name: enMessages.leave.filters.statusLabel }),
    );
    await user.click(
      await screen.findByRole("option", { name: enMessages.leave.status.APPROVED }),
    );
    await user.click(
      screen.getByRole("combobox", { name: enMessages.leave.filters.leaveTypeLabel }),
    );
    await user.click(await screen.findByRole("option", { name: "Annual Leave" }));
    await user.click(
      screen.getByRole("combobox", { name: enMessages.leave.filters.employeeLabel }),
    );
    await user.click(await screen.findByRole("option", { name: "Ayesha Rahman" }));
    await user.click(
      screen.getByRole("button", { name: enMessages.leave.team.applyFilters }),
    );
    await waitFor(() => {
      expect(mockedGetLeaveRequests).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        status: "APPROVED",
        leaveTypeId: "type-1",
        employeeId: "emp-1",
        from: "2026-03-10",
        to: "2026-03-20",
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });
    expect(mockedGetEmployees).toHaveBeenCalledWith({
      page: 1,
      limit: 100,
      sortBy: "firstName",
      sortOrder: "asc",
    });

    await user.click(
      screen.getByRole("button", { name: enMessages.leave.filters.clear }),
    );
    await waitFor(() => {
      expect(
        screen.getByRole("combobox", { name: enMessages.leave.filters.statusLabel }),
      ).toHaveTextContent(enMessages.leave.filters.statusAll);
    });
    expect(screen.getByLabelText(enMessages.leave.filters.fromLabel)).toHaveValue("");
    expect(screen.getByLabelText(enMessages.leave.filters.toLabel)).toHaveValue("");
    expect(
      screen.getByRole("combobox", { name: enMessages.leave.filters.employeeLabel }),
    ).toHaveTextContent(enMessages.leave.filters.employeeAll);
  });

  it("hides the employee filter without employee:read and displays request errors", async () => {
    authState.permissions = [
      PERMISSIONS.LEAVE_READ,
      PERMISSIONS.LEAVE_APPROVE,
      PERMISSIONS.LEAVE_TYPE_READ,
    ];
    mockedGetLeaveRequests.mockRejectedValueOnce(new NetworkError());
    renderWithClient(<LeavePage />);
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("tab", { name: enMessages.leave.tabs.teamRequests }),
    );
    expect(
      await screen.findByText(enMessages.leave.errors.network),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("combobox", { name: enMessages.leave.filters.employeeLabel }),
    ).not.toBeInTheDocument();
    expect(mockedGetEmployees).not.toHaveBeenCalled();
  });
});

describe("LeavePage localization", () => {
  it.each(["bn", "hi"] as const)(
    "renders localized leave headings and balances in %s",
    async (locale) => {
      const messages = makeMessages(locale);
      const view = renderWithClient(<LeavePage />, locale);
      expect(
        await screen.findByRole("heading", {
          level: 1,
          name: messages.leave.header.title,
        }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("tab", { name: messages.leave.tabs.myLeave }),
      ).toBeInTheDocument();
      expect(await screen.findByText(messages.leave.balances.title)).toBeInTheDocument();
      expect(
        screen.getByText(
          messages.leave.balances.daysValue.replace(
            "{days}",
            formatNumber(9, locale),
          ),
        ),
      ).toBeInTheDocument();
      view.unmount();

      authState.permissions = [];
      renderWithClient(<LeavePage />, locale);
      expect(
        screen.getByRole("heading", {
          level: 1,
          name: messages.leave.access.title,
        }),
      ).toBeInTheDocument();
    },
  );
});
