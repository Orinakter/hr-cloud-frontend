import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  configure,
  fireEvent,
  screen,
  waitFor,
} from "@testing-library/react";
import { renderWithIntl } from "@/test/render";
import { AnalyticsPage } from "@/features/analytics/analytics-page";
import {
  defaultAnalyticsRange,
  resolveAnalyticsPreset,
} from "@/features/analytics/analytics-config";
import type { Locale } from "@/i18n/routing";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import { ApiError, NetworkError } from "@/lib/api/errors";
import {
  getAdvancedLeaveAnalytics,
  getHeadcountGrowthAnalytics,
  getPayrollAnalytics,
  getPerformanceAnalytics,
  getRecruitmentAnalytics,
} from "@/lib/api/analytics";
import { getAttendanceAnalytics } from "@/lib/api/attendance";
import { PERMISSIONS } from "@/lib/auth/permissions";
import type {
  AttendanceAnalytics,
  AttendanceTotals,
  HeadcountGrowthAnalytics,
  LeaveAnalytics,
  PayrollAnalytics,
  PerformanceAnalytics,
  RecruitmentAnalytics,
  SubscriptionOverview,
} from "@/types/api";

configure({ asyncUtilTimeout: 5000 });

const authState = vi.hoisted(() => ({ permissions: [] as string[] }));
const subscriptionState = vi.hoisted(() => ({
  overview: null as SubscriptionOverview | null,
  isLoading: false,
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
      subscriptionState.overview?.features.some(
        (value) => value === feature,
      ) ?? false,
    isLoading: subscriptionState.isLoading,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock("@/lib/api/analytics", () => ({
  getHeadcountGrowthAnalytics: vi.fn(),
  getAdvancedLeaveAnalytics: vi.fn(),
  getPayrollAnalytics: vi.fn(),
  getRecruitmentAnalytics: vi.fn(),
  getPerformanceAnalytics: vi.fn(),
}));

vi.mock("@/lib/api/attendance", () => ({
  getAttendanceAnalytics: vi.fn(),
}));

const mockedHeadcount = vi.mocked(getHeadcountGrowthAnalytics);
const mockedAttendance = vi.mocked(getAttendanceAnalytics);
const mockedLeave = vi.mocked(getAdvancedLeaveAnalytics);
const mockedPayroll = vi.mocked(getPayrollAnalytics);
const mockedRecruitment = vi.mocked(getRecruitmentAnalytics);
const mockedPerformance = vi.mocked(getPerformanceAnalytics);

const ALL_FEATURES: SubscriptionOverview["features"] = [
  "advanced_analytics",
  "attendance",
  "leave",
  "payroll",
  "recruitment",
  "performance",
];

function makeOverview(
  features: SubscriptionOverview["features"],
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
      employees: { current: 10, limit: 100, remaining: 90 },
      adminSeats: { current: 2, limit: 10, remaining: 8 },
      storage: {
        usedBytes: 0,
        limitMb: 10240,
        limitBytes: 10_737_418_240,
        remainingBytes: 10_737_418_240,
      },
    },
  };
}

function makeAttendanceTotals(
  overrides: Partial<AttendanceTotals> = {},
): AttendanceTotals {
  return {
    records: 20,
    present: 15,
    absent: 1,
    late: 2,
    halfDay: 1,
    onLeave: 1,
    holiday: 0,
    workedMinutes: 9000,
    lateMinutes: 30,
    scheduledRecords: 19,
    attendanceRate: 94.74,
    absenceRate: 5.26,
    punctualityRate: 88.89,
    ...overrides,
  };
}

const headcountFixture: HeadcountGrowthAnalytics = {
  from: "2026-01-01",
  to: "2026-03-31",
  openingHeadcount: 10,
  closingHeadcount: 12,
  totalHires: 3,
  totalExits: 1,
  series: [
    {
      period: "2026-01",
      startDate: "2026-01-01",
      endDate: "2026-01-31",
      hires: 2,
      exits: 1,
      headcount: 11,
    },
    {
      period: "2026-02",
      startDate: "2026-02-01",
      endDate: "2026-02-28",
      hires: 1,
      exits: 0,
      headcount: 12,
    },
  ],
};

const attendanceFixture: AttendanceAnalytics = {
  from: "2026-01-01",
  to: "2026-01-02",
  totals: makeAttendanceTotals(),
  byDepartment: [
    {
      departmentId: "dept-1",
      departmentName: "Engineering",
      ...makeAttendanceTotals(),
    },
  ],
  byDay: [
    { date: "2026-01-01", ...makeAttendanceTotals() },
    { date: "2026-01-02", ...makeAttendanceTotals({ records: 10 }) },
  ],
};

const leaveFixture: LeaveAnalytics = {
  from: "2026-01-01",
  to: "2026-12-31",
  year: 2026,
  requests: {
    total: 4,
    pending: 1,
    approved: 2,
    rejected: 1,
    cancelled: 0,
    totalDays: 7,
  },
  utilization: [
    {
      leaveTypeId: "lt-1",
      leaveTypeName: "Annual",
      leaveTypeCode: "ANNUAL",
      allocatedDays: 20,
      usedDays: 5,
      remainingDays: 15,
      utilizationRate: 25,
      approvedDays: 5,
      requests: 2,
    },
    {
      leaveTypeId: "lt-2",
      leaveTypeName: "Sick",
      leaveTypeCode: "SICK",
      allocatedDays: 10,
      usedDays: 2,
      remainingDays: 8,
      utilizationRate: 20,
      approvedDays: 2,
      requests: 1,
    },
  ],
  byDepartment: [
    {
      departmentId: "dept-1",
      departmentName: "Engineering",
      requests: 2,
      approvedDays: 5,
    },
  ],
};

const payrollFixture: PayrollAnalytics = {
  from: "2026-01-01",
  to: "2026-02-28",
  totals: {
    grossCents: 1_000_000,
    deductionsCents: 200_000,
    netCents: 800_000,
    employeeCount: 10,
    runs: 2,
  },
  byStatus: { DRAFT: 0, PROCESSED: 1, PAID: 1, CANCELLED: 0 },
  series: [
    {
      year: 2026,
      month: 1,
      period: "2026-01",
      status: "PAID",
      currency: "USD",
      grossCents: 500_000,
      deductionsCents: 100_000,
      netCents: 400_000,
      employeeCount: 10,
    },
    {
      year: 2026,
      month: 2,
      period: "2026-02",
      status: "PROCESSED",
      currency: "USD",
      grossCents: 500_000,
      deductionsCents: 100_000,
      netCents: 400_000,
      employeeCount: 10,
    },
  ],
};

const recruitmentFixture: RecruitmentAnalytics = {
  from: "2026-01-01",
  to: "2026-03-31",
  openings: { total: 4, open: 2, closed: 1, onHold: 1 },
  applicants: {
    total: 10,
    stages: {
      APPLIED: 4,
      SCREENING: 2,
      INTERVIEW: 2,
      OFFER: 1,
      HIRED: 1,
      REJECTED: 0,
    },
  },
  hires: 1,
  hireRate: 10,
  averageTimeToHireDays: 12.5,
  byOpening: [],
};

const performanceFixture: PerformanceAnalytics = {
  from: "2026-01-01",
  to: "2026-12-31",
  reviews: {
    total: 4,
    byStatus: { DRAFT: 1, SUBMITTED: 1, COMPLETED: 2 },
    completionRate: 50,
    averageRating: 4.25,
  },
  goals: {
    total: 5,
    byStatus: { NOT_STARTED: 1, IN_PROGRESS: 2, COMPLETED: 2, CANCELLED: 0 },
    averageProgress: 60,
  },
  feedback: {
    total: 6,
    byType: { PRAISE: 3, CONSTRUCTIVE: 2, GENERAL: 1 },
  },
};

const emptyHeadcountFixture: HeadcountGrowthAnalytics = {
  from: "2026-01-01",
  to: "2026-01-31",
  openingHeadcount: 0,
  closingHeadcount: 0,
  totalHires: 0,
  totalExits: 0,
  series: [],
};

const emptyAttendanceFixture: AttendanceAnalytics = {
  from: "2026-01-01",
  to: "2026-01-31",
  totals: makeAttendanceTotals({
    records: 0,
    present: 0,
    absent: 0,
    late: 0,
    halfDay: 0,
    onLeave: 0,
    holiday: 0,
    workedMinutes: 0,
    lateMinutes: 0,
    scheduledRecords: 0,
    attendanceRate: 0,
    absenceRate: 0,
    punctualityRate: 0,
  }),
  byDepartment: [],
  byDay: [],
};

const emptyLeaveFixture: LeaveAnalytics = {
  from: "2026-01-01",
  to: "2026-01-31",
  year: 2026,
  requests: {
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    cancelled: 0,
    totalDays: 0,
  },
  utilization: [],
  byDepartment: [],
};

const emptyPayrollFixture: PayrollAnalytics = {
  from: "2026-01-01",
  to: "2026-01-31",
  totals: {
    grossCents: 0,
    deductionsCents: 0,
    netCents: 0,
    employeeCount: 0,
    runs: 0,
  },
  byStatus: { DRAFT: 0, PROCESSED: 0, PAID: 0, CANCELLED: 0 },
  series: [],
};

const emptyRecruitmentFixture: RecruitmentAnalytics = {
  from: "2026-01-01",
  to: "2026-01-31",
  openings: { total: 0, open: 0, closed: 0, onHold: 0 },
  applicants: {
    total: 0,
    stages: {
      APPLIED: 0,
      SCREENING: 0,
      INTERVIEW: 0,
      OFFER: 0,
      HIRED: 0,
      REJECTED: 0,
    },
  },
  hires: 0,
  hireRate: 0,
  averageTimeToHireDays: null,
  byOpening: [],
};

const emptyPerformanceFixture: PerformanceAnalytics = {
  from: "2026-01-01",
  to: "2026-01-31",
  reviews: {
    total: 0,
    byStatus: { DRAFT: 0, SUBMITTED: 0, COMPLETED: 0 },
    completionRate: 0,
    averageRating: null,
  },
  goals: {
    total: 0,
    byStatus: { NOT_STARTED: 0, IN_PROGRESS: 0, COMPLETED: 0, CANCELLED: 0 },
    averageProgress: null,
  },
  feedback: {
    total: 0,
    byType: { PRAISE: 0, CONSTRUCTIVE: 0, GENERAL: 0 },
  },
};

function renderWithClient(ui: ReactNode, locale: Locale = "en") {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return renderWithIntl(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
    undefined,
    locale,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mockedHeadcount.mockReset();
  mockedAttendance.mockReset();
  mockedLeave.mockReset();
  mockedPayroll.mockReset();
  mockedRecruitment.mockReset();
  mockedPerformance.mockReset();
  authState.permissions = [PERMISSIONS.ANALYTICS_ADVANCED];
  subscriptionState.overview = makeOverview(ALL_FEATURES);
  subscriptionState.isLoading = false;
  mockedHeadcount.mockResolvedValue(headcountFixture);
  mockedAttendance.mockResolvedValue(attendanceFixture);
  mockedLeave.mockResolvedValue(leaveFixture);
  mockedPayroll.mockResolvedValue(payrollFixture);
  mockedRecruitment.mockResolvedValue(recruitmentFixture);
  mockedPerformance.mockResolvedValue(performanceFixture);
});

describe("AnalyticsPage gating", () => {
  it("shows the access state without the advanced analytics permission", () => {
    authState.permissions = [];
    renderWithClient(<AnalyticsPage />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: enMessages.analytics.access.title,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(enMessages.analytics.access.description).length,
    ).toBeGreaterThan(0);
    expect(mockedHeadcount).not.toHaveBeenCalled();
    expect(mockedAttendance).not.toHaveBeenCalled();
  });

  it("shows a loading skeleton while subscription data is pending", () => {
    subscriptionState.overview = null;
    subscriptionState.isLoading = true;
    renderWithClient(<AnalyticsPage />);

    expect(screen.getByRole("status")).toHaveTextContent(
      enMessages.analytics.loading,
    );
    expect(mockedHeadcount).not.toHaveBeenCalled();
    expect(mockedAttendance).not.toHaveBeenCalled();
  });

  it("shows the feature upgrade state when advanced analytics is unavailable", () => {
    subscriptionState.overview = makeOverview(["core_hr"]);
    renderWithClient(<AnalyticsPage />);

    expect(
      screen.getByText(enMessages.analytics.access.featureTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.analytics.access.featureDescription),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: enMessages.analytics.access.featureAction,
      }),
    ).toHaveAttribute("href", "/settings/subscription");
    expect(mockedHeadcount).not.toHaveBeenCalled();
    expect(mockedAttendance).not.toHaveBeenCalled();
  });

  it("locks module sections when their plan features are unavailable", async () => {
    subscriptionState.overview = makeOverview(["advanced_analytics"]);
    const expectedRange = defaultAnalyticsRange();
    renderWithClient(<AnalyticsPage />);

    await waitFor(() => {
      expect(mockedHeadcount).toHaveBeenCalledTimes(1);
    });
    expect(mockedHeadcount).toHaveBeenCalledWith(expectedRange);
    expect(mockedAttendance).not.toHaveBeenCalled();
    expect(mockedLeave).not.toHaveBeenCalled();
    expect(mockedPayroll).not.toHaveBeenCalled();
    expect(mockedRecruitment).not.toHaveBeenCalled();
    expect(mockedPerformance).not.toHaveBeenCalled();
    expect(
      screen.getByText(enMessages.analytics.attendance.lockedDescription),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.analytics.leave.lockedDescription),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.analytics.payroll.lockedDescription),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.analytics.recruitment.lockedDescription),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.analytics.performance.lockedDescription),
    ).toBeInTheDocument();
  });
});

