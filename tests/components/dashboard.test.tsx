import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { renderWithIntl } from "@/test/render";
import { DashboardView } from "@/features/dashboard/dashboard-view";
import type { Locale } from "@/i18n/routing";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import { getDashboardMetrics, getHeadcountGrowthAnalytics } from "@/lib/api/analytics";
import {
  getAttendanceAnalytics,
  getAttendanceSummary,
  getMyAttendance,
} from "@/lib/api/attendance";
import { getEmployees, getMyEmployee } from "@/lib/api/employees";
import { getLeaveRequests, getMyLeaveBalances, getMyLeaveRequests } from "@/lib/api/leave";
import {
  getNotifications,
  getUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/api/notifications";
import { getHolidays } from "@/lib/api/shifts-holidays";
import { ApiError } from "@/lib/api/errors";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { formatNumber } from "@/lib/utils/format";
import type {
  AttendanceAnalytics,
  AttendanceRecord,
  AttendanceTotals,
  DashboardMetrics,
  Employee,
  FeatureKey,
  HeadcountGrowthAnalytics,
  Holiday,
  LeaveBalance,
  Notification,
  SubscriptionOverview,
} from "@/types/api";

const authState = vi.hoisted(() => ({
  permissions: [] as string[],
  isPlatformOwner: false,
}));

const subscriptionState = vi.hoisted(() => ({
  overview: null as SubscriptionOverview | null,
  isLoading: false,
  error: null as unknown,
  refetch: vi.fn(),
}));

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
}));

vi.mock("@/lib/auth/auth-context", () => ({
  useAuth: () => ({
    can: (permission: string) => authState.permissions.includes(permission),
    isPlatformOwner: authState.isPlatformOwner,
  }),
}));

vi.mock("@/lib/subscription/subscription-context", () => ({
  useSubscription: () => ({
    overview: subscriptionState.overview,
    features: subscriptionState.overview?.features ?? [],
    hasFeature: (feature: string) =>
      subscriptionState.overview?.features.some((value) => value === feature) ?? false,
    isLoading: subscriptionState.isLoading,
    error: subscriptionState.error,
    refetch: subscriptionState.refetch,
  }),
}));

vi.mock("@/lib/api/analytics", () => ({
  getDashboardMetrics: vi.fn(),
  getHeadcountGrowthAnalytics: vi.fn(),
}));

vi.mock("@/lib/api/attendance", () => ({
  getAttendanceAnalytics: vi.fn(),
  getAttendanceSummary: vi.fn(),
  getMyAttendance: vi.fn(),
}));

vi.mock("@/lib/api/employees", () => ({
  getEmployees: vi.fn(),
  getMyEmployee: vi.fn(),
}));

vi.mock("@/lib/api/leave", () => ({
  getLeaveRequests: vi.fn(),
  getMyLeaveRequests: vi.fn(),
  getMyLeaveBalances: vi.fn(),
}));

vi.mock("@/lib/api/notifications", () => ({
  getNotifications: vi.fn(),
  getUnreadNotificationCount: vi.fn(),
  markAllNotificationsRead: vi.fn(),
  markNotificationRead: vi.fn(),
}));

