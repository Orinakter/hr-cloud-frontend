import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { configure, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render";
import { LeaveBalancesDirectory } from "@/features/leave/balances/leave-balances-directory";
import type { Locale } from "@/i18n/routing";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import { ApiError, NetworkError } from "@/lib/api/errors";
import { getEmployees } from "@/lib/api/employees";
import {
  getLeaveBalances,
  getLeaveTypes,
  initializeLeaveBalances,
  upsertLeaveBalance,
} from "@/lib/api/leave";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { formatDate, formatNumber } from "@/lib/utils/format";
import type {
  Employee,
  LeaveBalance,
  LeaveType,
  SubscriptionOverview,
} from "@/types/api";

configure({ asyncUtilTimeout: 5000 });

const authState = vi.hoisted(() => ({ permissions: [] as string[] }));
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
  getLeaveBalances: vi.fn(),
  upsertLeaveBalance: vi.fn(),
  initializeLeaveBalances: vi.fn(),
}));

vi.mock("@/lib/api/employees", () => ({
  getEmployees: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

const mockedGetLeaveTypes = vi.mocked(getLeaveTypes);
const mockedGetLeaveBalances = vi.mocked(getLeaveBalances);
const mockedUpsertLeaveBalance = vi.mocked(upsertLeaveBalance);
const mockedInitializeLeaveBalances = vi.mocked(initializeLeaveBalances);
const mockedGetEmployees = vi.mocked(getEmployees);

const ALL_PERMISSIONS = [
  PERMISSIONS.LEAVE_BALANCE_MANAGE,
  PERMISSIONS.LEAVE_READ,
  PERMISSIONS.EMPLOYEE_READ,
  PERMISSIONS.LEAVE_TYPE_READ,
];

const currentYear = new Date().getFullYear();

const employeesFixture: Employee[] = [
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
  {
    id: "emp-2",
    employeeCode: "EMP-002",
    firstName: "Rahim",
    lastName: "Uddin",
    fullName: "Rahim Uddin",
    email: "rahim@example.com",
    phone: null,
    dateOfBirth: null,
    gender: null,
    dateOfJoining: "2024-02-01T00:00:00.000Z",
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
    createdAt: "2024-02-01T00:00:00.000Z",
    updatedAt: "2024-02-01T00:00:00.000Z",
    deletedAt: null,
  },
];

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
    updatedAt: "2026-01-10T10:00:00.000Z",
  },
  {
    id: "bal-2",
    employeeId: "emp-2",
    employee: {
      id: "emp-2",
      employeeCode: "EMP-002",
      firstName: "Rahim",
      lastName: "Uddin",
      fullName: "Rahim Uddin",
      departmentId: "dep-1",
    },
    leaveTypeId: "type-2",
    leaveType: { id: "type-2", name: "Sick Leave", code: "SICK" },
    year: currentYear,
    allocatedDays: 8,
    usedDays: 8,
    remainingDays: 0,
    createdAt: "2026-01-02T00:00:00.000Z",
    updatedAt: "2026-01-11T10:00:00.000Z",
  },
];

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

function getBalanceRow(
  caption: string,
  employeeName: string,
): HTMLElement {
  const table = screen.getByRole("table", { name: caption });
  const cell = within(table).getByText(employeeName);
  const row = cell.closest("tr");
  if (!row) {
    throw new Error(`No balance row found for ${employeeName}`);
  }
  return row;
}

beforeEach(() => {
  vi.clearAllMocks();
  authState.permissions = [...ALL_PERMISSIONS];
  subscriptionState.overview = makeOverview(["leave"]);
  subscriptionState.isLoading = false;
  toastSuccess.mockReset();
  toastError.mockReset();

  mockedGetLeaveTypes.mockReset();
  mockedGetLeaveBalances.mockReset();
  mockedUpsertLeaveBalance.mockReset();
  mockedInitializeLeaveBalances.mockReset();
  mockedGetEmployees.mockReset();

  mockedGetLeaveTypes.mockResolvedValue({
    data: leaveTypesFixture,
    meta: { page: 1, limit: 100, total: leaveTypesFixture.length, totalPages: 1 },
  });
  mockedGetEmployees.mockResolvedValue({
    data: employeesFixture,
    meta: { page: 1, limit: 100, total: employeesFixture.length, totalPages: 1 },
  });
  mockedGetLeaveBalances.mockResolvedValue({
    data: balancesFixture,
    meta: { page: 1, limit: 10, total: balancesFixture.length, totalPages: 1 },
  });
  mockedUpsertLeaveBalance.mockResolvedValue({
    ...balancesFixture[0]!,
    allocatedDays: 15.5,
    remainingDays: 12.5,
  });
  mockedInitializeLeaveBalances.mockResolvedValue({
    year: currentYear + 1,
    created: 4,
    employeeCount: 2,
    leaveTypeCount: 2,
  });
});

describe("LeaveBalancesDirectory gating", () => {
  it("blocks access without leave-balance:manage permission", () => {
    authState.permissions = [PERMISSIONS.LEAVE_READ];
    renderWithClient(<LeaveBalancesDirectory />);
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: enMessages.leaveBalances.access.title,
      }),
    ).toBeInTheDocument();
    expect(mockedGetLeaveBalances).not.toHaveBeenCalled();
  });

  it("shows a loading skeleton while subscription state resolves", () => {
    subscriptionState.overview = null;
    subscriptionState.isLoading = true;
    renderWithClient(<LeaveBalancesDirectory />);
    expect(screen.getByText(enMessages.leaveBalances.loading)).toBeInTheDocument();
    expect(mockedGetLeaveBalances).not.toHaveBeenCalled();
  });

  it("shows the upgrade state when the plan lacks the leave feature", () => {
    subscriptionState.overview = makeOverview([]);
    renderWithClient(<LeaveBalancesDirectory />);
    expect(
      screen.getByRole("heading", {
        name: enMessages.leaveBalances.access.featureTitle,
      }),
    ).toBeInTheDocument();
    expect(mockedGetLeaveBalances).not.toHaveBeenCalled();
    const links = screen.getAllByRole("link", {
      name: enMessages.leaveBalances.access.featureAction,
    });
    expect(links.some((link) => link.getAttribute("href") === "/settings/subscription")).toBe(
      true,
    );
  });

  it("maps plan and forbidden list errors to upgrade and access states", async () => {
    mockedGetLeaveBalances.mockRejectedValueOnce(
      new ApiError({
        status: 403,
        code: "FEATURE_NOT_AVAILABLE",
        message: "Feature not available",
      }),
    );
    const featureView = renderWithClient(<LeaveBalancesDirectory />);
    expect(
      await screen.findByRole("heading", {
        name: enMessages.leaveBalances.access.featureTitle,
      }),
    ).toBeInTheDocument();
    featureView.unmount();

    mockedGetLeaveBalances.mockRejectedValueOnce(
      new ApiError({
        status: 403,
        code: "FORBIDDEN",
        message: "Forbidden",
      }),
    );
    renderWithClient(<LeaveBalancesDirectory />);
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: enMessages.leaveBalances.access.title,
      }),
    ).toBeInTheDocument();
  });
});