describe("AnalyticsPage data and range controls", () => {
  it("loads all six analytics sections with the default range", async () => {
    const expectedRange = defaultAnalyticsRange();
    renderWithClient(<AnalyticsPage />);

    await waitFor(() => {
      expect(mockedHeadcount).toHaveBeenCalledWith(expectedRange);
      expect(mockedAttendance).toHaveBeenCalledWith(expectedRange);
      expect(mockedLeave).toHaveBeenCalledWith(expectedRange);
      expect(mockedPayroll).toHaveBeenCalledWith(expectedRange);
      expect(mockedRecruitment).toHaveBeenCalledWith(expectedRange);
      expect(mockedPerformance).toHaveBeenCalledWith(expectedRange);
    });

    await waitFor(() => {
      expect(
        screen.getByText(enMessages.analytics.headcount.cards.opening),
      ).toBeInTheDocument();
      expect(
        screen.getByText(enMessages.analytics.attendance.heatmapLow),
      ).toBeInTheDocument();
      expect(
        screen.getByText(enMessages.analytics.leave.cards.totalDays),
      ).toBeInTheDocument();
      expect(
        screen.getByText(enMessages.analytics.payroll.cards.gross),
      ).toBeInTheDocument();
      expect(
        screen.getByText(enMessages.analytics.recruitment.cards.timeToHire),
      ).toBeInTheDocument();
      expect(
        screen.getByText(enMessages.analytics.performance.cards.rating),
      ).toBeInTheDocument();
    });
  });

  it("applies presets and validates custom ranges for every section", async () => {
    renderWithClient(<AnalyticsPage />);
    await waitFor(() => {
      expect(mockedHeadcount).toHaveBeenCalledTimes(1);
      expect(mockedPerformance).toHaveBeenCalledTimes(1);
    });

    const last30 = resolveAnalyticsPreset("last30");
    const presetButton = screen.getByRole("button", {
      name: enMessages.analytics.range.presets.last30,
    });
    fireEvent.click(presetButton);
    expect(presetButton).toHaveAttribute("aria-pressed", "true");

    await waitFor(() => {
      expect(mockedHeadcount).toHaveBeenLastCalledWith(last30);
      expect(mockedAttendance).toHaveBeenLastCalledWith(last30);
      expect(mockedLeave).toHaveBeenLastCalledWith(last30);
      expect(mockedPayroll).toHaveBeenLastCalledWith(last30);
      expect(mockedRecruitment).toHaveBeenLastCalledWith(last30);
      expect(mockedPerformance).toHaveBeenLastCalledWith(last30);
    });

    const fromInput = screen.getByLabelText(
      enMessages.analytics.range.fromLabel,
    );
    const toInput = screen.getByLabelText(enMessages.analytics.range.toLabel);
    const applyButton = screen.getByRole("button", {
      name: enMessages.analytics.range.apply,
    });

    fireEvent.change(fromInput, { target: { value: "2026-02-10" } });
    fireEvent.change(toInput, { target: { value: "2026-02-01" } });
    fireEvent.click(applyButton);

    expect(
      screen.getByText(enMessages.analytics.range.errors.order),
    ).toBeInTheDocument();
    expect(mockedHeadcount).toHaveBeenCalledTimes(2);
    expect(mockedPerformance).toHaveBeenCalledTimes(2);

    fireEvent.change(fromInput, { target: { value: "2026-01-01" } });
    fireEvent.change(toInput, { target: { value: "2026-01-31" } });
    fireEvent.click(applyButton);

    await waitFor(() => {
      expect(mockedHeadcount).toHaveBeenLastCalledWith({
        from: "2026-01-01",
        to: "2026-01-31",
      });
      expect(mockedPerformance).toHaveBeenLastCalledWith({
        from: "2026-01-01",
        to: "2026-01-31",
      });
    });
    expect(
      screen.queryByText(enMessages.analytics.range.errors.order),
    ).not.toBeInTheDocument();
  });

  it("renders empty states for every section when no data exists", async () => {
    mockedHeadcount.mockResolvedValue(emptyHeadcountFixture);
    mockedAttendance.mockResolvedValue(emptyAttendanceFixture);
    mockedLeave.mockResolvedValue(emptyLeaveFixture);
    mockedPayroll.mockResolvedValue(emptyPayrollFixture);
    mockedRecruitment.mockResolvedValue(emptyRecruitmentFixture);
    mockedPerformance.mockResolvedValue(emptyPerformanceFixture);

    renderWithClient(<AnalyticsPage />);

    await waitFor(() => {
      expect(
        screen.getByText(enMessages.analytics.headcount.emptyTitle),
      ).toBeInTheDocument();
      expect(
        screen.getByText(enMessages.analytics.attendance.emptyTitle),
      ).toBeInTheDocument();
      expect(
        screen.getByText(enMessages.analytics.leave.emptyTitle),
      ).toBeInTheDocument();
      expect(
        screen.getByText(enMessages.analytics.payroll.emptyTitle),
      ).toBeInTheDocument();
      expect(
        screen.getByText(enMessages.analytics.recruitment.emptyTitle),
      ).toBeInTheDocument();
      expect(
        screen.getByText(enMessages.analytics.performance.emptyTitle),
      ).toBeInTheDocument();
    });
  });
});

