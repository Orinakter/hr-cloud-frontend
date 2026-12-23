import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { configure, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render";
import { PayrollRunsDirectory } from "@/features/payroll/runs/payroll-runs-directory";
import { PayrollRunDetail as PayrollRunDetailView } from "@/features/payroll/runs/payroll-run-detail";
import { PayrollAnalyticsSection } from "@/features/payroll/runs/payroll-analytics-section";
import type { Locale } from "@/i18n/routing";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import { ApiError, NetworkError } from "@/lib/api/errors";
import { getPayrollAnalytics } from "@/lib/api/analytics";
import {
  cancelPayrollRun,
  createPayrollRun,
  getPayrollRun,
  getPayrollRuns,
  getPayslip,
  payPayrollRun,
  processPayrollRun,
} from "@/lib/api/payroll";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import {
  formatCents,
  formatDate,
  formatMonthShort,
  formatMonthYear,
  formatNumber,
} from "@/lib/utils/format";
import type {
  PayrollAnalytics,
  PayrollRun,
  PayrollRunDetail,
  Payslip,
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

vi.mock("@/lib/api/payroll", () => ({
  getPayrollRuns: vi.fn(),
  createPayrollRun: vi.fn(),
  getPayrollRun: vi.fn(),
  processPayrollRun: vi.fn(),
  payPayrollRun: vi.fn(),
  cancelPayrollRun: vi.fn(),
  getPayslip: vi.fn(),
}));

vi.mock("@/lib/api/analytics", () => ({
  getPayrollAnalytics: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

const mockedGetPayrollRuns = vi.mocked(getPayrollRuns);
const mockedCreatePayrollRun = vi.mocked(createPayrollRun);
const mockedGetPayrollRun = vi.mocked(getPayrollRun);
const mockedProcessPayrollRun = vi.mocked(processPayrollRun);
const mockedPayPayrollRun = vi.mocked(payPayrollRun);
const mockedCancelPayrollRun = vi.mocked(cancelPayrollRun);
const mockedGetPayslip = vi.mocked(getPayslip);
const mockedGetPayrollAnalytics = vi.mocked(getPayrollAnalytics);

const ALL_PERMISSIONS = [
  PERMISSIONS.PAYROLL_READ,
  PERMISSIONS.PAYROLL_MANAGE,
  PERMISSIONS.PAYROLL_SELF,
  PERMISSIONS.ANALYTICS_ADVANCED,
];

const currentYear = new Date().getFullYear();
const currentMonth = new Date().getMonth() + 1;
const currentDateValue = (() => {
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${mm}-${dd}`;
})();

const runsFixture: PayrollRun[] = [
  {
    id: "run-1",
    month: 1,
    year: currentYear,
    status: "DRAFT",
    currency: "USD",
    totalGrossCents: 550000,
    totalDeductionsCents: 50000,
    totalNetCents: 500000,
    employeeCount: 2,
    payslipCount: 2,
    processedByUserId: null,
    processedBy: null,
    processedAt: null,
    paidAt: null,
    createdAt: "2026-01-31T10:00:00.000Z",
    updatedAt: "2026-01-31T10:00:00.000Z",
  },
  {
    id: "run-2",
    month: 2,
    year: currentYear,
    status: "PROCESSED",
    currency: "USD",
    totalGrossCents: 620000,
    totalDeductionsCents: 70000,
    totalNetCents: 550000,
    employeeCount: 3,
    payslipCount: 3,
    processedByUserId: "user-1",
    processedBy: { id: "user-1", name: "Sara Admin", email: "sara@example.com" },
    processedAt: "2026-02-28T12:00:00.000Z",
    paidAt: null,
    createdAt: "2026-02-27T10:00:00.000Z",
    updatedAt: "2026-02-28T12:00:00.000Z",
  },
  {
    id: "run-3",
    month: 3,
    year: currentYear,
    status: "PAID",
    currency: "USD",
    totalGrossCents: 700000,
    totalDeductionsCents: 80000,
    totalNetCents: 620000,
    employeeCount: 3,
    payslipCount: 3,
    processedByUserId: "user-1",
    processedBy: { id: "user-1", name: "Sara Admin", email: "sara@example.com" },
    processedAt: "2026-03-28T12:00:00.000Z",
    paidAt: "2026-03-30T12:00:00.000Z",
    createdAt: "2026-03-27T10:00:00.000Z",
    updatedAt: "2026-03-30T12:00:00.000Z",
  },
];

const payslipFixture: Payslip = {
  id: "pay-1",
  payrollRunId: "run-1",
  payrollRun: { id: "run-1", year: currentYear, month: 1, status: "DRAFT" },
  employeeId: "emp-1",
  employee: {
    id: "emp-1",
    employeeCode: "EMP-001",
    firstName: "Ayesha",
    lastName: "Rahman",
    fullName: "Ayesha Rahman",
    departmentId: "dep-1",
    department: { id: "dep-1", name: "Engineering" },
  },
  basicSalaryCents: 400000,
  grossSalaryCents: 500000,
  deductionsCents: 50000,
  netSalaryCents: 450000,
  currency: "USD",
  breakdown: {
    basicSalaryCents: 400000,
    earnings: [
      { componentId: "comp-1", name: "Basic", calculationType: "FIXED", amountCents: 400000 },
      {
        componentId: "comp-2",
        name: "House Rent",
        calculationType: "PERCENTAGE",
        amountCents: 100000,
      },
    ],
    deductions: [
      { componentId: "comp-3", name: "Tax", calculationType: "PERCENTAGE", amountCents: 20000 },
      { componentId: "comp-4", name: "Insurance", calculationType: "FIXED", amountCents: 30000 },
    ],
  },
  status: "ISSUED",
  issuedAt: "2026-01-31T00:00:00.000Z",
  paidAt: null,
  createdAt: "2026-01-31T00:00:00.000Z",
  updatedAt: "2026-01-31T00:00:00.000Z",
};

const runDetailFixture: PayrollRunDetail = {
  ...runsFixture[0]!,
  payslips: [payslipFixture],
};

const analyticsFixture: PayrollAnalytics = {
  from: `${currentYear}-01-01`,
  to: currentDateValue,
  totals: {
    grossCents: 11000000,
    deductionsCents: 1000000,
    netCents: 10000000,
    employeeCount: 20,
    runs: 2,
  },
  byStatus: { DRAFT: 0, PROCESSED: 0, PAID: 2, CANCELLED: 0 },
  series: [
    {
      year: currentYear,
      month: 1,
      period: `${currentYear}-01`,
      status: "PAID",
      currency: "USD",
      grossCents: 5500000,
      deductionsCents: 500000,
      netCents: 5000000,
      employeeCount: 10,
    },
    {
      year: currentYear,
      month: 2,
      period: `${currentYear}-02`,
      status: null,
      currency: null,
      grossCents: 0,
      deductionsCents: 0,
      netCents: 0,
      employeeCount: 0,
    },
  ],
};

const emptyAnalyticsFixture: PayrollAnalytics = {
  from: `${currentYear}-01-01`,
  to: currentDateValue,
  totals: {
    grossCents: 0,
    deductionsCents: 0,
    netCents: 0,
    employeeCount: 0,
    runs: 0,
  },
  byStatus: { DRAFT: 0, PROCESSED: 0, PAID: 0, CANCELLED: 0 },
  series: [
    {
      year: currentYear,
      month: 1,
      period: `${currentYear}-01`,
      status: null,
      currency: null,
      grossCents: 0,
      deductionsCents: 0,
      netCents: 0,
      employeeCount: 0,
    },
  ],
};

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

function getTableRow(caption: string, text: string): HTMLElement {
  const table = screen.getByRole("table", { name: caption });
  const cell = within(table).getByText(text);
  const row = cell.closest("tr");
  if (!row) {
    throw new Error(`No row found for ${text}`);
  }
  return row;
}

beforeEach(() => {
  vi.clearAllMocks();
  authState.permissions = [...ALL_PERMISSIONS];
  subscriptionState.overview = makeOverview(["payroll", "advanced_analytics"]);
  subscriptionState.isLoading = false;
  toastSuccess.mockReset();
  toastError.mockReset();

  mockedGetPayrollRuns.mockReset();
  mockedCreatePayrollRun.mockReset();
  mockedGetPayrollRun.mockReset();
  mockedProcessPayrollRun.mockReset();
  mockedPayPayrollRun.mockReset();
  mockedCancelPayrollRun.mockReset();
  mockedGetPayslip.mockReset();
  mockedGetPayrollAnalytics.mockReset();

  mockedGetPayrollRuns.mockResolvedValue({
    data: runsFixture,
    meta: { page: 1, limit: 10, total: runsFixture.length, totalPages: 1 },
  });
  mockedCreatePayrollRun.mockResolvedValue(runDetailFixture);
  mockedGetPayrollRun.mockResolvedValue(runDetailFixture);
  mockedProcessPayrollRun.mockResolvedValue({
    ...runDetailFixture,
    status: "PROCESSED",
    processedByUserId: "user-1",
    processedBy: { id: "user-1", name: "Sara Admin", email: "sara@example.com" },
    processedAt: "2026-01-31T12:00:00.000Z",
  });
  mockedPayPayrollRun.mockResolvedValue({
    ...runDetailFixture,
    status: "PAID",
    paidAt: "2026-02-01T12:00:00.000Z",
  });
  mockedCancelPayrollRun.mockResolvedValue({
    ...runDetailFixture,
    status: "CANCELLED",
    payslips: [{ ...payslipFixture, status: "DRAFT", issuedAt: null }],
  });
  mockedGetPayslip.mockResolvedValue(payslipFixture);
  mockedGetPayrollAnalytics.mockResolvedValue(analyticsFixture);
});

describe("PayrollRunsDirectory", () => {
  it("blocks access, shows a loading skeleton and locks the feature when unavailable", () => {
    authState.permissions = [];
    const first = renderWithClient(<PayrollRunsDirectory />);
    expect(
      screen.getByRole("heading", { level: 1, name: enMessages.payroll.access.title }),
    ).toBeInTheDocument();
    expect(mockedGetPayrollRuns).not.toHaveBeenCalled();
    first.unmount();

    authState.permissions = [...ALL_PERMISSIONS];
    subscriptionState.overview = null;
    subscriptionState.isLoading = true;
    const second = renderWithClient(<PayrollRunsDirectory />);
    expect(screen.getByText(enMessages.payroll.runs.loading)).toBeInTheDocument();
    expect(mockedGetPayrollRuns).not.toHaveBeenCalled();
    second.unmount();

    subscriptionState.overview = makeOverview([]);
    subscriptionState.isLoading = false;
    renderWithClient(<PayrollRunsDirectory />);
    expect(
      screen.getByRole("heading", {
        name: enMessages.payroll.access.featureTitle,
      }),
    ).toBeInTheDocument();
    expect(mockedGetPayrollRuns).not.toHaveBeenCalled();
  });

  it("lists runs with localized totals, links, filters, sorting and pagination", async () => {
    const user = userEvent.setup();
    mockedGetPayrollRuns.mockResolvedValue({
      data: runsFixture,
      meta: { page: 1, limit: 10, total: 25, totalPages: 3 },
    });
    renderWithClient(<PayrollRunsDirectory />);

    expect(
      await screen.findByRole("heading", { level: 1, name: enMessages.payroll.runs.title }),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(mockedGetPayrollRuns).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    const januaryPeriod = formatMonthYear(currentYear, 1, "en");
    await screen.findByRole("table", { name: enMessages.payroll.runs.caption });
    const row = getTableRow(enMessages.payroll.runs.caption, januaryPeriod);
    expect(within(row).getByText(enMessages.payroll.overview.byStatus.DRAFT)).toBeInTheDocument();
    expect(within(row).getAllByText(formatNumber(2, "en")).length).toBeGreaterThanOrEqual(2);
    expect(within(row).getByText(formatCents(550000, "USD", "en"))).toBeInTheDocument();
    expect(
      within(row).getByText(formatCents(50000, "USD", "en")),
    ).toBeInTheDocument();
    expect(
      within(row).getByText(formatCents(500000, "USD", "en")),
    ).toBeInTheDocument();
    expect(
      within(row).getByText(formatDate("2026-01-31T10:00:00.000Z", "en")),
    ).toBeInTheDocument();
    const viewLink = within(row).getByRole("link", {
      name: enMessages.payroll.runs.rowActions.view.replace("{period}", januaryPeriod),
    });
    expect(viewLink).toHaveAttribute("href", "/payroll/runs/run-1");

    await user.click(
      screen.getByRole("combobox", { name: enMessages.payroll.runs.yearLabel }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: formatNumber(currentYear, "en", { useGrouping: false }),
      }),
    );
    await waitFor(() => {
      expect(mockedGetPayrollRuns).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        year: currentYear,
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getByRole("combobox", { name: enMessages.payroll.runs.monthLabel }),
    );
    await user.click(
      await screen.findByRole("option", { name: formatMonthShort(2, "en") }),
    );
    await waitFor(() => {
      expect(mockedGetPayrollRuns).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        year: currentYear,
        month: 2,
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getByRole("combobox", { name: enMessages.payroll.runs.statusLabel }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.payroll.overview.byStatus.PROCESSED,
      }),
    );
    await waitFor(() => {
      expect(mockedGetPayrollRuns).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        year: currentYear,
        month: 2,
        status: "PROCESSED",
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getByRole("combobox", { name: enMessages.payroll.runs.sortByLabel }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.payroll.runs.sort.totalNetCents,
      }),
    );
    await waitFor(() => {
      expect(mockedGetPayrollRuns).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        year: currentYear,
        month: 2,
        status: "PROCESSED",
        sortBy: "totalNetCents",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getByRole("combobox", { name: enMessages.payroll.runs.sortOrderLabel }),
    );
    await user.click(
      await screen.findByRole("option", { name: enMessages.payroll.runs.order.ascending }),
    );
    await waitFor(() => {
      expect(mockedGetPayrollRuns).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        year: currentYear,
        month: 2,
        status: "PROCESSED",
        sortBy: "totalNetCents",
        sortOrder: "asc",
      });
    });

    await user.click(
      screen.getByRole("button", {
        name: enMessages.common.pagination.goToPage.replace("{page}", "2"),
      }),
    );
    await waitFor(() => {
      expect(mockedGetPayrollRuns).toHaveBeenLastCalledWith({
        page: 2,
        limit: 10,
        year: currentYear,
        month: 2,
        status: "PROCESSED",
        sortBy: "totalNetCents",
        sortOrder: "asc",
      });
    });

    await user.click(
      screen.getByRole("button", { name: enMessages.payroll.runs.clearFilters }),
    );
    await waitFor(() => {
      expect(mockedGetPayrollRuns).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        sortBy: "totalNetCents",
        sortOrder: "asc",
      });
    });
  });

  it("shows empty and no-match states and hides creation without payroll:manage", async () => {
    const user = userEvent.setup();
    mockedGetPayrollRuns.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });
    authState.permissions = [PERMISSIONS.PAYROLL_READ, PERMISSIONS.PAYROLL_SELF];
    const first = renderWithClient(<PayrollRunsDirectory />);
    expect(await screen.findByText(enMessages.payroll.runs.emptyTitle)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: enMessages.payroll.runs.create }),
    ).not.toBeInTheDocument();
    first.unmount();

    authState.permissions = [...ALL_PERMISSIONS];
    renderWithClient(<PayrollRunsDirectory />);
    expect(await screen.findByText(enMessages.payroll.runs.emptyTitle)).toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: enMessages.payroll.runs.create }).length,
    ).toBeGreaterThan(0);

    await user.click(
      screen.getByRole("combobox", { name: enMessages.payroll.runs.yearLabel }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: formatNumber(currentYear, "en", { useGrouping: false }),
      }),
    );
    expect(await screen.findByText(enMessages.payroll.runs.noMatchesTitle)).toBeInTheDocument();
    await user.click(
      screen.getAllByRole("button", { name: enMessages.payroll.runs.clearFilters })[0]!,
    );
    expect(await screen.findByText(enMessages.payroll.runs.emptyTitle)).toBeInTheDocument();
  });

  it("creates a payroll run, invalidates related queries and closes the sheet", async () => {
    const user = userEvent.setup();
    const { invalidateSpy } = renderWithClient(<PayrollRunsDirectory />);
    await screen.findByText(formatMonthYear(currentYear, 1, "en"));

    await user.click(screen.getByRole("button", { name: enMessages.payroll.runs.create }));
    const sheet = await screen.findByRole("dialog");
    expect(
      within(sheet).getByRole("heading", { name: enMessages.payroll.runForm.title }),
    ).toBeInTheDocument();

    await user.click(
      within(sheet).getByRole("combobox", { name: enMessages.payroll.runForm.monthLabel }),
    );
    await user.click(
      await screen.findByRole("option", { name: formatMonthShort(3, "en") }),
    );
    await user.click(
      within(sheet).getByRole("button", { name: enMessages.payroll.runForm.submit }),
    );

    await waitFor(() => {
      expect(mockedCreatePayrollRun).toHaveBeenCalledWith({
        month: 3,
        year: currentYear,
      });
    });
    expect(mockedCreatePayrollRun).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.payroll.runsAll });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.payroll.summaryAll });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.payroll.payslipsAll });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.analytics.payrollAll,
      });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.analytics.dashboard });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.payroll.runForm.created);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(currentMonth).toBeGreaterThanOrEqual(1);
  });

  it("surfaces run creation errors inline and keeps the sheet open", async () => {
    const user = userEvent.setup();
    mockedCreatePayrollRun.mockRejectedValueOnce(
      new ApiError({
        status: 409,
        code: "PAYROLL_PERIOD_EXISTS",
        message: "Payroll period exists",
      }),
    );
    renderWithClient(<PayrollRunsDirectory />);
    await screen.findByText(formatMonthYear(currentYear, 1, "en"));

    await user.click(screen.getByRole("button", { name: enMessages.payroll.runs.create }));
    const sheet = await screen.findByRole("dialog");
    await user.click(
      within(sheet).getByRole("button", { name: enMessages.payroll.runForm.submit }),
    );
    expect(await within(sheet).findByText(enMessages.payroll.runForm.errorTitle)).toBeInTheDocument();
    expect(
      within(sheet).getByText(enMessages.payroll.errors.codes.PAYROLL_PERIOD_EXISTS),
    ).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("maps list failures to localized errors with retry and access/feature states", async () => {
    const user = userEvent.setup();
    mockedGetPayrollRuns.mockRejectedValueOnce(new NetworkError());
    const first = renderWithClient(<PayrollRunsDirectory />);
    expect(await screen.findByText(enMessages.payroll.runs.errorTitle)).toBeInTheDocument();
    expect(screen.getByText(enMessages.payroll.errors.network)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: enMessages.common.retry }));
    const retriedTable = await screen.findByRole("table", {
      name: enMessages.payroll.runs.caption,
    });
    expect(
      within(retriedTable).getByText(formatMonthYear(currentYear, 1, "en")),
    ).toBeInTheDocument();
    first.unmount();

    mockedGetPayrollRuns.mockRejectedValueOnce(
      new ApiError({ status: 403, code: "FORBIDDEN", message: "Forbidden" }),
    );
    const second = renderWithClient(<PayrollRunsDirectory />);
    expect(
      await screen.findByRole("heading", { level: 1, name: enMessages.payroll.access.title }),
    ).toBeInTheDocument();
    second.unmount();

    mockedGetPayrollRuns.mockRejectedValueOnce(
      new ApiError({
        status: 403,
        code: "FEATURE_NOT_AVAILABLE",
        message: "Feature unavailable",
      }),
    );
    renderWithClient(<PayrollRunsDirectory />);
    expect(
      await screen.findByRole("heading", {
        name: enMessages.payroll.access.featureTitle,
      }),
    ).toBeInTheDocument();
  });

  it.each([
    ["bn", bnMessages],
    ["hi", hiMessages],
  ] as const)("localizes the runs directory in %s", async (locale, messages) => {
    renderWithClient(<PayrollRunsDirectory />, locale);
    expect(
      await screen.findByRole("heading", { level: 1, name: messages.payroll.runs.title }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(messages.payroll.overview.byStatus.DRAFT),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: messages.payroll.runs.create }),
    ).toBeInTheDocument();
  });
});

describe("PayrollRunDetail", () => {
  it("gates access, shows loading, handles missing feature and missing runs", async () => {
    authState.permissions = [];
    const first = renderWithClient(<PayrollRunDetailView runId="run-1" />);
    expect(
      screen.getByRole("heading", { level: 1, name: enMessages.payroll.access.title }),
    ).toBeInTheDocument();
    expect(mockedGetPayrollRun).not.toHaveBeenCalled();
    first.unmount();

    authState.permissions = [...ALL_PERMISSIONS];
    subscriptionState.overview = null;
    subscriptionState.isLoading = true;
    const second = renderWithClient(<PayrollRunDetailView runId="run-1" />);
    expect(screen.getByText(enMessages.payroll.runDetail.loading)).toBeInTheDocument();
    expect(mockedGetPayrollRun).not.toHaveBeenCalled();
    second.unmount();

    subscriptionState.overview = makeOverview([]);
    subscriptionState.isLoading = false;
    const third = renderWithClient(<PayrollRunDetailView runId="run-1" />);
    expect(
      screen.getByRole("heading", {
        name: enMessages.payroll.access.featureTitle,
      }),
    ).toBeInTheDocument();
    third.unmount();

    subscriptionState.overview = makeOverview(["payroll"]);
    mockedGetPayrollRun.mockRejectedValueOnce(
      new ApiError({ status: 404, code: "PAYROLL_RUN_NOT_FOUND", message: "Not found" }),
    );
    renderWithClient(<PayrollRunDetailView runId="run-missing" />);
    expect(
      await screen.findByText(enMessages.payroll.runDetail.notFoundTitle),
    ).toBeInTheDocument();
    const backLinks = screen.getAllByRole("link", {
      name: enMessages.payroll.runDetail.back,
    });
    expect(backLinks.some((link) => link.getAttribute("href") === "/payroll/runs")).toBe(true);
  });

  it("renders run totals, details, payslips and lifecycle actions for draft runs", async () => {
    renderWithClient(<PayrollRunDetailView runId="run-1" />);
    const januaryPeriod = formatMonthYear(currentYear, 1, "en");
    expect(
      await screen.findByRole("heading", { level: 1, name: januaryPeriod }),
    ).toBeInTheDocument();
    expect(mockedGetPayrollRun).toHaveBeenCalledWith("run-1");

    expect(
      screen.getByText(formatCents(550000, "USD", "en")),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(formatCents(50000, "USD", "en")).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(formatCents(500000, "USD", "en")).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getByText(
        enMessages.payroll.runDetail.cards.payslipsHint.replace(
          "{count}",
          formatNumber(2, "en"),
        ),
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.payroll.runDetail.notAvailable)).toBeInTheDocument();
    expect(
      screen.getAllByText(formatDate("2026-01-31T10:00:00.000Z", "en")).length,
    ).toBeGreaterThan(0);

    expect(
      screen.getByRole("button", { name: enMessages.payroll.runDetail.actions.process.button }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: enMessages.payroll.runDetail.actions.cancel.button }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: enMessages.payroll.runDetail.actions.pay.button }),
    ).not.toBeInTheDocument();

    await screen.findByRole("table", { name: enMessages.payroll.runDetail.payslips.caption });
    const payslipRow = getTableRow(
      enMessages.payroll.runDetail.payslips.caption,
      "Ayesha Rahman",
    );
    expect(within(payslipRow).getByText("EMP-001")).toBeInTheDocument();
    expect(within(payslipRow).getByText("Engineering")).toBeInTheDocument();
    expect(within(payslipRow).getByText(formatCents(400000, "USD", "en"))).toBeInTheDocument();
    expect(within(payslipRow).getByText(formatCents(450000, "USD", "en"))).toBeInTheDocument();
    expect(within(payslipRow).getByText(enMessages.payroll.payslipStatus.ISSUED)).toBeInTheDocument();
    expect(
      within(payslipRow).getByRole("button", {
        name: enMessages.payroll.runDetail.payslips.viewPayslip.replace(
          "{name}",
          "Ayesha Rahman",
        ),
      }),
    ).toBeInTheDocument();
  });

  it("shows status-appropriate lifecycle actions and hides them without payroll:manage", async () => {
    mockedGetPayrollRun.mockResolvedValue({
      ...runDetailFixture,
      status: "PROCESSED",
      processedBy: { id: "user-1", name: "Sara Admin", email: "sara@example.com" },
      processedAt: "2026-01-31T12:00:00.000Z",
    });
    const first = renderWithClient(<PayrollRunDetailView runId="run-1" />);
    await screen.findByRole("heading", {
      level: 1,
      name: formatMonthYear(currentYear, 1, "en"),
    });
    expect(
      screen.getByRole("button", { name: enMessages.payroll.runDetail.actions.pay.button }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: enMessages.payroll.runDetail.actions.cancel.button }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: enMessages.payroll.runDetail.actions.process.button }),
    ).not.toBeInTheDocument();
    expect(
      screen.getAllByText(enMessages.payroll.runDetail.fields.processedBy).length,
    ).toBeGreaterThan(0);
    expect(screen.getByText("Sara Admin")).toBeInTheDocument();
    first.unmount();

    mockedGetPayrollRun.mockResolvedValue({
      ...runDetailFixture,
      status: "PAID",
      paidAt: "2026-02-01T12:00:00.000Z",
    });
    const second = renderWithClient(<PayrollRunDetailView runId="run-1" />);
    await screen.findByRole("heading", {
      level: 1,
      name: formatMonthYear(currentYear, 1, "en"),
    });
    expect(
      screen.queryByRole("button", { name: enMessages.payroll.runDetail.actions.process.button }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: enMessages.payroll.runDetail.actions.pay.button }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: enMessages.payroll.runDetail.actions.cancel.button }),
    ).not.toBeInTheDocument();
    second.unmount();

    mockedGetPayrollRun.mockResolvedValue({
      ...runDetailFixture,
      status: "CANCELLED",
    });
    authState.permissions = [PERMISSIONS.PAYROLL_READ];
    renderWithClient(<PayrollRunDetailView runId="run-1" />);
    await screen.findByRole("heading", {
      level: 1,
      name: formatMonthYear(currentYear, 1, "en"),
    });
    expect(screen.queryByRole("button", { name: /Process run|Mark as paid|Cancel run/ })).toBeNull();
  });

  it("confirms and processes a run, invalidates data and reports success", async () => {
    const user = userEvent.setup();
    const { invalidateSpy } = renderWithClient(<PayrollRunDetailView runId="run-1" />);
    const period = formatMonthYear(currentYear, 1, "en");
    await screen.findByRole("heading", { level: 1, name: period });

    await user.click(
      screen.getByRole("button", { name: enMessages.payroll.runDetail.actions.process.button }),
    );
    const dialog = await screen.findByRole("alertdialog");
    expect(
      within(dialog).getByText(enMessages.payroll.runDetail.actions.process.title),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        enMessages.payroll.runDetail.actions.process.description.replace("{period}", period),
      ),
    ).toBeInTheDocument();
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.payroll.runDetail.actions.process.confirm,
      }),
    );

    await waitFor(() => {
      expect(mockedProcessPayrollRun).toHaveBeenCalledWith("run-1");
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.payroll.runsAll });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.payroll.run("run-1") });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.payroll.payslipsAll });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.payroll.summaryAll });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.analytics.payrollAll,
      });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.analytics.dashboard });
    });
    expect(toastSuccess).toHaveBeenCalledWith(
      enMessages.payroll.runDetail.actions.process.success,
    );
    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });
  });

  it("cancels a run after confirmation", async () => {
    const user = userEvent.setup();
    renderWithClient(<PayrollRunDetailView runId="run-1" />);
    const period = formatMonthYear(currentYear, 1, "en");
    await screen.findByRole("heading", { level: 1, name: period });

    await user.click(
      screen.getByRole("button", { name: enMessages.payroll.runDetail.actions.cancel.button }),
    );
    const dialog = await screen.findByRole("alertdialog");
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.payroll.runDetail.actions.cancel.confirm,
      }),
    );
    await waitFor(() => {
      expect(mockedCancelPayrollRun).toHaveBeenCalledWith("run-1");
    });
    expect(toastSuccess).toHaveBeenCalledWith(
      enMessages.payroll.runDetail.actions.cancel.success,
    );
    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });
  });

  it("keeps the lifecycle confirmation open and localizes invalid-state errors", async () => {
    const user = userEvent.setup();
    mockedPayPayrollRun.mockRejectedValue(
      new ApiError({
        status: 409,
        code: "PAYROLL_RUN_INVALID_STATE",
        message: "Invalid state",
      }),
    );
    mockedGetPayrollRun.mockResolvedValue({
      ...runDetailFixture,
      status: "PROCESSED",
      processedBy: { id: "user-1", name: "Sara Admin", email: "sara@example.com" },
      processedAt: "2026-01-31T12:00:00.000Z",
    });
    renderWithClient(<PayrollRunDetailView runId="run-1" />);
    await screen.findByRole("heading", {
      level: 1,
      name: formatMonthYear(currentYear, 1, "en"),
    });

    await user.click(
      screen.getByRole("button", { name: enMessages.payroll.runDetail.actions.pay.button }),
    );
    const dialog = await screen.findByRole("alertdialog");
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.payroll.runDetail.actions.pay.confirm,
      }),
    );
    await waitFor(() => {
      expect(toastError).toHaveBeenCalledWith(
        enMessages.payroll.errors.codes.PAYROLL_RUN_INVALID_STATE,
      );
    });
    expect(mockedPayPayrollRun).toHaveBeenCalledWith("run-1");
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  });

  it("loads errors with retry", async () => {
    const user = userEvent.setup();
    mockedGetPayrollRun.mockRejectedValueOnce(new NetworkError());
    renderWithClient(<PayrollRunDetailView runId="run-1" />);
    expect(await screen.findByText(enMessages.payroll.runDetail.errorTitle)).toBeInTheDocument();
    expect(screen.getByText(enMessages.payroll.errors.network)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: enMessages.common.retry }));
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: formatMonthYear(currentYear, 1, "en"),
      }),
    ).toBeInTheDocument();
  });

  it("opens the payslip detail sheet with parsed breakdown", async () => {
    const user = userEvent.setup();
    renderWithClient(<PayrollRunDetailView runId="run-1" />);
    await screen.findByRole("heading", {
      level: 1,
      name: formatMonthYear(currentYear, 1, "en"),
    });

    await user.click(
      screen.getByRole("button", {
        name: enMessages.payroll.runDetail.payslips.viewPayslip.replace(
          "{name}",
          "Ayesha Rahman",
        ),
      }),
    );
    const sheet = await screen.findByRole("dialog");
    await waitFor(() => {
      expect(mockedGetPayslip).toHaveBeenCalledWith("pay-1");
    });
    expect(
      within(sheet).getByRole("heading", { name: enMessages.payroll.payslipDetail.title }),
    ).toBeInTheDocument();
    expect(
      await within(sheet).findByText(
        enMessages.payroll.payslipDetail.description
          .replace("{name}", "Ayesha Rahman")
          .replace(
            "{period}",
            formatMonthYear(currentYear, 1, "en"),
          ),
      ),
    ).toBeInTheDocument();
    expect(
      within(sheet).getByText(formatCents(500000, "USD", "en")),
    ).toBeInTheDocument();
    expect(
      within(sheet).getByText(formatCents(450000, "USD", "en")),
    ).toBeInTheDocument();
    expect(within(sheet).getByText("House Rent")).toBeInTheDocument();
    expect(within(sheet).getByText(formatCents(100000, "USD", "en"))).toBeInTheDocument();
    expect(within(sheet).getByText("Tax")).toBeInTheDocument();
    expect(within(sheet).getByText(formatCents(20000, "USD", "en"))).toBeInTheDocument();
    expect(within(sheet).getByText("Insurance")).toBeInTheDocument();
    expect(within(sheet).getByText(formatCents(30000, "USD", "en"))).toBeInTheDocument();
    expect(within(sheet).getByText(enMessages.payroll.payslipDetail.earningsTitle)).toBeInTheDocument();
  });

  it("falls back to the run payslip when self-service is unavailable", async () => {
    const user = userEvent.setup();
    authState.permissions = [PERMISSIONS.PAYROLL_READ];
    renderWithClient(<PayrollRunDetailView runId="run-1" />);
    await screen.findByRole("heading", {
      level: 1,
      name: formatMonthYear(currentYear, 1, "en"),
    });

    await user.click(
      screen.getByRole("button", {
        name: enMessages.payroll.runDetail.payslips.viewPayslip.replace(
          "{name}",
          "Ayesha Rahman",
        ),
      }),
    );
    const sheet = await screen.findByRole("dialog");
    expect(mockedGetPayslip).not.toHaveBeenCalled();
    expect(await within(sheet).findByText("House Rent")).toBeInTheDocument();
  });

  it("shows empty breakdown and not-found states in the payslip sheet", async () => {
    const user = userEvent.setup();
    mockedGetPayslip.mockResolvedValueOnce({ ...payslipFixture, breakdown: {} });
    const first = renderWithClient(<PayrollRunDetailView runId="run-1" />);
    await screen.findByRole("heading", {
      level: 1,
      name: formatMonthYear(currentYear, 1, "en"),
    });
    await user.click(
      screen.getByRole("button", {
        name: enMessages.payroll.runDetail.payslips.viewPayslip.replace(
          "{name}",
          "Ayesha Rahman",
        ),
      }),
    );
    const sheet = await screen.findByRole("dialog");
    expect(
      await within(sheet).findByText(enMessages.payroll.payslipDetail.breakdownEmptyTitle),
    ).toBeInTheDocument();
    expect(
      within(sheet).getByText(enMessages.payroll.payslipDetail.breakdownEmptyDescription),
    ).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    first.unmount();

    mockedGetPayslip.mockRejectedValueOnce(
      new ApiError({ status: 404, code: "PAYSLIP_NOT_FOUND", message: "Not found" }),
    );
    renderWithClient(<PayrollRunDetailView runId="run-1" />);
    await screen.findByRole("heading", {
      level: 1,
      name: formatMonthYear(currentYear, 1, "en"),
    });
    await user.click(
      screen.getByRole("button", {
        name: enMessages.payroll.runDetail.payslips.viewPayslip.replace(
          "{name}",
          "Ayesha Rahman",
        ),
      }),
    );
    const secondSheet = await screen.findByRole("dialog");
    expect(
      await within(secondSheet).findByText(enMessages.payroll.payslipDetail.notFoundTitle),
    ).toBeInTheDocument();
  });

  it.each([
    ["bn", bnMessages],
    ["hi", hiMessages],
  ] as const)("localizes the run detail in %s", async (locale, messages) => {
    renderWithClient(<PayrollRunDetailView runId="run-1" />, locale);
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: formatMonthYear(currentYear, 1, locale),
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(messages.payroll.runDetail.cards.gross),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: messages.payroll.runDetail.actions.process.button }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: messages.payroll.runDetail.back }),
    ).toHaveAttribute("href", "/payroll/runs");
  });
});

describe("PayrollAnalyticsSection", () => {
  it("locks analytics without permission or plan feature", () => {
    authState.permissions = [PERMISSIONS.PAYROLL_READ];
    const first = renderWithClient(<PayrollAnalyticsSection />);
    expect(screen.getByText(enMessages.payroll.analytics.lockedDescription)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: enMessages.payroll.analytics.lockedAction })).toHaveAttribute(
      "href",
      "/settings/subscription",
    );
    expect(mockedGetPayrollAnalytics).not.toHaveBeenCalled();
    first.unmount();

    authState.permissions = [...ALL_PERMISSIONS];
    subscriptionState.overview = makeOverview(["payroll"]);
    renderWithClient(<PayrollAnalyticsSection />);
    expect(screen.getByText(enMessages.payroll.analytics.lockedDescription)).toBeInTheDocument();
    expect(mockedGetPayrollAnalytics).not.toHaveBeenCalled();
  });

  it("loads the default current-year range and renders stats and the cost chart", async () => {
    renderWithClient(<PayrollAnalyticsSection />);
    await waitFor(() => {
      expect(mockedGetPayrollAnalytics).toHaveBeenCalledWith({
        from: `${currentYear}-01-01`,
        to: currentDateValue,
      });
    });
    expect(
      await screen.findByText(enMessages.payroll.analytics.cards.gross),
    ).toBeInTheDocument();
    expect(
      screen.getByText(formatCents(analyticsFixture.totals.grossCents, "USD", "en")),
    ).toBeInTheDocument();
    expect(
      screen.getByText(formatCents(analyticsFixture.totals.deductionsCents, "USD", "en")),
    ).toBeInTheDocument();
    expect(
      screen.getByText(formatCents(analyticsFixture.totals.netCents, "USD", "en")),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(formatNumber(analyticsFixture.totals.employeeCount, "en")).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(formatNumber(analyticsFixture.totals.runs, "en")).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getByText(enMessages.payroll.analytics.currencyNote.replace("{currency}", "USD")),
    ).toBeInTheDocument();

    const expectedSummary = enMessages.payroll.analytics.summary
      .replace("{gross}", formatCents(analyticsFixture.totals.grossCents, "USD", "en"))
      .replace(
        "{deductions}",
        formatCents(analyticsFixture.totals.deductionsCents, "USD", "en"),
      )
      .replace("{net}", formatCents(analyticsFixture.totals.netCents, "USD", "en"))
      .replace("{runs}", formatNumber(analyticsFixture.totals.runs, "en"))
      .replace("{employees}", formatNumber(analyticsFixture.totals.employeeCount, "en"));
    expect(screen.getByRole("img", { name: expectedSummary })).toBeInTheDocument();
  });

  it("validates range inputs and refetches analytics for a valid range", async () => {
    const user = userEvent.setup();
    renderWithClient(<PayrollAnalyticsSection />);
    await screen.findByText(enMessages.payroll.analytics.cards.gross);
    expect(mockedGetPayrollAnalytics).toHaveBeenCalledTimes(1);

    const fromInput = screen.getByLabelText(enMessages.payroll.analytics.fromLabel);
    const toInput = screen.getByLabelText(enMessages.payroll.analytics.toLabel);

    fireEvent.change(fromInput, { target: { value: "" } });
    await user.click(screen.getByRole("button", { name: enMessages.payroll.analytics.apply }));
    expect(
      await screen.findByText(enMessages.payroll.analytics.rangeInvalid),
    ).toBeInTheDocument();
    expect(fromInput).toHaveAttribute("aria-invalid", "true");
    expect(mockedGetPayrollAnalytics).toHaveBeenCalledTimes(1);

    fireEvent.change(fromInput, { target: { value: "2026-03-01" } });
    fireEvent.change(toInput, { target: { value: "2026-02-01" } });
    await user.click(screen.getByRole("button", { name: enMessages.payroll.analytics.apply }));
    expect(await screen.findByText(enMessages.payroll.analytics.rangeOrder)).toBeInTheDocument();
    expect(mockedGetPayrollAnalytics).toHaveBeenCalledTimes(1);

    fireEvent.change(fromInput, { target: { value: "2025-01-01" } });
    fireEvent.change(toInput, { target: { value: "2026-12-31" } });
    await user.click(screen.getByRole("button", { name: enMessages.payroll.analytics.apply }));
    expect(
      await screen.findByText(
        enMessages.payroll.analytics.rangeTooLong.replace("{days}", "366"),
      ),
    ).toBeInTheDocument();
    expect(mockedGetPayrollAnalytics).toHaveBeenCalledTimes(1);

    fireEvent.change(fromInput, { target: { value: "2026-02-01" } });
    fireEvent.change(toInput, { target: { value: "2026-03-31" } });
    await user.click(screen.getByRole("button", { name: enMessages.payroll.analytics.apply }));
    await waitFor(() => {
      expect(mockedGetPayrollAnalytics).toHaveBeenLastCalledWith({
        from: "2026-02-01",
        to: "2026-03-31",
      });
    });
  });

  it("renders empty, error and feature-locked query states with retry", async () => {
    const user = userEvent.setup();
    mockedGetPayrollAnalytics.mockResolvedValueOnce(emptyAnalyticsFixture);
    const first = renderWithClient(<PayrollAnalyticsSection />);
    expect(
      await screen.findByText(enMessages.payroll.analytics.emptyTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.payroll.analytics.emptyDescription),
    ).toBeInTheDocument();
    first.unmount();

    mockedGetPayrollAnalytics.mockRejectedValueOnce(new NetworkError());
    const second = renderWithClient(<PayrollAnalyticsSection />);
    expect(
      await screen.findByText(enMessages.payroll.analytics.errorTitle),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.payroll.errors.network)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: enMessages.common.retry }));
    expect(
      await screen.findByText(enMessages.payroll.analytics.cards.gross),
    ).toBeInTheDocument();
    second.unmount();

    mockedGetPayrollAnalytics.mockRejectedValueOnce(
      new ApiError({
        status: 403,
        code: "FEATURE_NOT_AVAILABLE",
        message: "Feature unavailable",
      }),
    );
    renderWithClient(<PayrollAnalyticsSection />);
    expect(
      await screen.findByText(enMessages.payroll.analytics.lockedDescription),
    ).toBeInTheDocument();
  });

  it.each([
    ["bn", bnMessages],
    ["hi", hiMessages],
  ] as const)("localizes payroll analytics in %s", async (locale, messages) => {
    renderWithClient(<PayrollAnalyticsSection />, locale);
    expect(
      await screen.findByRole("heading", { level: 2, name: messages.payroll.analytics.title }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(messages.payroll.analytics.cards.gross),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: messages.payroll.analytics.apply }),
    ).toBeInTheDocument();
  });
});
