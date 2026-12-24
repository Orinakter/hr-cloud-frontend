import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  configure,
  fireEvent,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render";
import { ReportsPage } from "@/features/reports/reports-page";
import {
  defaultAsOfDate,
  validateReportRange,
} from "@/features/reports/reports-config";
import { downloadCsv } from "@/features/reports/reports-csv";
import type { Locale } from "@/i18n/routing";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import { ApiError, NetworkError } from "@/lib/api/errors";
import {
  getAttendanceReport,
  getHeadcountReport,
  getLeaveReport,
} from "@/lib/api/analytics";
import { getDepartments, getDesignations } from "@/lib/api/departments";
import { PERMISSIONS } from "@/lib/auth/permissions";
import type {
  AttendanceAnalytics,
  AttendanceTotals,
  HeadcountReport,
  LeaveAnalytics,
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
  getHeadcountReport: vi.fn(),
  getAttendanceReport: vi.fn(),
  getLeaveReport: vi.fn(),
}));

vi.mock("@/lib/api/departments", () => ({
  getDepartments: vi.fn(),
  getDesignations: vi.fn(),
}));

vi.mock("@/features/reports/reports-csv", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/features/reports/reports-csv")>();
  return {
    ...actual,
    downloadCsv: vi.fn(),
  };
});

const mockedHeadcountReport = vi.mocked(getHeadcountReport);
const mockedAttendanceReport = vi.mocked(getAttendanceReport);
const mockedLeaveReport = vi.mocked(getLeaveReport);
const mockedDepartments = vi.mocked(getDepartments);
const mockedDesignations = vi.mocked(getDesignations);
const mockedDownloadCsv = vi.mocked(downloadCsv);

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

const ALL_FEATURES: SubscriptionOverview["features"] = [
  "basic_reports",
  "attendance",
  "leave",
];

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

const headcountFixture: HeadcountReport = {
  asOf: "2026-12-20",
  totalEmployees: 12,
  byStatus: { ACTIVE: 9, INACTIVE: 1, TERMINATED: 1, ON_LEAVE: 1 },
  byEmploymentType: { FULL_TIME: 8, PART_TIME: 1, CONTRACT: 2, INTERN: 1 },
  byDepartment: [
    { departmentId: "dept-1", departmentName: "Engineering", count: 7 },
    { departmentId: null, departmentName: "Unassigned", count: 5 },
  ],
  byDesignation: [
    { designationId: "des-1", designationTitle: "Engineer", count: 6 },
    { designationId: null, designationTitle: "Unassigned", count: 6 },
  ],
};

const attendanceFixture: AttendanceAnalytics = {
  from: "2026-12-01",
  to: "2026-12-02",
  totals: makeAttendanceTotals(),
  byDepartment: [
    {
      departmentId: "dept-1",
      departmentName: "Engineering",
      ...makeAttendanceTotals(),
    },
  ],
  byDay: [
    { date: "2026-12-01", ...makeAttendanceTotals() },
    { date: "2026-12-02", ...makeAttendanceTotals({ records: 10 }) },
  ],
};