vi.mock("@/lib/api/shifts-holidays", () => ({
  getHolidays: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const mockedGetDashboardMetrics = vi.mocked(getDashboardMetrics);
const mockedGetHeadcountGrowthAnalytics = vi.mocked(getHeadcountGrowthAnalytics);
const mockedGetAttendanceAnalytics = vi.mocked(getAttendanceAnalytics);
const mockedGetAttendanceSummary = vi.mocked(getAttendanceSummary);
const mockedGetMyAttendance = vi.mocked(getMyAttendance);
const mockedGetEmployees = vi.mocked(getEmployees);
const mockedGetMyEmployee = vi.mocked(getMyEmployee);
const mockedGetLeaveRequests = vi.mocked(getLeaveRequests);
const mockedGetMyLeaveBalances = vi.mocked(getMyLeaveBalances);
const mockedGetMyLeaveRequests = vi.mocked(getMyLeaveRequests);
const mockedGetNotifications = vi.mocked(getNotifications);
const mockedGetUnreadNotificationCount = vi.mocked(getUnreadNotificationCount);
const mockedMarkAllNotificationsRead = vi.mocked(markAllNotificationsRead);
const mockedMarkNotificationRead = vi.mocked(markNotificationRead);
const mockedGetHolidays = vi.mocked(getHolidays);
const mockedToastSuccess = vi.mocked(toast.success);

function makeSubscription(features: FeatureKey[]): SubscriptionOverview {
  return {
    organizationId: "org-1",
    plan: {
      id: "plan-growth",
      code: "GROWTH",
      name: "Growth",
      description: "Growth plan",
      contactSales: false,
      features,
    },
    subscription: {
      id: "sub-1",
      status: "ACTIVE",
      billingCycle: "MONTHLY",
      currency: "USD",
      currentPeriodStart: "2026-12-01T00:00:00.000Z",
      currentPeriodEnd: "2027-01-01T00:00:00.000Z",
      trialEndsAt: null,
      gracePeriodEndsAt: null,
      cancelAtPeriodEnd: false,
      canceledAt: null,
    },
    fallbackToFree: false,
    reason: "ACTIVE_SUBSCRIPTION",
    features,
    limits: { maxEmployees: null, maxStorageMb: 20480, maxAdminSeats: null },
    usage: {
      employees: { current: 25, limit: null, remaining: null },
      adminSeats: { current: 2, limit: null, remaining: null },
      storage: {
        usedBytes: 1024,
        limitMb: 20480,
        limitBytes: 21_474_836_480,
        remainingBytes: 21_474_835_456,
      },
    },
  };
}

function makeTotals(overrides: Partial<AttendanceTotals> = {}): AttendanceTotals {
  return {
    records: 24,
    scheduledRecords: 22,
    present: 20,
    late: 1,
    absent: 1,
    halfDay: 0,
    onLeave: 1,
    holiday: 0,
    workedMinutes: 9000,
    lateMinutes: 10,
    attendanceRate: 95.5,
    absenceRate: 4.5,
    punctualityRate: 95.2,
    ...overrides,
  };
}

const attendanceToday = makeTotals();

const metricsFixture: DashboardMetrics = {
  asOf: "2026-12-20",
  timezone: "UTC",
  headcount: {
    totalEmployees: 25,
    activeOnDate: 24,
    byStatus: { ACTIVE: 22, INACTIVE: 1, TERMINATED: 1, ON_LEAVE: 1 },
    newHiresThisMonth: 2,
    exitsThisMonth: 1,
  },
  attendanceToday,
  pendingLeaveRequests: 4,
  openJobOpenings: 2,
  totalApplicants: 15,
  payrollCurrentMonth: {
    id: "run-1",
    year: 2026,
    month: 12,
    status: "DRAFT",
    currency: "USD",
    grossCents: 1_000_000,
    deductionsCents: 100_000,
    netCents: 900_000,
    employeeCount: 20,
  },
  performance: { pendingReviews: 3, activeGoals: 7 },
};

const headcountAnalyticsFixture: HeadcountGrowthAnalytics = {
  from: "2026-07-01",
  to: "2026-12-20",
  openingHeadcount: 20,
  closingHeadcount: 25,
  totalHires: 7,
  totalExits: 2,
  series: [
    {
      period: "2026-07",
      startDate: "2026-07-01",
      endDate: "2026-07-31",
      hires: 2,
      exits: 0,
      headcount: 22,
    },
  ],
};

const attendanceAnalyticsFixture: AttendanceAnalytics = {
  from: "2026-07-01",
  to: "2026-12-20",
  totals: attendanceToday,
  byDepartment: [],
  byDay: [{ date: "2026-12-20", ...attendanceToday }],
};

const employeeFixture: Employee = {
  id: "emp-1",
  employeeCode: "EMP-001",
  firstName: "Ayesha",
  lastName: "Rahman",
  fullName: "Ayesha Rahman",
  email: "ayesha@example.com",
  phone: null,
  dateOfBirth: null,
  gender: null,
  dateOfJoining: "2024-01-15",
  dateOfLeaving: null,
  employmentStatus: "ACTIVE",
  employmentType: "FULL_TIME",
  departmentId: "dep-1",
  department: { id: "dep-1", name: "People Operations" },
  designationId: "des-1",
  designation: { id: "des-1", title: "HR Specialist" },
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
  createdAt: "2024-01-15T00:00:00.000Z",
  updatedAt: "2026-01-15T00:00:00.000Z",
  deletedAt: null,
};

const attendanceRecordFixture: AttendanceRecord = {
  id: "att-1",
  employeeId: "emp-1",
  employee: {
    id: "emp-1",
    employeeCode: "EMP-001",
    firstName: "Ayesha",
    lastName: "Rahman",
    fullName: "Ayesha Rahman",
    departmentId: "dep-1",
    department: { id: "dep-1", name: "People Operations" },
  },
  date: "2026-12-20",
  shiftId: null,
  shift: null,
  checkInAt: "2026-12-20T09:00:00.000Z",
  checkOutAt: null,
  status: "PRESENT",
  workedMinutes: 480,
  lateMinutes: 0,
  notes: null,
  markedByUserId: null,
  markedBy: null,
  createdAt: "2026-12-20T09:00:00.000Z",
  updatedAt: "2026-12-20T09:00:00.000Z",
};

const leaveBalanceFixture: LeaveBalance = {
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
  leaveTypeId: "lt-1",
  leaveType: { id: "lt-1", name: "Annual Leave", code: "ANNUAL" },
  year: 2026,
  allocatedDays: 12,
  usedDays: 2,
  remainingDays: 10,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const notificationFixture: Notification = {
  id: "notif-1",
  type: "PAYROLL",
  title: "Your payslip is ready",
  message: "The December payslip has been published.",
  data: null,
  isRead: false,
  readAt: null,
  createdAt: "2026-12-20T08:00:00.000Z",
};

const holidayFixture: Holiday = {
  id: "hol-1",
  name: "New Year's Day",
  date: "2027-01-01",
  description: "Public holiday",
  isOptional: false,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const emptyMeta = { page: 1, limit: 1, total: 0, totalPages: 0 };

function renderDashboard(locale: Locale = "en") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return renderWithIntl(
    <QueryClientProvider client={client}>
      <DashboardView />
    </QueryClientProvider>,
    undefined,
    locale,
  );
}

beforeEach(() => {
  authState.permissions = [];
  authState.isPlatformOwner = false;
  subscriptionState.overview = null;
  subscriptionState.isLoading = false;
  subscriptionState.error = null;
  subscriptionState.refetch.mockReset();

  mockedGetDashboardMetrics.mockReset();
  mockedGetHeadcountGrowthAnalytics.mockReset();
  mockedGetAttendanceAnalytics.mockReset();
  mockedGetAttendanceSummary.mockReset();
  mockedGetMyAttendance.mockReset();
  mockedGetEmployees.mockReset();
  mockedGetMyEmployee.mockReset();
  mockedGetLeaveRequests.mockReset();
  mockedGetMyLeaveBalances.mockReset();
  mockedGetMyLeaveRequests.mockReset();
  mockedGetNotifications.mockReset();
  mockedGetUnreadNotificationCount.mockReset();
  mockedMarkAllNotificationsRead.mockReset();
  mockedMarkNotificationRead.mockReset();
  mockedGetHolidays.mockReset();
  mockedToastSuccess.mockReset();

  mockedGetDashboardMetrics.mockResolvedValue(metricsFixture);
  mockedGetHeadcountGrowthAnalytics.mockResolvedValue(headcountAnalyticsFixture);
  mockedGetAttendanceAnalytics.mockResolvedValue(attendanceAnalyticsFixture);
  mockedGetAttendanceSummary.mockResolvedValue({
    from: "2026-12-20",
    to: "2026-12-20",
    totals: {
      records: 24,
      present: 20,
      absent: 2,
      late: 1,
      halfDay: 0,
      onLeave: 1,
      holiday: 0,
      workedMinutes: 9000,
      lateMinutes: 10,
      employees: 24,
    },
    byEmployee: [],
  });
  mockedGetEmployees.mockResolvedValue({
    data: [],
    meta: { page: 1, limit: 1, total: 25, totalPages: 25 },
  });
  mockedGetLeaveRequests.mockResolvedValue({
    data: [],
    meta: { page: 1, limit: 1, total: 4, totalPages: 4 },
  });
  mockedGetNotifications.mockResolvedValue({
    data: [notificationFixture],
    meta: { page: 1, limit: 6, total: 1, totalPages: 1 },
  });
  mockedGetUnreadNotificationCount.mockResolvedValue({ unreadCount: 1 });
  mockedGetHolidays.mockResolvedValue({
    data: [holidayFixture],
    meta: { page: 1, limit: 4, total: 1, totalPages: 1 },
  });
  mockedGetMyEmployee.mockResolvedValue(employeeFixture);
  mockedGetMyAttendance.mockResolvedValue({
    data: [attendanceRecordFixture],
    meta: emptyMeta,
  });
  mockedGetMyLeaveBalances.mockResolvedValue({
    data: [leaveBalanceFixture],
    meta: { total: 1, count: 1 },
  });
  mockedGetMyLeaveRequests.mockResolvedValue({
    data: [],
    meta: { page: 1, limit: 1, total: 2, totalPages: 2 },
  });
});

const COMPANY_ADMIN_PERMISSIONS = [
  PERMISSIONS.ANALYTICS_VIEW,
  PERMISSIONS.ANALYTICS_ADVANCED,
  PERMISSIONS.EMPLOYEE_READ,
  PERMISSIONS.ATTENDANCE_READ,
  PERMISSIONS.LEAVE_READ,
  PERMISSIONS.LEAVE_APPROVE,
  PERMISSIONS.HOLIDAY_READ,
  PERMISSIONS.NOTIFICATION_READ,
  PERMISSIONS.PERFORMANCE_READ,
  PERMISSIONS.REPORTS_VIEW,
];

describe("DashboardView", () => {
  it("renders live company KPIs, charts, notifications and date-range validation", async () => {
    authState.permissions = COMPANY_ADMIN_PERMISSIONS;
    subscriptionState.overview = makeSubscription([
      "core_hr",
      "attendance",
      "leave",
      "documents",
      "basic_reports",
      "advanced_analytics",
      "payroll",
      "performance",
      "recruitment",
    ]);

    renderDashboard();

    expect(screen.getByText("Loading your dashboard...")).toBeInTheDocument();
    expect(await screen.findByText("Total employees")).toBeInTheDocument();
    expect(screen.getByText("Payroll this month")).toBeInTheDocument();
    expect(screen.getByText("$9,000.00")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /25 employees: Active 22/ })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /24 attendance records today: Present 20/ })).toBeInTheDocument();
    expect(screen.getByText("Pending approvals")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Review leave" })).toHaveAttribute("href", "/leave");
    expect(screen.getByRole("link", { name: "Review performance" })).toHaveAttribute(
      "href",
      "/performance",
    );

    expect(await screen.findByText("Your payslip is ready")).toBeInTheDocument();
    expect(await screen.findByText("New Year's Day")).toBeInTheDocument();
    expect(await screen.findByRole("img", { name: /Headcount grew from 20 to 25/ })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /Attendance rate was 95.5%/ })).toBeInTheDocument();
    expect(mockedGetDashboardMetrics).toHaveBeenCalledTimes(1);
    expect(mockedGetHeadcountGrowthAnalytics).toHaveBeenCalledWith({
      from: expect.any(String),
      to: expect.any(String),
    });

    const fromInput = screen.getByLabelText("From");
    const toInput = screen.getByLabelText("To");
    fireEvent.change(fromInput, { target: { value: "2026-12-10" } });
    fireEvent.change(toInput, { target: { value: "2026-12-01" } });
    await userEvent.click(screen.getByRole("button", { name: "Apply range" }));
    expect(
      await screen.findByText("The start date must be on or before the end date."),
    ).toBeInTheDocument();
    expect(mockedGetHeadcountGrowthAnalytics).toHaveBeenCalledTimes(1);

    fireEvent.change(fromInput, { target: { value: "2026-01-01" } });
    fireEvent.change(toInput, { target: { value: "2026-01-31" } });
    await userEvent.click(screen.getByRole("button", { name: "Apply range" }));
    await waitFor(() =>
      expect(mockedGetHeadcountGrowthAnalytics).toHaveBeenLastCalledWith({
        from: "2026-01-01",
        to: "2026-01-31",
      }),
    );
  });

  it("falls back to the core snapshot with upgrade and empty states without basic reports", async () => {
    authState.permissions = COMPANY_ADMIN_PERMISSIONS.filter(
      (permission) => permission !== PERMISSIONS.ANALYTICS_ADVANCED,
    );
    subscriptionState.overview = makeSubscription(["core_hr", "attendance", "leave"]);
    mockedGetNotifications.mockResolvedValue({ data: [], meta: emptyMeta });
    mockedGetUnreadNotificationCount.mockResolvedValue({ unreadCount: 0 });
    mockedGetHolidays.mockResolvedValue({ data: [], meta: emptyMeta });

    renderDashboard();

    expect(await screen.findByText("Unlock the full company dashboard")).toBeInTheDocument();
    expect(screen.getByText("Workspace overview")).toBeInTheDocument();
    expect(await screen.findByText("Total employee records")).toBeInTheDocument();
    expect(screen.getByText("20 present · 2 absent")).toBeInTheDocument();
    expect(mockedGetDashboardMetrics).not.toHaveBeenCalled();
    expect(mockedGetEmployees).toHaveBeenCalledWith({ page: 1, limit: 1 });
    expect(mockedGetAttendanceSummary).toHaveBeenCalledWith({
      from: expect.any(String),
      to: expect.any(String),
    });
    expect(mockedGetLeaveRequests).toHaveBeenCalledWith({
      page: 1,
      limit: 1,
      status: "PENDING",
    });
    expect(
      screen.getByText(
        "Upgrade to a plan with advanced analytics to explore headcount growth and attendance trends.",
      ),
    ).toBeInTheDocument();
    expect(await screen.findByText("You're all caught up")).toBeInTheDocument();
    expect(await screen.findByText("No upcoming holidays")).toBeInTheDocument();
  });

  it("falls back to the core snapshot when the dashboard endpoint reports the feature unavailable", async () => {
    authState.permissions = COMPANY_ADMIN_PERMISSIONS;
    subscriptionState.overview = makeSubscription(["core_hr", "attendance", "leave", "basic_reports"]);
    mockedGetDashboardMetrics.mockRejectedValue(
      new ApiError({
        status: 403,
        code: "FEATURE_NOT_AVAILABLE",
        message: "Feature not available on this plan",
      }),
    );

    renderDashboard();

    expect(await screen.findByText("Unlock the full company dashboard")).toBeInTheDocument();
    expect(await screen.findByText("Total employee records")).toBeInTheDocument();
    expect(mockedGetDashboardMetrics).toHaveBeenCalledTimes(1);
    expect(mockedGetEmployees).toHaveBeenCalledTimes(1);
  });

  it("shows an error state with retry when the dashboard request fails", async () => {
    authState.permissions = COMPANY_ADMIN_PERMISSIONS;
    subscriptionState.overview = makeSubscription([
      "core_hr",
      "attendance",
      "leave",
      "basic_reports",
    ]);
    mockedGetDashboardMetrics
      .mockRejectedValueOnce(
        new ApiError({ status: 500, code: "INTERNAL_ERROR", message: "Dashboard unavailable" }),
      )
      .mockResolvedValueOnce(metricsFixture);

    renderDashboard();

    expect(await screen.findByText("Couldn't load the dashboard")).toBeInTheDocument();
    expect(screen.getByText("Dashboard unavailable")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Total employees")).toBeInTheDocument();
    expect(mockedGetDashboardMetrics).toHaveBeenCalledTimes(2);
  });

  it("renders employee self-service data when subscription features are unavailable", async () => {
    authState.permissions = [
      PERMISSIONS.EMPLOYEE_SELF,
      PERMISSIONS.ATTENDANCE_SELF,
      PERMISSIONS.LEAVE_SELF,
      PERMISSIONS.HOLIDAY_READ,
      PERMISSIONS.NOTIFICATION_READ,
    ];
    subscriptionState.overview = null;

    renderDashboard();

    expect(await screen.findByText("Ayesha Rahman")).toBeInTheDocument();
    expect(screen.getByText("EMP-001")).toBeInTheDocument();
    expect(screen.getByText("HR Specialist")).toBeInTheDocument();
    expect(screen.getByText("People Operations")).toBeInTheDocument();
    expect(screen.getByText("Present")).toBeInTheDocument();
    expect(screen.getByText("10 of 12 days remaining")).toBeInTheDocument();
    expect(screen.getByText("Annual Leave")).toBeInTheDocument();
    expect(screen.getByText("Pending leave requests")).toBeInTheDocument();
    expect(screen.getByText("Your leave requests awaiting approval.")).toBeInTheDocument();
    expect(screen.getAllByText("2").length).toBeGreaterThan(0);
    expect(await screen.findByText("Your payslip is ready")).toBeInTheDocument();
    expect(await screen.findByText("New Year's Day")).toBeInTheDocument();
    expect(screen.queryByText("This dashboard section isn't included in your current plan.")).toBeNull();
    expect(mockedGetMyEmployee).toHaveBeenCalledTimes(1);
    expect(mockedGetMyAttendance).toHaveBeenCalledWith(
      expect.objectContaining({ from: expect.any(String), to: expect.any(String) }),
    );
    expect(mockedGetMyLeaveBalances).toHaveBeenCalledTimes(1);
    expect(mockedGetMyLeaveRequests).toHaveBeenCalledWith({
      page: 1,
      limit: 1,
      status: "PENDING",
    });
    expect(mockedGetHolidays).toHaveBeenCalledWith(
      expect.objectContaining({ limit: 4, sortOrder: "asc" }),
    );
    expect(mockedGetNotifications).toHaveBeenCalledWith({ page: 1, limit: 6 });
  });

  it("shows the platform console entry for platform owners", () => {
    authState.isPlatformOwner = true;

    renderDashboard();

    expect(screen.getByText("Platform console")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open platform console" })).toHaveAttribute(
      "href",
      "/platform",
    );
    expect(mockedGetDashboardMetrics).not.toHaveBeenCalled();
    expect(mockedGetMyEmployee).not.toHaveBeenCalled();
  });

  it("shows the subscription loading and error states", async () => {
    subscriptionState.isLoading = true;
    const { unmount } = renderDashboard();
    expect(screen.getByText("Loading your dashboard...")).toBeInTheDocument();
    expect(mockedGetDashboardMetrics).not.toHaveBeenCalled();
    unmount();

    subscriptionState.isLoading = false;
    subscriptionState.error = new ApiError({
      status: 500,
      code: "INTERNAL_ERROR",
      message: "Subscription unavailable",
    });
    renderDashboard();

    expect(await screen.findByText("Couldn't load your plan")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(subscriptionState.refetch).toHaveBeenCalledTimes(1);
  });

  it("shows unavailable hints for plan-gated modules and filters quick actions", async () => {
    authState.permissions = [
      ...COMPANY_ADMIN_PERMISSIONS,
      PERMISSIONS.PAYROLL_READ,
      PERMISSIONS.SUBSCRIPTION_READ,
    ];
    subscriptionState.overview = makeSubscription([
      "core_hr",
      "attendance",
      "leave",
      "basic_reports",
    ]);
    mockedGetDashboardMetrics.mockResolvedValue({
      ...metricsFixture,
      payrollCurrentMonth: null,
      openJobOpenings: null,
      totalApplicants: null,
      performance: null,
    });

    renderDashboard();

    expect(await screen.findByText("Total employees")).toBeInTheDocument();
    expect(screen.getByText("Payroll data is not available on your plan")).toBeInTheDocument();
    expect(
      screen.getByText("Recruitment data is not available on your plan"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Performance data is not available on your plan"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Performance data is not available on your plan."),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Unavailable").length).toBeGreaterThanOrEqual(4);
    expect(screen.queryByRole("link", { name: "Payroll" })).toBeNull();
    expect(screen.getByRole("link", { name: "Employees" })).toHaveAttribute(
      "href",
      "/employees",
    );
    expect(screen.getByRole("link", { name: "Reports" })).toHaveAttribute("href", "/reports");
    expect(screen.getByRole("link", { name: "Subscription" })).toHaveAttribute(
      "href",
      "/settings/subscription",
    );
  });

  it("locks advanced analytics when the plan lacks advanced analytics", async () => {
    authState.permissions = COMPANY_ADMIN_PERMISSIONS;
    subscriptionState.overview = makeSubscription([
      "core_hr",
      "attendance",
      "leave",
      "basic_reports",
    ]);

    renderDashboard();

    expect(await screen.findByText("Total employees")).toBeInTheDocument();
    expect(screen.getByText("Advanced analytics")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Upgrade to a plan with advanced analytics to explore headcount growth and attendance trends.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View plans" })).toHaveAttribute(
      "href",
      "/settings/subscription",
    );
    expect(mockedGetHeadcountGrowthAnalytics).not.toHaveBeenCalled();
    expect(mockedGetAttendanceAnalytics).not.toHaveBeenCalled();
  });

  it("validates advanced analytics date ranges before requesting data", async () => {
    authState.permissions = COMPANY_ADMIN_PERMISSIONS;
    subscriptionState.overview = makeSubscription([
      "core_hr",
      "attendance",
      "leave",
      "basic_reports",
      "advanced_analytics",
    ]);

    renderDashboard();

    expect(await screen.findByText("Total employees")).toBeInTheDocument();
    const fromInput = screen.getByLabelText("From");
    const toInput = screen.getByLabelText("To");

    fireEvent.change(fromInput, { target: { value: "" } });
    await userEvent.click(screen.getByRole("button", { name: "Apply range" }));
    expect(await screen.findByText("Enter valid start and end dates.")).toBeInTheDocument();
    expect(fromInput).toHaveAttribute("aria-invalid", "true");
    expect(mockedGetHeadcountGrowthAnalytics).toHaveBeenCalledTimes(1);

    fireEvent.change(fromInput, { target: { value: "2025-01-01" } });
    fireEvent.change(toInput, { target: { value: "2026-12-31" } });
    await userEvent.click(screen.getByRole("button", { name: "Apply range" }));
    expect(
      await screen.findByText("The date range can be at most 366 days."),
    ).toBeInTheDocument();
    expect(mockedGetHeadcountGrowthAnalytics).toHaveBeenCalledTimes(1);
    expect(mockedGetAttendanceAnalytics).toHaveBeenCalledTimes(1);
  });

  it("locks upcoming holidays when the plan lacks the attendance module", async () => {
    authState.permissions = COMPANY_ADMIN_PERMISSIONS;
    subscriptionState.overview = makeSubscription(["core_hr", "leave"]);

    renderDashboard();

    expect(await screen.findByText("Unlock the full company dashboard")).toBeInTheDocument();
    expect(await screen.findByText("Holidays need the attendance module")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Upgrade to a plan with attendance to see the upcoming holiday calendar.",
      ),
    ).toBeInTheDocument();
    expect(mockedGetHolidays).not.toHaveBeenCalled();
    expect(mockedGetAttendanceSummary).not.toHaveBeenCalled();
  });

  it("shows error states with retry for notifications and holidays", async () => {
    authState.permissions = COMPANY_ADMIN_PERMISSIONS;
    subscriptionState.overview = makeSubscription([
      "core_hr",
      "attendance",
      "leave",
      "basic_reports",
    ]);
    mockedGetNotifications.mockRejectedValue(
      new ApiError({
        status: 500,
        code: "INTERNAL_ERROR",
        message: "Notifications unavailable",
      }),
    );
    mockedGetHolidays.mockRejectedValue(
      new ApiError({
        status: 500,
        code: "INTERNAL_ERROR",
        message: "Holidays unavailable",
      }),
    );

    renderDashboard();

    expect(await screen.findByText("Couldn't load notifications")).toBeInTheDocument();
    expect(screen.getByText("Notifications unavailable")).toBeInTheDocument();
    expect(await screen.findByText("Couldn't load holidays")).toBeInTheDocument();
    expect(screen.getByText("Holidays unavailable")).toBeInTheDocument();

    const retryButtons = screen.getAllByRole("button", { name: "Try again" });
    expect(retryButtons).toHaveLength(2);
    await userEvent.click(retryButtons[0]);
    await userEvent.click(retryButtons[1]);
    await waitFor(() => expect(mockedGetNotifications).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(mockedGetHolidays).toHaveBeenCalledTimes(2));
  });

  it("marks a notification and all notifications as read from the dashboard", async () => {
    authState.permissions = COMPANY_ADMIN_PERMISSIONS;
    subscriptionState.overview = makeSubscription([
      "core_hr",
      "attendance",
      "leave",
      "basic_reports",
    ]);
    mockedMarkNotificationRead.mockResolvedValue({
      ...notificationFixture,
      isRead: true,
      readAt: "2026-12-20T09:00:00.000Z",
    });
    mockedMarkAllNotificationsRead.mockResolvedValue({ updatedCount: 1 });

    renderDashboard();

    const markReadButton = await screen.findByRole("button", { name: "Mark as read" });
    await userEvent.click(markReadButton);
    await waitFor(() =>
      expect(mockedMarkNotificationRead).toHaveBeenCalledWith("notif-1", expect.anything()),
    );
    expect(mockedToastSuccess).toHaveBeenCalledWith("Notification marked as read");

    const markAllButton = screen.getByRole("button", { name: "Mark all as read" });
    await waitFor(() => expect(markAllButton).toBeEnabled());
    await userEvent.click(markAllButton);
    await waitFor(() => expect(mockedMarkAllNotificationsRead).toHaveBeenCalledTimes(1));
    expect(mockedToastSuccess).toHaveBeenCalledWith("All notifications marked as read");
  });

  it("locks employee dashboard sections not included in the plan", async () => {
    authState.permissions = [
      PERMISSIONS.EMPLOYEE_SELF,
      PERMISSIONS.ATTENDANCE_SELF,
      PERMISSIONS.LEAVE_SELF,
    ];
    subscriptionState.overview = makeSubscription(["documents"]);

    renderDashboard();

    expect(await screen.findByRole("heading", { name: "My profile" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Today's attendance" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Leave balances" })).toBeInTheDocument();
    expect(
      screen.getAllByText("This dashboard section isn't included in your current plan."),
    ).toHaveLength(3);
    expect(mockedGetMyEmployee).not.toHaveBeenCalled();
    expect(mockedGetMyAttendance).not.toHaveBeenCalled();
    expect(mockedGetMyLeaveBalances).not.toHaveBeenCalled();
    expect(mockedGetMyLeaveRequests).not.toHaveBeenCalled();
  });

  it("shows empty states on the employee dashboard when self-service data is empty", async () => {
    authState.permissions = [
      PERMISSIONS.EMPLOYEE_SELF,
      PERMISSIONS.ATTENDANCE_SELF,
      PERMISSIONS.LEAVE_SELF,
    ];
    subscriptionState.overview = makeSubscription(["core_hr", "attendance", "leave"]);
    mockedGetMyAttendance.mockResolvedValue({ data: [], meta: emptyMeta });
    mockedGetMyLeaveBalances.mockResolvedValue({
      data: [],
      meta: { total: 0, count: 0 },
    });
    mockedGetMyLeaveRequests.mockResolvedValue({ data: [], meta: emptyMeta });

    renderDashboard();

    expect(await screen.findByText("No attendance recorded today")).toBeInTheDocument();
    expect(
      screen.getByText("Your record will appear here once attendance is marked."),
    ).toBeInTheDocument();
    expect(await screen.findByText("No leave balances yet")).toBeInTheDocument();
    expect(
      screen.getByText("Leave balances will appear here once they are set up."),
    ).toBeInTheDocument();
    expect(screen.getByText("Your leave requests awaiting approval.")).toBeInTheDocument();
  });

  const localizedMessages = { bn: bnMessages, hi: hiMessages } as const;

  it.each(["bn", "hi"] as const)(
    "localizes the core dashboard labels and numbers in %s",
    async (locale) => {
      authState.permissions = COMPANY_ADMIN_PERMISSIONS;
      subscriptionState.overview = makeSubscription(["core_hr", "attendance", "leave"]);
      const messages = localizedMessages[locale];

      renderDashboard(locale);

      expect(await screen.findByText(messages.dashboard.upgrade.title)).toBeInTheDocument();
      expect(await screen.findByText(messages.dashboard.core.attendancePresent)).toBeInTheDocument();
      expect(await screen.findByText(formatNumber(25, locale))).toBeInTheDocument();
      expect(
        await screen.findByText(messages.dashboard.notifications.title),
      ).toBeInTheDocument();
      expect(screen.getByText(messages.dashboard.quickActions.title)).toBeInTheDocument();
    },
  );
});