describe("LeaveBalancesDirectory listing and filters", () => {
  it("lists balances with employee, leave type, year, allocations and dates", async () => {
    renderWithClient(<LeaveBalancesDirectory />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: enMessages.leaveBalances.header.title,
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Ayesha Rahman")).toBeInTheDocument();
    expect(screen.getByText("Rahim Uddin")).toBeInTheDocument();

    const annualRow = getBalanceRow(
      enMessages.leaveBalances.directory.caption,
      "Ayesha Rahman",
    );
    expect(within(annualRow).getByText("EMP-001")).toBeInTheDocument();
    expect(within(annualRow).getByText("Annual Leave")).toBeInTheDocument();
    expect(within(annualRow).getByText("ANNUAL")).toBeInTheDocument();
    expect(
      within(annualRow).getByText(
        formatNumber(currentYear, "en", { useGrouping: false }),
      ),
    ).toBeInTheDocument();
    expect(within(annualRow).getByText(formatNumber(12, "en"))).toBeInTheDocument();
    expect(within(annualRow).getByText(formatNumber(3, "en"))).toBeInTheDocument();
    expect(
      within(annualRow).getByText(
        enMessages.leaveBalances.directory.daysValue.replace(
          "{days}",
          formatNumber(9, "en"),
        ),
      ),
    ).toBeInTheDocument();
    expect(
      within(annualRow).getByText(
        formatDate("2026-01-10T10:00:00.000Z", "en", {
          year: "numeric",
          month: "short",
          day: "numeric",
        }),
      ),
    ).toBeInTheDocument();

    const sickRow = getBalanceRow(
      enMessages.leaveBalances.directory.caption,
      "Rahim Uddin",
    );
    expect(
      within(sickRow).getByText(
        enMessages.leaveBalances.directory.daysValue.replace(
          "{days}",
          formatNumber(0, "en"),
        ),
      ),
    ).toBeInTheDocument();

    expect(mockedGetLeaveBalances).toHaveBeenCalledWith({ page: 1, limit: 10 });
  });

  it("filters by year, employee and leave type and clears filters", async () => {
    const user = userEvent.setup();
    renderWithClient(<LeaveBalancesDirectory />);
    await screen.findByText("Ayesha Rahman");

    await user.click(
      screen.getByRole("combobox", {
        name: enMessages.leaveBalances.directory.yearLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: formatNumber(currentYear, "en", { useGrouping: false }),
      }),
    );
    await waitFor(() => {
      expect(mockedGetLeaveBalances).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        year: currentYear,
      });
    });

    await user.click(
      screen.getByRole("combobox", {
        name: enMessages.leaveBalances.directory.employeeLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", { name: "Ayesha Rahman (EMP-001)" }),
    );
    await waitFor(() => {
      expect(mockedGetLeaveBalances).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        year: currentYear,
        employeeId: "emp-1",
      });
    });

    await user.click(
      screen.getByRole("combobox", {
        name: enMessages.leaveBalances.directory.leaveTypeLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", { name: "Sick Leave" }),
    );
    await waitFor(() => {
      expect(mockedGetLeaveBalances).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        year: currentYear,
        employeeId: "emp-1",
        leaveTypeId: "type-2",
      });
    });

    await user.click(
      screen.getByRole("button", {
        name: enMessages.leaveBalances.directory.clearFilters,
      }),
    );
    await waitFor(() => {
      expect(
        screen.getByRole("combobox", {
          name: enMessages.leaveBalances.directory.yearLabel,
        }),
      ).toHaveTextContent(enMessages.leaveBalances.directory.yearAll);
      expect(
        screen.getByRole("combobox", {
          name: enMessages.leaveBalances.directory.employeeLabel,
        }),
      ).toHaveTextContent(enMessages.leaveBalances.directory.employeeAll);
      expect(
        screen.getByRole("combobox", {
          name: enMessages.leaveBalances.directory.leaveTypeLabel,
        }),
      ).toHaveTextContent(enMessages.leaveBalances.directory.leaveTypeAll);
    });
  });

  it("hides employee and leave type filters without read permissions", async () => {
    authState.permissions = [PERMISSIONS.LEAVE_BALANCE_MANAGE];
    renderWithClient(<LeaveBalancesDirectory />);
    await screen.findByText("Ayesha Rahman");

    expect(
      screen.queryByRole("combobox", {
        name: enMessages.leaveBalances.directory.employeeLabel,
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("combobox", {
        name: enMessages.leaveBalances.directory.leaveTypeLabel,
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("combobox", {
        name: enMessages.leaveBalances.directory.yearLabel,
      }),
    ).toBeInTheDocument();
    expect(mockedGetEmployees).not.toHaveBeenCalled();
    expect(mockedGetLeaveTypes).not.toHaveBeenCalled();
  });

  it("paginates through balance pages", async () => {
    mockedGetLeaveBalances.mockResolvedValue({
      data: balancesFixture,
      meta: { page: 1, limit: 10, total: 25, totalPages: 3 },
    });
    const user = userEvent.setup();
    renderWithClient(<LeaveBalancesDirectory />);
    await screen.findByText("Ayesha Rahman");

    expect(
      screen.getByText(
        enMessages.common.pagination.showing
          .replace("{from}", "1")
          .replace("{to}", "10")
          .replace("{total}", "25"),
      ),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", {
        name: enMessages.common.pagination.goToPage.replace("{page}", "3"),
      }),
    );
    await waitFor(() => {
      expect(mockedGetLeaveBalances).toHaveBeenLastCalledWith({ page: 3, limit: 10 });
    });
  });

  it("shows empty and no-match states and clears filters", async () => {
    mockedGetLeaveBalances.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });
    const user = userEvent.setup();
    renderWithClient(<LeaveBalancesDirectory />);

    expect(
      await screen.findByText(enMessages.leaveBalances.directory.emptyTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.leaveBalances.directory.emptyDescription),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("combobox", {
        name: enMessages.leaveBalances.directory.yearLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: formatNumber(currentYear, "en", { useGrouping: false }),
      }),
    );
    expect(
      await screen.findByText(enMessages.leaveBalances.directory.noMatchesTitle),
    ).toBeInTheDocument();

    await user.click(
      screen.getAllByRole("button", {
        name: enMessages.leaveBalances.directory.clearFilters,
      })[0]!,
    );
    expect(
      await screen.findByText(enMessages.leaveBalances.directory.emptyTitle),
    ).toBeInTheDocument();
  });

  it("shows load errors with localized messages and retries", async () => {
    mockedGetLeaveBalances.mockRejectedValueOnce(new NetworkError());
    renderWithClient(<LeaveBalancesDirectory />);

    expect(
      await screen.findByText(enMessages.leaveBalances.directory.errorTitle),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.leaveBalances.errors.network)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: enMessages.common.retry }));
    expect(await screen.findByText("Ayesha Rahman")).toBeInTheDocument();
  });
});