const leaveFixture: LeaveAnalytics = {
  from: "2026-12-01",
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

const emptyHeadcountFixture: HeadcountReport = {
  asOf: "2026-12-20",
  totalEmployees: 0,
  byStatus: { ACTIVE: 0, INACTIVE: 0, TERMINATED: 0, ON_LEAVE: 0 },
  byEmploymentType: { FULL_TIME: 0, PART_TIME: 0, CONTRACT: 0, INTERN: 0 },
  byDepartment: [],
  byDesignation: [],
};

const departmentsFixture = [
  {
    id: "dept-1",
    name: "Engineering",
    description: null,
    managerId: null,
    manager: null,
    employeeCount: 7,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
];

const designationsFixture = [
  {
    id: "des-1",
    title: "Engineer",
    description: null,
    level: null,
    employeeCount: 6,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
];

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
  mockedHeadcountReport.mockReset();
  mockedAttendanceReport.mockReset();
  mockedLeaveReport.mockReset();
  mockedDepartments.mockReset();
  mockedDesignations.mockReset();
  mockedDownloadCsv.mockReset();

  authState.permissions = [
    PERMISSIONS.REPORTS_VIEW,
    PERMISSIONS.DEPARTMENT_READ,
    PERMISSIONS.DESIGNATION_READ,
  ];
  subscriptionState.overview = makeOverview(ALL_FEATURES);
  subscriptionState.isLoading = false;

  mockedHeadcountReport.mockResolvedValue(headcountFixture);
  mockedAttendanceReport.mockResolvedValue(attendanceFixture);
  mockedLeaveReport.mockResolvedValue(leaveFixture);
  mockedDepartments.mockResolvedValue({
    data: departmentsFixture,
    meta: {
      page: 1,
      limit: 100,
      total: 1,
      totalPages: 1,
    },
  });
  mockedDesignations.mockResolvedValue({
    data: designationsFixture,
    meta: {
      page: 1,
      limit: 100,
      total: 1,
      totalPages: 1,
    },
  });
});

describe("ReportsPage gating", () => {
  it("shows the access state without reports permission", () => {
    authState.permissions = [];
    renderWithClient(<ReportsPage />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: enMessages.reports.access.title,
      }),
    ).toBeInTheDocument();
    expect(mockedHeadcountReport).not.toHaveBeenCalled();
  });

  it("shows a loading skeleton while subscription state loads", () => {
    subscriptionState.overview = null;
    subscriptionState.isLoading = true;
    renderWithClient(<ReportsPage />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: enMessages.reports.header.title,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.reports.loading)).toBeInTheDocument();
    expect(mockedHeadcountReport).not.toHaveBeenCalled();
  });

  it("shows the feature locked state without basic_reports", () => {
    subscriptionState.overview = makeOverview([]);
    renderWithClient(<ReportsPage />);

    expect(
      screen.getByText(enMessages.reports.access.featureDescription),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: enMessages.reports.access.featureAction,
      }),
    ).toHaveAttribute("href", "/settings/subscription");
    expect(mockedHeadcountReport).not.toHaveBeenCalled();
  });
});