describe("AnalyticsPage errors and localization", () => {
  it("maps feature, forbidden and network errors and retries failed queries", async () => {
    mockedHeadcount.mockRejectedValueOnce(
      new ApiError({
        status: 403,
        code: "FEATURE_NOT_AVAILABLE",
        message: "Feature unavailable",
      }),
    );
    mockedAttendance.mockRejectedValueOnce(
      new ApiError({
        status: 403,
        code: "FORBIDDEN",
        message: "Forbidden",
      }),
    );
    mockedPayroll
      .mockRejectedValueOnce(new NetworkError())
      .mockResolvedValueOnce(payrollFixture);

    renderWithClient(<AnalyticsPage />);

    await waitFor(() => {
      expect(
        screen.getByText(enMessages.analytics.headcount.lockedDescription),
      ).toBeInTheDocument();
      expect(
        screen.getByText(enMessages.analytics.access.forbiddenDescription),
      ).toBeInTheDocument();
      expect(
        screen.getByText(enMessages.analytics.errors.network),
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("button", { name: enMessages.common.retry }),
    );

    await waitFor(() => {
      expect(mockedPayroll).toHaveBeenCalledTimes(2);
      expect(
        screen.getByText(enMessages.analytics.payroll.cards.gross),
      ).toBeInTheDocument();
    });
    expect(
      screen.queryByText(enMessages.analytics.errors.network),
    ).not.toBeInTheDocument();
  });

  it("renders localized analytics content in Bengali", async () => {
    renderWithClient(<AnalyticsPage />, "bn");

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: bnMessages.analytics.header.title,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: bnMessages.analytics.range.presets.last30,
      }),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(
        screen.getByText(bnMessages.analytics.headcount.cards.opening),
      ).toBeInTheDocument();
    });
    expect(
      screen.queryByText(enMessages.analytics.header.title),
    ).not.toBeInTheDocument();
  });
});