describe("LeaveBalancesDirectory mutations", () => {
  it("validates and creates a balance then invalidates queries", async () => {
    const user = userEvent.setup();
    const { invalidateSpy } = renderWithClient(<LeaveBalancesDirectory />);
    await screen.findByText("Ayesha Rahman");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.leaveBalances.directory.add,
      }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", {
        name: enMessages.leaveBalances.form.createTitle,
      }),
    ).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.leaveBalances.form.submitCreate,
      }),
    );
    expect(
      await within(dialog).findByText(
        enMessages.leaveBalances.validation.employeeRequired,
      ),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(enMessages.leaveBalances.validation.leaveTypeRequired),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(enMessages.leaveBalances.validation.yearRequired),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(enMessages.leaveBalances.validation.allocatedDaysRequired),
    ).toBeInTheDocument();
    expect(mockedUpsertLeaveBalance).not.toHaveBeenCalled();

    await user.click(
      within(dialog).getByRole("combobox", {
        name: enMessages.leaveBalances.form.employeeLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", { name: "Ayesha Rahman (EMP-001)" }),
    );

    await user.click(
      within(dialog).getByRole("combobox", {
        name: enMessages.leaveBalances.form.leaveTypeLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", { name: "Annual Leave (ANNUAL)" }),
    );

    await user.click(
      within(dialog).getByRole("combobox", {
        name: enMessages.leaveBalances.form.yearLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: formatNumber(currentYear, "en", { useGrouping: false }),
      }),
    );

    const daysInput = within(dialog).getByLabelText(
      new RegExp(enMessages.leaveBalances.form.allocatedDaysLabel),
    );
    fireEvent.change(daysInput, { target: { value: "366" } });
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.leaveBalances.form.submitCreate,
      }),
    );
    expect(
      await within(dialog).findByText(
        enMessages.leaveBalances.validation.allocatedDaysInvalid
          .replace("{min}", "0")
          .replace("{max}", "365"),
      ),
    ).toBeInTheDocument();
    expect(mockedUpsertLeaveBalance).not.toHaveBeenCalled();

    fireEvent.change(daysInput, { target: { value: "15.5" } });
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.leaveBalances.form.submitCreate,
      }),
    );

    await waitFor(() => {
      expect(mockedUpsertLeaveBalance).toHaveBeenCalledWith({
        employeeId: "emp-1",
        leaveTypeId: "type-1",
        year: currentYear,
        allocatedDays: 15.5,
      });
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.leave.balancesAll,
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.analytics.dashboard,
      });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.leaveBalances.form.created);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("edits a locked balance and surfaces below-used conflicts inline", async () => {
    const user = userEvent.setup();
    mockedUpsertLeaveBalance.mockRejectedValue(
      new ApiError({
        status: 409,
        code: "LEAVE_BALANCE_BELOW_USED",
        message: "Allocated days cannot be lower than the already used days",
        errors: { usedDays: 3, allocatedDays: 2 },
      }),
    );
    renderWithClient(<LeaveBalancesDirectory />);
    await screen.findByText("Ayesha Rahman");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.leaveBalances.directory.rowActions.edit.replace(
          "{name}",
          "Ayesha Rahman",
        ),
      }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", {
        name: enMessages.leaveBalances.form.editTitle,
      }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("combobox", {
        name: enMessages.leaveBalances.form.employeeLabel,
      }),
    ).toBeDisabled();
    expect(
      within(dialog).getByRole("combobox", {
        name: enMessages.leaveBalances.form.leaveTypeLabel,
      }),
    ).toBeDisabled();
    expect(
      within(dialog).getByRole("combobox", {
        name: enMessages.leaveBalances.form.yearLabel,
      }),
    ).toBeDisabled();

    const daysInput = within(dialog).getByLabelText(
      new RegExp(enMessages.leaveBalances.form.allocatedDaysLabel),
    );
    expect(daysInput).toHaveValue(12);

    fireEvent.change(daysInput, { target: { value: "2" } });
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.leaveBalances.form.submitEdit,
      }),
    );

    await waitFor(() => {
      expect(mockedUpsertLeaveBalance).toHaveBeenCalledWith({
        employeeId: "emp-1",
        leaveTypeId: "type-1",
        year: currentYear,
        allocatedDays: 2,
      });
    });
    expect(
      await within(dialog).findByText(enMessages.leaveBalances.form.saveErrorTitle),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        enMessages.leaveBalances.errors.belowUsed
          .replace("{used}", formatNumber(3, "en"))
          .replace("{allocated}", formatNumber(2, "en")),
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("initializes balances for a year and shows the summary", async () => {
    const user = userEvent.setup();
    const { invalidateSpy } = renderWithClient(<LeaveBalancesDirectory />);
    await screen.findByText("Ayesha Rahman");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.leaveBalances.directory.initialize,
      }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", {
        name: enMessages.leaveBalances.initialize.title,
      }),
    ).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole("combobox", {
        name: enMessages.leaveBalances.initialize.yearLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: formatNumber(currentYear + 1, "en", { useGrouping: false }),
      }),
    );
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.leaveBalances.initialize.submit,
      }),
    );

    await waitFor(() => {
      expect(mockedInitializeLeaveBalances).toHaveBeenCalledWith({
        year: currentYear + 1,
      });
    });
    expect(
      await within(dialog).findByText(
        enMessages.leaveBalances.initialize.successTitle.replace(
          "{year}",
          formatNumber(currentYear + 1, "en", { useGrouping: false }),
        ),
      ),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(enMessages.leaveBalances.initialize.successDescription),
    ).toBeInTheDocument();
    expect(within(dialog).getByText(formatNumber(4, "en"))).toBeInTheDocument();
    expect(within(dialog).getAllByText(formatNumber(2, "en"))).toHaveLength(2);
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.leave.balancesAll,
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.analytics.dashboard,
      });
    });
    expect(toastSuccess).toHaveBeenCalledWith(
      enMessages.leaveBalances.initialize.successTitle.replace(
        "{year}",
        formatNumber(currentYear + 1, "en", { useGrouping: false }),
      ),
    );

    await user.click(
      within(dialog).getByRole("button", { name: enMessages.leaveBalances.initialize.done }),
    );
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("shows initialization errors inside the sheet", async () => {
    const user = userEvent.setup();
    mockedInitializeLeaveBalances.mockRejectedValue(new NetworkError());
    renderWithClient(<LeaveBalancesDirectory />);
    await screen.findByText("Ayesha Rahman");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.leaveBalances.directory.initialize,
      }),
    );
    const dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.leaveBalances.initialize.submit,
      }),
    );

    expect(
      await within(dialog).findByText(enMessages.leaveBalances.initialize.errorTitle),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(enMessages.leaveBalances.errors.network),
    ).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("localizes the directory in Bengali and Hindi", async () => {
    const bn = renderWithClient(<LeaveBalancesDirectory />, "bn");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: bnMessages.leaveBalances.header.title,
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Ayesha Rahman")).toBeInTheDocument();
    const bnRow = getBalanceRow(
      bnMessages.leaveBalances.directory.caption,
      "Ayesha Rahman",
    );
    expect(
      within(bnRow).getByText(
        bnMessages.leaveBalances.directory.daysValue.replace(
          "{days}",
          formatNumber(9, "bn"),
        ),
      ),
    ).toBeInTheDocument();
    expect(
      within(bnRow).getByText(
        formatNumber(currentYear, "bn", { useGrouping: false }),
      ),
    ).toBeInTheDocument();
    bn.unmount();

    renderWithClient(<LeaveBalancesDirectory />, "hi");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: hiMessages.leaveBalances.header.title,
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Ayesha Rahman")).toBeInTheDocument();
    const hiRow = getBalanceRow(
      hiMessages.leaveBalances.directory.caption,
      "Ayesha Rahman",
    );
    expect(
      within(hiRow).getByText(
        hiMessages.leaveBalances.directory.daysValue.replace(
          "{days}",
          formatNumber(9, "hi"),
        ),
      ),
    ).toBeInTheDocument();
  });
});