describe("ReportsPage headcount", () => {
  it("renders headcount cards, charts and tables and exports loaded data", async () => {
    const user = userEvent.setup();
    renderWithClient(<ReportsPage />);

    expect(
      await screen.findByText(enMessages.reports.headcount.cards.total),
    ).toBeInTheDocument();
    expect(mockedHeadcountReport).toHaveBeenCalledWith({
      asOf: expect.any(String),
    });
    expect(
      screen.getAllByText(enMessages.reports.headcount.cards.active).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(enMessages.reports.headcount.statusTitle).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(enMessages.reports.headcount.departmentTableTitle)
        .length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText("Engineering").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Engineer").length).toBeGreaterThan(0);

    const exportButton = screen.getByRole("button", {
      name: enMessages.reports.export.button,
    });
    expect(exportButton).toBeEnabled();
    await user.click(exportButton);

    expect(mockedDownloadCsv).toHaveBeenCalledTimes(1);
    const [filename, rows] = mockedDownloadCsv.mock.calls[0] ?? [];
    expect(filename).toBe("headcount-report-2026-12-20.csv");
    expect(rows).toContainEqual([
      enMessages.reports.headcount.export.byDepartment,
      "Engineering",
      7,
    ]);
    expect(rows).toContainEqual([
      enMessages.reports.headcount.export.byStatus,
      enMessages.employees.statuses.active,
      9,
    ]);
  });

  it("applies headcount filters and validates the as-of date", async () => {
    const user = userEvent.setup();
    renderWithClient(<ReportsPage />);

    await screen.findByText(enMessages.reports.headcount.cards.total);
    const asOfInput = screen.getByLabelText(
      enMessages.reports.filters.asOfLabel,
    );
    fireEvent.change(asOfInput, { target: { value: "" } });
    await user.click(
      screen.getByRole("button", { name: enMessages.reports.filters.apply }),
    );
    expect(
      screen.getByText(enMessages.reports.filters.errors.invalidDate),
    ).toBeInTheDocument();
    expect(mockedHeadcountReport).toHaveBeenCalledTimes(1);

    fireEvent.change(asOfInput, { target: { value: "2026-11-30" } });
    await user.click(
      screen.getByRole("combobox", {
        name: enMessages.reports.filters.employmentStatusLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.employees.statuses.onLeave,
      }),
    );
    await user.click(
      screen.getByRole("combobox", {
        name: enMessages.reports.filters.departmentLabel,
      }),
    );
    await user.click(await screen.findByRole("option", { name: "Engineering" }));

    await user.click(
      screen.getByRole("button", { name: enMessages.reports.filters.apply }),
    );

    await waitFor(() => {
      expect(mockedHeadcountReport).toHaveBeenLastCalledWith({
        asOf: "2026-11-30",
        departmentId: "dept-1",
        employmentStatus: "ON_LEAVE",
      });
    });

    await user.click(
      screen.getByRole("button", { name: enMessages.reports.filters.reset }),
    );
    expect(asOfInput).toHaveValue(defaultAsOfDate());
    expect(
      screen.getByRole("combobox", {
        name: enMessages.reports.filters.employmentStatusLabel,
      }),
    ).toHaveTextContent(enMessages.reports.filters.allStatuses);
    expect(
      screen.getByRole("combobox", {
        name: enMessages.reports.filters.departmentLabel,
      }),
    ).toHaveTextContent(enMessages.reports.filters.allDepartments);
  });

  it("shows empty, network error and forbidden states", async () => {
    mockedHeadcountReport.mockResolvedValueOnce(emptyHeadcountFixture);
    const { unmount } = renderWithClient(<ReportsPage />);
    expect(
      await screen.findByText(enMessages.reports.headcount.emptyTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: enMessages.reports.export.button }),
    ).toBeDisabled();
    unmount();

    mockedHeadcountReport.mockRejectedValueOnce(new NetworkError());
    const errorView = renderWithClient(<ReportsPage />);
    expect(
      await screen.findByText(enMessages.reports.errors.network),
    ).toBeInTheDocument();
    errorView.unmount();

    mockedHeadcountReport.mockRejectedValueOnce(
      new ApiError({
        status: 403,
        code: "FORBIDDEN",
        message: "Forbidden",
      }),
    );
    renderWithClient(<ReportsPage />);
    expect(
      await screen.findByText(enMessages.reports.access.forbiddenDescription),
    ).toBeInTheDocument();
  });
});

describe("ReportsPage attendance", () => {
  it("renders attendance report metrics, charts and tables and exports CSV", async () => {
    const user = userEvent.setup();
    renderWithClient(<ReportsPage />);

    await screen.findByText(enMessages.reports.headcount.cards.total);
    await user.click(
      screen.getByRole("tab", { name: enMessages.reports.tabs.attendance }),
    );

    expect(
      (await screen.findAllByText(enMessages.reports.attendance.cards.rate))
        .length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(enMessages.reports.attendance.lineTitle).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(enMessages.reports.attendance.departmentTableTitle)
        .length,
    ).toBeGreaterThan(0);
    expect(mockedAttendanceReport).toHaveBeenCalledWith({
      from: expect.any(String),
      to: expect.any(String),
    });

    const exportButton = screen.getByRole("button", {
      name: enMessages.reports.export.button,
    });
    expect(exportButton).toBeEnabled();
    await user.click(exportButton);
    expect(mockedDownloadCsv).toHaveBeenCalledTimes(1);
    const [filename, rows] = mockedDownloadCsv.mock.calls[0] ?? [];
    expect(String(filename)).toMatch(/^attendance-report-/);
    expect(rows).toContainEqual([
      enMessages.reports.attendance.export.summary,
      enMessages.reports.attendance.export.total,
      "94.7%",
      "88.9%",
      15,
      2,
      1,
      1,
      1,
      0,
      20,
    ]);
  });

  it("validates attendance range filters", async () => {
    const user = userEvent.setup();
    renderWithClient(<ReportsPage />);

    await screen.findByText(enMessages.reports.headcount.cards.total);
    await user.click(
      screen.getByRole("tab", { name: enMessages.reports.tabs.attendance }),
    );
    await screen.findAllByText(enMessages.reports.attendance.cards.rate);

    fireEvent.change(
      screen.getByLabelText(enMessages.reports.filters.fromLabel),
      { target: { value: "2026-12-31" } },
    );
    fireEvent.change(
      screen.getByLabelText(enMessages.reports.filters.toLabel),
      { target: { value: "2026-12-01" } },
    );
    await user.click(
      screen.getByRole("button", { name: enMessages.reports.filters.apply }),
    );
    expect(
      screen.getByText(
        enMessages.reports.filters.errors.order,
      ),
    ).toBeInTheDocument();
    expect(validateReportRange("2026-12-31", "2026-12-01")).toBe("order");
    expect(mockedAttendanceReport).toHaveBeenCalledTimes(1);
  });

  it("locks the attendance tab when the attendance module is unavailable", async () => {
    const user = userEvent.setup();
    subscriptionState.overview = makeOverview(["basic_reports"]);
    renderWithClient(<ReportsPage />);

    await screen.findByText(enMessages.reports.headcount.cards.total);
    await user.click(
      screen.getByRole("tab", { name: enMessages.reports.tabs.attendance }),
    );

    expect(
      await screen.findByText(enMessages.reports.attendance.lockedDescription),
    ).toBeInTheDocument();
    expect(mockedAttendanceReport).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: enMessages.reports.export.button }),
    ).toBeDisabled();
  });
});

describe("ReportsPage leave", () => {
  it("renders leave report cards, charts, tables and exports CSV", async () => {
    const user = userEvent.setup();
    renderWithClient(<ReportsPage />);

    await screen.findByText(enMessages.reports.headcount.cards.total);
    await user.click(
      screen.getByRole("tab", { name: enMessages.reports.tabs.leave }),
    );

    expect(
      (await screen.findAllByText(enMessages.reports.leave.cards.total))
        .length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(enMessages.reports.leave.statusTitle).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(enMessages.reports.leave.utilizationTableTitle)
        .length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText("Annual").length).toBeGreaterThan(0);
    expect(mockedLeaveReport).toHaveBeenCalledWith({
      from: expect.any(String),
      to: expect.any(String),
      year: new Date().getFullYear(),
    });

    const exportButton = screen.getByRole("button", {
      name: enMessages.reports.export.button,
    });
    expect(exportButton).toBeEnabled();
    await user.click(exportButton);
    expect(mockedDownloadCsv).toHaveBeenCalledTimes(1);
    const [filename, rows] = mockedDownloadCsv.mock.calls[0] ?? [];
    expect(String(filename)).toMatch(/^leave-report-/);
    expect(rows).toContainEqual([
      enMessages.reports.leave.export.utilization,
      "Annual",
      2,
      5,
      20,
      5,
      15,
      "25%",
    ]);
  });

  it("locks the leave tab when the leave module is unavailable", async () => {
    const user = userEvent.setup();
    subscriptionState.overview = makeOverview(["basic_reports"]);
    renderWithClient(<ReportsPage />);

    await screen.findByText(enMessages.reports.headcount.cards.total);
    await user.click(
      screen.getByRole("tab", { name: enMessages.reports.tabs.leave }),
    );

    expect(
      await screen.findByText(enMessages.reports.leave.lockedDescription),
    ).toBeInTheDocument();
    expect(mockedLeaveReport).not.toHaveBeenCalled();
  });
});

describe("ReportsPage localization", () => {
  it("renders Bengali labels", async () => {
    renderWithClient(<ReportsPage />, "bn");

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: bnMessages.reports.header.title,
      }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(bnMessages.reports.headcount.cards.total),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("tab", { name: bnMessages.reports.tabs.attendance }),
    ).toBeInTheDocument();
  });
});
