import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { configure, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render";
import { PayrollPage } from "@/features/payroll/payroll-page";
import { SalaryComponentsDirectory } from "@/features/payroll/salary-components-directory";
import { EmployeeSalariesDirectory } from "@/features/payroll/employee-salaries-directory";
import { MyPayrollSection } from "@/features/payroll/my-payroll-section";
import type { Locale } from "@/i18n/routing";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import { ApiError, NetworkError } from "@/lib/api/errors";
import { getDepartments } from "@/lib/api/departments";
import { getEmployees } from "@/lib/api/employees";
import { getOrganization, getOrganizationSettings } from "@/lib/api/organization";
import {
  createSalaryComponent,
  deleteSalaryComponent,
  getMyPayslips,
  getMySalary,
  getPayrollSummary,
  getPayslip,
  getSalaries,
  getSalaryComponents,
  updateSalaryComponent,
  upsertEmployeeSalary,
} from "@/lib/api/payroll";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import {
  formatCents,
  formatDate,
  formatDateOnly,
  formatMonthShort,
  formatMonthYear,
  formatNumber,
} from "@/lib/utils/format";
import type {
  Department,
  Employee,
  EmployeeSalary,
  Organization,
  OrganizationSettings,
  PayrollSummary,
  Payslip,
  SalaryComponent,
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
  getPayrollSummary: vi.fn(),
  getSalaryComponents: vi.fn(),
  createSalaryComponent: vi.fn(),
  updateSalaryComponent: vi.fn(),
  deleteSalaryComponent: vi.fn(),
  getSalaries: vi.fn(),
  getMySalary: vi.fn(),
  upsertEmployeeSalary: vi.fn(),
  getMyPayslips: vi.fn(),
  getPayslip: vi.fn(),
}));

vi.mock("@/lib/api/employees", () => ({
  getEmployees: vi.fn(),
}));

vi.mock("@/lib/api/departments", () => ({
  getDepartments: vi.fn(),
}));

vi.mock("@/lib/api/organization", () => ({
  getOrganization: vi.fn(),
  getOrganizationSettings: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

const mockedGetPayrollSummary = vi.mocked(getPayrollSummary);
const mockedGetSalaryComponents = vi.mocked(getSalaryComponents);
const mockedCreateSalaryComponent = vi.mocked(createSalaryComponent);
const mockedUpdateSalaryComponent = vi.mocked(updateSalaryComponent);
const mockedDeleteSalaryComponent = vi.mocked(deleteSalaryComponent);
const mockedGetSalaries = vi.mocked(getSalaries);
const mockedGetMySalary = vi.mocked(getMySalary);
const mockedUpsertEmployeeSalary = vi.mocked(upsertEmployeeSalary);
const mockedGetMyPayslips = vi.mocked(getMyPayslips);
const mockedGetPayslip = vi.mocked(getPayslip);
const mockedGetEmployees = vi.mocked(getEmployees);
const mockedGetDepartments = vi.mocked(getDepartments);
const mockedGetOrganization = vi.mocked(getOrganization);
const mockedGetOrganizationSettings = vi.mocked(getOrganizationSettings);

const ALL_PERMISSIONS = [
  PERMISSIONS.PAYROLL_READ,
  PERMISSIONS.PAYROLL_MANAGE,
  PERMISSIONS.PAYROLL_SELF,
  PERMISSIONS.EMPLOYEE_READ,
  PERMISSIONS.DEPARTMENT_READ,
  PERMISSIONS.SETTINGS_READ,
];

const currentYear = new Date().getFullYear();

const componentsFixture: SalaryComponent[] = [
  {
    id: "comp-1",
    name: "House Rent Allowance",
    type: "EARNING",
    calculationType: "PERCENTAGE",
    fixedAmountCents: 0,
    percentage: 10,
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-05T00:00:00.000Z",
  },
  {
    id: "comp-2",
    name: "Health Insurance",
    type: "DEDUCTION",
    calculationType: "FIXED",
    fixedAmountCents: 12550,
    percentage: null,
    isActive: false,
    createdAt: "2026-01-02T00:00:00.000Z",
    updatedAt: "2026-01-06T00:00:00.000Z",
  },
];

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

const departmentsFixture: Department[] = [
  {
    id: "dep-1",
    name: "Engineering",
    description: null,
    managerId: null,
    manager: null,
    employeeCount: 2,
    createdAt: "2024-01-01T00:00:00.000Z",
    updatedAt: "2024-01-01T00:00:00.000Z",
  },
];

const salariesFixture: EmployeeSalary[] = [
  {
    id: "sal-1",
    employeeId: "emp-1",
    employee: {
      id: "emp-1",
      employeeCode: "EMP-001",
      firstName: "Ayesha",
      lastName: "Rahman",
      fullName: "Ayesha Rahman",
      departmentId: "dep-1",
      employmentStatus: "ACTIVE",
      department: { id: "dep-1", name: "Engineering" },
    },
    baseSalaryCents: 450000,
    currency: "USD",
    effectiveFrom: "2026-01-01",
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
  },
  {
    id: "sal-2",
    employeeId: "emp-2",
    employee: {
      id: "emp-2",
      employeeCode: "EMP-002",
      firstName: "Rahim",
      lastName: "Uddin",
      fullName: "Rahim Uddin",
      departmentId: null,
      employmentStatus: "ACTIVE",
      department: null,
    },
    baseSalaryCents: 300000,
    currency: "USD",
    effectiveFrom: "2026-02-01",
    isActive: false,
    createdAt: "2026-02-01T00:00:00.000Z",
    updatedAt: "2026-02-02T00:00:00.000Z",
  },
];

const payslipsFixture: Payslip[] = [
  {
    id: "pay-1",
    payrollRunId: "run-1",
    payrollRun: { id: "run-1", year: currentYear, month: 1, status: "PAID" },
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
    basicSalaryCents: 450000,
    grossSalaryCents: 500000,
    deductionsCents: 50000,
    netSalaryCents: 450000,
    currency: "USD",
    breakdown: {},
    status: "PAID",
    issuedAt: "2026-01-31T00:00:00.000Z",
    paidAt: "2026-02-01T00:00:00.000Z",
    createdAt: "2026-01-31T00:00:00.000Z",
    updatedAt: "2026-02-01T00:00:00.000Z",
  },
  {
    id: "pay-2",
    payrollRunId: "run-2",
    payrollRun: { id: "run-2", year: currentYear, month: 2, status: "PROCESSED" },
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
    basicSalaryCents: 450000,
    grossSalaryCents: 500000,
    deductionsCents: 75000,
    netSalaryCents: 425000,
    currency: "USD",
    breakdown: {},
    status: "ISSUED",
    issuedAt: "2026-02-28T00:00:00.000Z",
    paidAt: null,
    createdAt: "2026-02-28T00:00:00.000Z",
    updatedAt: "2026-02-28T00:00:00.000Z",
  },
];

const summaryFixture: PayrollSummary = {
  year: null,
  totals: {
    grossCents: 1250000,
    deductionsCents: 250000,
    netCents: 1000000,
    employeeCount: 12,
    runs: 3,
  },
  byStatus: {
    DRAFT: 1,
    PROCESSED: 1,
    PAID: 1,
    CANCELLED: 0,
  },
};

const organizationSettingsFixture: OrganizationSettings = {
  currency: "USD",
  timezone: "UTC",
  locale: "en",
  dateFormat: "YYYY-MM-DD",
  weekStartDay: 1,
  fiscalYearStartMonth: 1,
  workingDays: [1, 2, 3, 4, 5],
};

const organizationFixture: Organization = {
  id: "org-1",
  name: "Acme",
  slug: "acme",
  email: null,
  phone: null,
  website: null,
  address: null,
  createdAt: "2024-01-01T00:00:00.000Z",
  updatedAt: "2024-01-01T00:00:00.000Z",
  settings: organizationSettingsFixture,
  subscription: null,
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
  subscriptionState.overview = makeOverview(["payroll"]);
  subscriptionState.isLoading = false;
  toastSuccess.mockReset();
  toastError.mockReset();

  mockedGetPayrollSummary.mockReset();
  mockedGetSalaryComponents.mockReset();
  mockedCreateSalaryComponent.mockReset();
  mockedUpdateSalaryComponent.mockReset();
  mockedDeleteSalaryComponent.mockReset();
  mockedGetSalaries.mockReset();
  mockedGetMySalary.mockReset();
  mockedUpsertEmployeeSalary.mockReset();
  mockedGetMyPayslips.mockReset();
  mockedGetPayslip.mockReset();
  mockedGetEmployees.mockReset();
  mockedGetDepartments.mockReset();
  mockedGetOrganization.mockReset();
  mockedGetOrganizationSettings.mockReset();

  mockedGetPayrollSummary.mockResolvedValue(summaryFixture);
  mockedGetSalaryComponents.mockResolvedValue({
    data: componentsFixture,
    meta: { page: 1, limit: 10, total: componentsFixture.length, totalPages: 1 },
  });
  mockedCreateSalaryComponent.mockResolvedValue({
    ...componentsFixture[0]!,
    id: "comp-new",
    name: "Bonus",
  });
  mockedUpdateSalaryComponent.mockResolvedValue({
    ...componentsFixture[0]!,
    name: "Updated",
  });
  mockedDeleteSalaryComponent.mockResolvedValue({ deleted: true });
  mockedGetSalaries.mockResolvedValue({
    data: salariesFixture,
    meta: { page: 1, limit: 10, total: salariesFixture.length, totalPages: 1 },
  });
  mockedGetMySalary.mockResolvedValue(salariesFixture[0]!);
  mockedUpsertEmployeeSalary.mockResolvedValue(salariesFixture[0]!);
  mockedGetMyPayslips.mockResolvedValue({
    data: payslipsFixture,
    meta: { page: 1, limit: 10, total: payslipsFixture.length, totalPages: 1 },
  });
  mockedGetPayslip.mockResolvedValue(payslipsFixture[0]!);
  mockedGetEmployees.mockResolvedValue({
    data: employeesFixture,
    meta: { page: 1, limit: 100, total: employeesFixture.length, totalPages: 1 },
  });
  mockedGetDepartments.mockResolvedValue({
    data: departmentsFixture,
    meta: { page: 1, limit: 100, total: departmentsFixture.length, totalPages: 1 },
  });
  mockedGetOrganizationSettings.mockResolvedValue(organizationSettingsFixture);
  mockedGetOrganization.mockResolvedValue(organizationFixture);
});

describe("PayrollPage gating, tabs and overview", () => {
  it("blocks access without payroll permissions", () => {
    authState.permissions = [];
    renderWithClient(<PayrollPage />);
    expect(
      screen.getByRole("heading", { level: 1, name: enMessages.payroll.access.title }),
    ).toBeInTheDocument();
    expect(mockedGetPayrollSummary).not.toHaveBeenCalled();
    expect(mockedGetMySalary).not.toHaveBeenCalled();
  });

  it("shows a loading skeleton while subscription state resolves", () => {
    subscriptionState.overview = null;
    subscriptionState.isLoading = true;
    renderWithClient(<PayrollPage />);
    expect(screen.getByText(enMessages.payroll.loading)).toBeInTheDocument();
    expect(mockedGetPayrollSummary).not.toHaveBeenCalled();
  });

  it("shows the upgrade state when the plan lacks the payroll feature", () => {
    subscriptionState.overview = makeOverview([]);
    renderWithClient(<PayrollPage />);
    expect(
      screen.getByRole("heading", { name: enMessages.payroll.access.featureTitle }),
    ).toBeInTheDocument();
    expect(mockedGetPayrollSummary).not.toHaveBeenCalled();
    const links = screen.getAllByRole("link", { name: enMessages.payroll.access.featureAction });
    expect(links.some((link) => link.getAttribute("href") === "/settings/subscription")).toBe(
      true,
    );
  });

  it("renders the summary cards, status counts and year filter", async () => {
    const user = userEvent.setup();
    renderWithClient(<PayrollPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: enMessages.payroll.header.title }),
    ).toBeInTheDocument();
    expect(await screen.findByText(enMessages.payroll.overview.cards.gross)).toBeInTheDocument();
    expect(
      screen.getByText(formatCents(summaryFixture.totals.grossCents, "USD", "en")),
    ).toBeInTheDocument();
    expect(
      screen.getByText(formatCents(summaryFixture.totals.deductionsCents, "USD", "en")),
    ).toBeInTheDocument();
    expect(
      screen.getByText(formatCents(summaryFixture.totals.netCents, "USD", "en")),
    ).toBeInTheDocument();
    expect(screen.getAllByText(formatNumber(summaryFixture.totals.runs, "en")).length).toBeGreaterThan(
      0,
    );
    expect(
      screen.getAllByText(formatNumber(summaryFixture.totals.employeeCount, "en")).length,
    ).toBeGreaterThan(0);
    expect(screen.getByText(enMessages.payroll.overview.byStatus.DRAFT)).toBeInTheDocument();
    expect(screen.getByText(enMessages.payroll.overview.byStatus.PROCESSED)).toBeInTheDocument();
    expect(screen.getByText(enMessages.payroll.overview.byStatus.PAID)).toBeInTheDocument();
    expect(screen.getByText(enMessages.payroll.overview.byStatus.CANCELLED)).toBeInTheDocument();
    expect(mockedGetPayrollSummary).toHaveBeenCalledWith(undefined);

    await user.click(
      screen.getByRole("combobox", { name: enMessages.payroll.overview.yearLabel }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: formatNumber(currentYear, "en", { useGrouping: false }),
      }),
    );
    await waitFor(() => {
      expect(mockedGetPayrollSummary).toHaveBeenLastCalledWith(currentYear);
    });
  });

  it("uses organization currency for summary amounts", async () => {
    authState.permissions = [PERMISSIONS.PAYROLL_READ, PERMISSIONS.SETTINGS_READ];
    mockedGetOrganizationSettings.mockResolvedValue({
      ...organizationSettingsFixture,
      currency: "EUR",
    });
    renderWithClient(<PayrollPage />);
    expect(
      await screen.findByText(formatCents(summaryFixture.totals.grossCents, "EUR", "en")),
    ).toBeInTheDocument();
  });

  it("shows overview errors and retries", async () => {
    const user = userEvent.setup();
    mockedGetPayrollSummary.mockRejectedValueOnce(new NetworkError());
    renderWithClient(<PayrollPage />);

    expect(await screen.findByText(enMessages.payroll.overview.errorTitle)).toBeInTheDocument();
    expect(screen.getByText(enMessages.payroll.errors.network)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: enMessages.common.retry }));
    expect(
      await screen.findByText(formatCents(summaryFixture.totals.grossCents, "USD", "en")),
    ).toBeInTheDocument();
  });

  it("maps overview plan and permission errors to state cards", async () => {
    mockedGetPayrollSummary.mockRejectedValueOnce(
      new ApiError({ status: 403, code: "FEATURE_NOT_AVAILABLE", message: "Feature unavailable" }),
    );
    const view = renderWithClient(<PayrollPage />);
    expect(
      await screen.findByRole("heading", { name: enMessages.payroll.access.featureTitle }),
    ).toBeInTheDocument();
    view.unmount();

    mockedGetPayrollSummary.mockRejectedValueOnce(
      new ApiError({ status: 403, code: "FORBIDDEN", message: "Forbidden" }),
    );
    renderWithClient(<PayrollPage />);
    expect(
      await screen.findByRole("heading", { name: enMessages.payroll.access.title }),
    ).toBeInTheDocument();
  });

  it("renders only permitted tabs and loads each directory", async () => {
    const user = userEvent.setup();
    authState.permissions = [
      PERMISSIONS.PAYROLL_READ,
      PERMISSIONS.PAYROLL_SELF,
      PERMISSIONS.EMPLOYEE_READ,
      PERMISSIONS.DEPARTMENT_READ,
      PERMISSIONS.SETTINGS_READ,
    ];
    renderWithClient(<PayrollPage />);
    await screen.findByText(enMessages.payroll.overview.cards.gross);

    expect(screen.getByRole("tab", { name: enMessages.payroll.tabs.overview })).toBeInTheDocument();
    expect(
      screen.getByRole("tab", { name: enMessages.payroll.tabs.components }),
    ).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: enMessages.payroll.tabs.salaries })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: enMessages.payroll.tabs.my })).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: enMessages.payroll.tabs.components }));
    expect(await screen.findByText("House Rent Allowance")).toBeInTheDocument();
    expect(mockedGetSalaryComponents).toHaveBeenCalled();

    await user.click(screen.getByRole("tab", { name: enMessages.payroll.tabs.salaries }));
    expect(await screen.findByText("Ayesha Rahman")).toBeInTheDocument();
    expect(mockedGetSalaries).toHaveBeenCalled();

    await user.click(screen.getByRole("tab", { name: enMessages.payroll.tabs.my }));
    expect(
      await screen.findByRole("heading", { name: enMessages.payroll.my.salaryTitle }),
    ).toBeInTheDocument();
    expect(mockedGetMySalary).toHaveBeenCalled();
    expect(mockedGetMyPayslips).toHaveBeenCalled();
  });

  it("shows only my payroll for self-service users", async () => {
    authState.permissions = [PERMISSIONS.PAYROLL_SELF];
    renderWithClient(<PayrollPage />);
    expect(
      await screen.findByRole("heading", { name: enMessages.payroll.my.salaryTitle }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("tab", { name: enMessages.payroll.tabs.overview }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("tab", { name: enMessages.payroll.tabs.components }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("tab", { name: enMessages.payroll.tabs.my }),
    ).toBeInTheDocument();
    expect(mockedGetPayrollSummary).not.toHaveBeenCalled();
    expect(mockedGetSalaryComponents).not.toHaveBeenCalled();
    expect(mockedGetSalaries).not.toHaveBeenCalled();
    expect(mockedGetMySalary).toHaveBeenCalled();
  });
});

describe("SalaryComponentsDirectory", () => {
  it("lists components with localized values and statuses", async () => {
    renderWithClient(<SalaryComponentsDirectory currency="USD" />);
    expect(await screen.findByText("House Rent Allowance")).toBeInTheDocument();
    expect(screen.getByText("Health Insurance")).toBeInTheDocument();

    const percentageRow = getTableRow(
      enMessages.payroll.components.caption,
      "House Rent Allowance",
    );
    expect(
      within(percentageRow).getByText(enMessages.payroll.components.typeEarning),
    ).toBeInTheDocument();
    expect(within(percentageRow).getByText("10%")).toBeInTheDocument();
    expect(within(percentageRow).getByText(enMessages.payroll.status.active)).toBeInTheDocument();
    expect(
      within(percentageRow).getByText(
        formatDate("2026-01-05T00:00:00.000Z", "en", {
          year: "numeric",
          month: "short",
          day: "numeric",
        }),
      ),
    ).toBeInTheDocument();

    const fixedRow = getTableRow(enMessages.payroll.components.caption, "Health Insurance");
    expect(
      within(fixedRow).getByText(enMessages.payroll.components.typeDeduction),
    ).toBeInTheDocument();
    expect(within(fixedRow).getByText(formatCents(12550, "USD", "en"))).toBeInTheDocument();
    expect(within(fixedRow).getByText(enMessages.payroll.status.inactive)).toBeInTheDocument();
    expect(mockedGetSalaryComponents).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      sortBy: "name",
      sortOrder: "asc",
    });
  });

  it("filters components by search, type, status and sort order", async () => {
    const user = userEvent.setup();
    renderWithClient(<SalaryComponentsDirectory currency="USD" />);
    await screen.findByText("House Rent Allowance");

    fireEvent.change(
      screen.getByRole("searchbox", { name: enMessages.payroll.components.searchLabel }),
      { target: { value: " rent " } },
    );
    await waitFor(() => {
      expect(mockedGetSalaryComponents).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        search: "rent",
        sortBy: "name",
        sortOrder: "asc",
      });
    });

    await user.click(
      screen.getByRole("combobox", { name: enMessages.payroll.components.typeLabel }),
    );
    await user.click(
      await screen.findByRole("option", { name: enMessages.payroll.components.typeEarning }),
    );
    await waitFor(() => {
      expect(mockedGetSalaryComponents).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        search: "rent",
        type: "EARNING",
        sortBy: "name",
        sortOrder: "asc",
      });
    });

    await user.click(
      screen.getByRole("combobox", { name: enMessages.payroll.components.statusLabel }),
    );
    await user.click(
      await screen.findByRole("option", { name: enMessages.payroll.statusFilter.active }),
    );
    await waitFor(() => {
      expect(mockedGetSalaryComponents).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        search: "rent",
        type: "EARNING",
        isActive: true,
        sortBy: "name",
        sortOrder: "asc",
      });
    });

    await user.click(
      screen.getByRole("combobox", { name: enMessages.payroll.components.sortByLabel }),
    );
    await user.click(
      await screen.findByRole("option", { name: enMessages.payroll.components.sort.updatedAt }),
    );
    await waitFor(() => {
      expect(mockedGetSalaryComponents).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        search: "rent",
        type: "EARNING",
        isActive: true,
        sortBy: "updatedAt",
        sortOrder: "asc",
      });
    });

    await user.click(
      screen.getByRole("combobox", { name: enMessages.payroll.components.sortOrderLabel }),
    );
    await user.click(
      await screen.findByRole("option", { name: enMessages.payroll.components.order.descending }),
    );
    await waitFor(() => {
      expect(mockedGetSalaryComponents).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        search: "rent",
        type: "EARNING",
        isActive: true,
        sortBy: "updatedAt",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getAllByRole("button", { name: enMessages.payroll.components.clearFilters })[0]!,
    );
    await waitFor(() => {
      expect(mockedGetSalaryComponents).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        sortBy: "updatedAt",
        sortOrder: "desc",
      });
    });
  });

  it("hides management actions without payroll:manage", async () => {
    authState.permissions = [PERMISSIONS.PAYROLL_READ];
    renderWithClient(<SalaryComponentsDirectory currency="USD" />);
    await screen.findByText("House Rent Allowance");
    expect(
      screen.queryByRole("button", { name: enMessages.payroll.components.add }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: enMessages.payroll.components.rowActions.edit.replace(
          "{name}",
          "House Rent Allowance",
        ),
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: enMessages.payroll.components.rowActions.delete.replace(
          "{name}",
          "House Rent Allowance",
        ),
      }),
    ).not.toBeInTheDocument();
  });

  it("validates and creates a salary component, invalidating the list", async () => {
    const user = userEvent.setup();
    const { invalidateSpy } = renderWithClient(<SalaryComponentsDirectory currency="USD" />);
    await screen.findByText("House Rent Allowance");

    await user.click(
      screen.getByRole("button", { name: enMessages.payroll.components.add }),
    );
    const sheet = await screen.findByRole("dialog");
    expect(
      within(sheet).getByRole("heading", { name: enMessages.payroll.componentForm.createTitle }),
    ).toBeInTheDocument();

    await user.click(
      within(sheet).getByRole("button", {
        name: enMessages.payroll.componentForm.submitCreate,
      }),
    );
    expect(
      await within(sheet).findByText(enMessages.payroll.validation.nameRequired),
    ).toBeInTheDocument();
    expect(
      within(sheet).getByText(enMessages.payroll.validation.fixedAmountRequired),
    ).toBeInTheDocument();
    expect(mockedCreateSalaryComponent).not.toHaveBeenCalled();

    fireEvent.change(
      within(sheet).getByLabelText(new RegExp(enMessages.payroll.componentForm.nameLabel)),
      { target: { value: "Bonus" } },
    );
    const amountInput = within(sheet).getByLabelText(
      new RegExp(enMessages.payroll.componentForm.fixedAmountLabel),
    );
    fireEvent.change(amountInput, { target: { value: "0" } });
    await user.click(
      within(sheet).getByRole("button", {
        name: enMessages.payroll.componentForm.submitCreate,
      }),
    );
    expect(
      await within(sheet).findByText(
        enMessages.payroll.validation.fixedAmountInvalid
          .replace("{min}", "0.01")
          .replace("{max}", "20000000.00"),
      ),
    ).toBeInTheDocument();
    expect(mockedCreateSalaryComponent).not.toHaveBeenCalled();

    fireEvent.change(amountInput, { target: { value: "1500.25" } });
    await user.click(
      within(sheet).getByRole("button", {
        name: enMessages.payroll.componentForm.submitCreate,
      }),
    );
    await waitFor(() => {
      expect(mockedCreateSalaryComponent).toHaveBeenCalledWith({
        name: "Bonus",
        type: "EARNING",
        calculationType: "FIXED",
        fixedAmountCents: 150025,
        percentage: null,
        isActive: true,
      });
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.payroll.componentsAll,
      });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.payroll.componentForm.created);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("edits a component and surfaces name conflicts inline", async () => {
    const user = userEvent.setup();
    mockedUpdateSalaryComponent.mockRejectedValue(
      new ApiError({
        status: 409,
        code: "SALARY_COMPONENT_NAME_TAKEN",
        message: "Salary component name is already taken",
      }),
    );
    renderWithClient(<SalaryComponentsDirectory currency="USD" />);
    await screen.findByText("House Rent Allowance");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.payroll.components.rowActions.edit.replace(
          "{name}",
          "House Rent Allowance",
        ),
      }),
    );
    const sheet = await screen.findByRole("dialog");
    expect(
      within(sheet).getByRole("heading", { name: enMessages.payroll.componentForm.editTitle }),
    ).toBeInTheDocument();
    const nameInput = within(sheet).getByLabelText(
      new RegExp(enMessages.payroll.componentForm.nameLabel),
    );
    expect(nameInput).toHaveValue("House Rent Allowance");
    fireEvent.change(nameInput, { target: { value: "Health Insurance" } });

    await user.click(
      within(sheet).getByRole("button", {
        name: enMessages.payroll.componentForm.submitEdit,
      }),
    );
    await waitFor(() => {
      expect(mockedUpdateSalaryComponent).toHaveBeenCalledWith("comp-1", {
        name: "Health Insurance",
        type: "EARNING",
        calculationType: "PERCENTAGE",
        fixedAmountCents: 0,
        percentage: 10,
        isActive: true,
      });
    });
    expect(
      await within(sheet).findByText(enMessages.payroll.componentForm.saveErrorTitle),
    ).toBeInTheDocument();
    expect(
      within(sheet).getByText(enMessages.payroll.errors.codes.SALARY_COMPONENT_NAME_TAKEN),
    ).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("deletes a component after confirmation and reports failures", async () => {
    const user = userEvent.setup();
    const { invalidateSpy } = renderWithClient(<SalaryComponentsDirectory currency="USD" />);
    await screen.findByText("House Rent Allowance");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.payroll.components.rowActions.delete.replace(
          "{name}",
          "House Rent Allowance",
        ),
      }),
    );
    let dialog = await screen.findByRole("alertdialog");
    expect(
      within(dialog).getByText(enMessages.payroll.deleteComponent.title),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        enMessages.payroll.deleteComponent.description.replace(
          "{name}",
          "House Rent Allowance",
        ),
      ),
    ).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole("button", { name: enMessages.payroll.deleteComponent.confirm }),
    );
    await waitFor(() => {
      expect(mockedDeleteSalaryComponent).toHaveBeenCalledWith("comp-1");
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.payroll.componentsAll,
      });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.payroll.deleteComponent.deleted);
    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });

    mockedDeleteSalaryComponent.mockRejectedValueOnce(
      new ApiError({
        status: 404,
        code: "SALARY_COMPONENT_NOT_FOUND",
        message: "Salary component not found",
      }),
    );
    await user.click(
      screen.getByRole("button", {
        name: enMessages.payroll.components.rowActions.delete.replace(
          "{name}",
          "Health Insurance",
        ),
      }),
    );
    dialog = await screen.findByRole("alertdialog");
    await user.click(
      within(dialog).getByRole("button", { name: enMessages.payroll.deleteComponent.confirm }),
    );
    expect(
      await screen.findByText(enMessages.payroll.deleteComponent.errorTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.payroll.errors.codes.SALARY_COMPONENT_NOT_FOUND),
    ).toBeInTheDocument();
    expect(toastError).toHaveBeenCalledWith(
      enMessages.payroll.errors.codes.SALARY_COMPONENT_NOT_FOUND,
    );
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  });

  it("shows component load errors with localized messages and retries", async () => {
    const user = userEvent.setup();
    mockedGetSalaryComponents.mockRejectedValueOnce(new NetworkError());
    renderWithClient(<SalaryComponentsDirectory currency="USD" />);

    expect(
      await screen.findByText(enMessages.payroll.components.errorTitle),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.payroll.errors.network)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: enMessages.common.retry }));
    expect(await screen.findByText("House Rent Allowance")).toBeInTheDocument();
  });

  it("localizes component directory in Bengali and Hindi", async () => {
    const bn = renderWithClient(<SalaryComponentsDirectory currency="USD" />, "bn");
    expect(
      await screen.findByRole("heading", {
        name: bnMessages.payroll.components.title,
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText("House Rent Allowance")).toBeInTheDocument();
    const bnRow = getTableRow(bnMessages.payroll.components.caption, "House Rent Allowance");
    expect(
      within(bnRow).getByText(bnMessages.payroll.components.typeEarning),
    ).toBeInTheDocument();
    expect(within(bnRow).getByText(bnMessages.payroll.status.active)).toBeInTheDocument();
    bn.unmount();

    renderWithClient(<SalaryComponentsDirectory currency="USD" />, "hi");
    expect(
      await screen.findByRole("heading", {
        name: hiMessages.payroll.components.title,
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText("House Rent Allowance")).toBeInTheDocument();
    const hiRow = getTableRow(hiMessages.payroll.components.caption, "House Rent Allowance");
    expect(
      within(hiRow).getByText(hiMessages.payroll.components.typeEarning),
    ).toBeInTheDocument();
    expect(within(hiRow).getByText(hiMessages.payroll.status.active)).toBeInTheDocument();
  });
});

describe("EmployeeSalariesDirectory", () => {
  it("lists employee salaries with department, amounts, dates and statuses", async () => {
    renderWithClient(<EmployeeSalariesDirectory currency="USD" />);
    expect(await screen.findByText("Ayesha Rahman")).toBeInTheDocument();
    expect(screen.getByText("Rahim Uddin")).toBeInTheDocument();
    expect(mockedGetSalaries).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      sortBy: "effectiveFrom",
      sortOrder: "desc",
    });
    expect(mockedGetDepartments).toHaveBeenCalledWith({
      page: 1,
      limit: 100,
      sortBy: "name",
      sortOrder: "asc",
    });

    const activeRow = getTableRow(enMessages.payroll.salaries.caption, "Ayesha Rahman");
    expect(within(activeRow).getByText("EMP-001")).toBeInTheDocument();
    expect(within(activeRow).getByText("Engineering")).toBeInTheDocument();
    expect(within(activeRow).getByText(formatCents(450000, "USD", "en"))).toBeInTheDocument();
    expect(within(activeRow).getByText(formatDateOnly("2026-01-01", "en"))).toBeInTheDocument();
    expect(within(activeRow).getByText(enMessages.payroll.status.active)).toBeInTheDocument();

    const inactiveRow = getTableRow(enMessages.payroll.salaries.caption, "Rahim Uddin");
    expect(
      within(inactiveRow).getByText(enMessages.payroll.salaries.noDepartment),
    ).toBeInTheDocument();
    expect(within(inactiveRow).getByText(formatCents(300000, "USD", "en"))).toBeInTheDocument();
    expect(within(inactiveRow).getByText(enMessages.payroll.status.inactive)).toBeInTheDocument();
  });

  it("filters salaries by department, status and sorting", async () => {
    const user = userEvent.setup();
    renderWithClient(<EmployeeSalariesDirectory currency="USD" />);
    await screen.findByText("Ayesha Rahman");

    await user.click(
      screen.getByRole("combobox", { name: enMessages.payroll.salaries.departmentLabel }),
    );
    await user.click(await screen.findByRole("option", { name: "Engineering" }));
    await waitFor(() => {
      expect(mockedGetSalaries).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        departmentId: "dep-1",
        sortBy: "effectiveFrom",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getByRole("combobox", { name: enMessages.payroll.salaries.statusLabel }),
    );
    await user.click(
      await screen.findByRole("option", { name: enMessages.payroll.statusFilter.inactive }),
    );
    await waitFor(() => {
      expect(mockedGetSalaries).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        departmentId: "dep-1",
        isActive: false,
        sortBy: "effectiveFrom",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getByRole("combobox", { name: enMessages.payroll.salaries.sortByLabel }),
    );
    await user.click(
      await screen.findByRole("option", { name: enMessages.payroll.salaries.sort.baseSalaryCents }),
    );
    await waitFor(() => {
      expect(mockedGetSalaries).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        departmentId: "dep-1",
        isActive: false,
        sortBy: "baseSalaryCents",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getByRole("combobox", { name: enMessages.payroll.salaries.sortOrderLabel }),
    );
    await user.click(
      await screen.findByRole("option", { name: enMessages.payroll.salaries.order.ascending }),
    );
    await waitFor(() => {
      expect(mockedGetSalaries).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        departmentId: "dep-1",
        isActive: false,
        sortBy: "baseSalaryCents",
        sortOrder: "asc",
      });
    });

    await user.click(
      screen.getAllByRole("button", { name: enMessages.payroll.salaries.clearFilters })[0]!,
    );
    await waitFor(() => {
      expect(mockedGetSalaries).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        sortBy: "baseSalaryCents",
        sortOrder: "asc",
      });
    });
  });

  it("hides department filter without department:read and actions without payroll:manage", async () => {
    authState.permissions = [PERMISSIONS.PAYROLL_READ];
    renderWithClient(<EmployeeSalariesDirectory currency="USD" />);
    await screen.findByText("Ayesha Rahman");
    expect(
      screen.queryByRole("combobox", { name: enMessages.payroll.salaries.departmentLabel }),
    ).not.toBeInTheDocument();
    expect(mockedGetDepartments).not.toHaveBeenCalled();
    expect(
      screen.queryByRole("button", { name: enMessages.payroll.salaries.add }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: enMessages.payroll.salaries.rowActions.edit.replace("{name}", "Ayesha Rahman"),
      }),
    ).not.toBeInTheDocument();
  });

  it("validates and creates a salary with cents conversion and invalidation", async () => {
    const user = userEvent.setup();
    const { invalidateSpy } = renderWithClient(<EmployeeSalariesDirectory currency="USD" />);
    await screen.findByText("Ayesha Rahman");

    await user.click(screen.getByRole("button", { name: enMessages.payroll.salaries.add }));
    const sheet = await screen.findByRole("dialog");
    expect(
      within(sheet).getByRole("heading", { name: enMessages.payroll.salaryForm.createTitle }),
    ).toBeInTheDocument();

    await user.click(
      within(sheet).getByRole("button", { name: enMessages.payroll.salaryForm.submitCreate }),
    );
    expect(
      await within(sheet).findByText(enMessages.payroll.validation.employeeRequired),
    ).toBeInTheDocument();
    expect(
      within(sheet).getByText(enMessages.payroll.validation.baseSalaryRequired),
    ).toBeInTheDocument();
    expect(
      within(sheet).getByText(enMessages.payroll.validation.effectiveFromRequired),
    ).toBeInTheDocument();
    expect(mockedUpsertEmployeeSalary).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(mockedGetEmployees).toHaveBeenCalledWith({
        page: 1,
        limit: 100,
        sortBy: "firstName",
        sortOrder: "asc",
      });
      expect(
        within(sheet).getByRole("combobox", {
          name: enMessages.payroll.salaryForm.employeeLabel,
        }),
      ).not.toBeDisabled();
    });
    await user.click(
      within(sheet).getByRole("combobox", { name: enMessages.payroll.salaryForm.employeeLabel }),
    );
    await user.click(
      await screen.findByRole("option", { name: "Ayesha Rahman (EMP-001)" }),
    );

    const baseInput = within(sheet).getByLabelText(
      new RegExp(enMessages.payroll.salaryForm.baseSalaryLabel),
    );
    fireEvent.change(baseInput, { target: { value: "0" } });
    fireEvent.change(
      within(sheet).getByLabelText(new RegExp(enMessages.payroll.salaryForm.currencyLabel)),
      { target: { value: "eur" } },
    );
    fireEvent.change(
      within(sheet).getByLabelText(new RegExp(enMessages.payroll.salaryForm.effectiveFromLabel)),
      { target: { value: "2026-03-01" } },
    );
    await user.click(
      within(sheet).getByRole("button", { name: enMessages.payroll.salaryForm.submitCreate }),
    );
    expect(
      await within(sheet).findByText(
        enMessages.payroll.validation.baseSalaryInvalid
          .replace("{min}", "0.01")
          .replace("{max}", "20000000.00"),
      ),
    ).toBeInTheDocument();

    fireEvent.change(baseInput, { target: { value: "4500.50" } });
    await user.click(
      within(sheet).getByRole("button", { name: enMessages.payroll.salaryForm.submitCreate }),
    );
    await waitFor(() => {
      expect(mockedUpsertEmployeeSalary).toHaveBeenCalledWith("emp-1", {
        baseSalaryCents: 450050,
        currency: "EUR",
        effectiveFrom: "2026-03-01",
        isActive: true,
      });
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.payroll.salariesAll,
      });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.payroll.salaryForm.saved);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("edits an existing salary with a locked employee field", async () => {
    const user = userEvent.setup();
    renderWithClient(<EmployeeSalariesDirectory currency="USD" />);
    await screen.findByText("Ayesha Rahman");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.payroll.salaries.rowActions.edit.replace("{name}", "Ayesha Rahman"),
      }),
    );
    const sheet = await screen.findByRole("dialog");
    expect(
      within(sheet).getByRole("heading", { name: enMessages.payroll.salaryForm.editTitle }),
    ).toBeInTheDocument();
    expect(
      within(sheet).getByText(enMessages.payroll.salaryForm.editLockedNotice),
    ).toBeInTheDocument();
    expect(
      within(sheet).getByRole("combobox", { name: enMessages.payroll.salaryForm.employeeLabel }),
    ).toBeDisabled();
    expect(
      within(sheet).getByRole("combobox", { name: enMessages.payroll.salaryForm.employeeLabel }),
    ).toHaveTextContent("Ayesha Rahman (EMP-001)");
    expect(mockedGetEmployees).not.toHaveBeenCalled();

    const baseInput = within(sheet).getByLabelText(
      new RegExp(enMessages.payroll.salaryForm.baseSalaryLabel),
    );
    expect(baseInput).toHaveValue("4500.00");
    expect(
      within(sheet).getByLabelText(new RegExp(enMessages.payroll.salaryForm.effectiveFromLabel)),
    ).toHaveValue("2026-01-01");
    fireEvent.change(baseInput, { target: { value: "5000" } });
    await user.click(
      within(sheet).getByRole("button", { name: enMessages.payroll.salaryForm.submitEdit }),
    );
    await waitFor(() => {
      expect(mockedUpsertEmployeeSalary).toHaveBeenCalledWith("emp-1", {
        baseSalaryCents: 500000,
        currency: "USD",
        effectiveFrom: "2026-01-01",
        isActive: true,
      });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.payroll.salaryForm.saved);
  });

  it("surfaces salary save errors inline", async () => {
    const user = userEvent.setup();
    mockedUpsertEmployeeSalary.mockRejectedValue(
      new ApiError({
        status: 404,
        code: "EMPLOYEE_NOT_FOUND",
        message: "Employee not found",
      }),
    );
    renderWithClient(<EmployeeSalariesDirectory currency="USD" />);
    await screen.findByText("Ayesha Rahman");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.payroll.salaries.rowActions.edit.replace("{name}", "Ayesha Rahman"),
      }),
    );
    const sheet = await screen.findByRole("dialog");
    await user.click(
      within(sheet).getByRole("button", { name: enMessages.payroll.salaryForm.submitEdit }),
    );
    expect(
      await within(sheet).findByText(enMessages.payroll.salaryForm.saveErrorTitle),
    ).toBeInTheDocument();
    expect(
      within(sheet).getByText(enMessages.payroll.errors.codes.EMPLOYEE_NOT_FOUND),
    ).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("shows salary load errors with retry", async () => {
    const user = userEvent.setup();
    mockedGetSalaries.mockRejectedValueOnce(new NetworkError());
    renderWithClient(<EmployeeSalariesDirectory currency="USD" />);
    expect(
      await screen.findByText(enMessages.payroll.salaries.errorTitle),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.payroll.errors.network)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: enMessages.common.retry }));
    expect(await screen.findByText("Ayesha Rahman")).toBeInTheDocument();
  });
});

describe("MyPayrollSection", () => {
  it("shows my salary and my payslips", async () => {
    renderWithClient(<MyPayrollSection />);
    expect(
      screen.getByRole("heading", { name: enMessages.payroll.my.salaryTitle }),
    ).toBeInTheDocument();
    const salaryHeading = await screen.findByRole("heading", {
      name: enMessages.payroll.my.salaryTitle,
    });
    const salarySection = salaryHeading.closest("section");
    expect(salarySection).not.toBeNull();
    expect(
      await within(salarySection!).findByText(formatCents(450000, "USD", "en")),
    ).toBeInTheDocument();
    expect(within(salarySection!).getByText(formatDateOnly("2026-01-01", "en"))).toBeInTheDocument();
    expect(within(salarySection!).getByText("USD")).toBeInTheDocument();
    expect(mockedGetMySalary).toHaveBeenCalledTimes(1);
    expect(mockedGetMyPayslips).toHaveBeenCalledWith({ page: 1, limit: 10 });

    const januaryRow = getTableRow(
      enMessages.payroll.my.payslipsCaption,
      formatMonthYear(currentYear, 1, "en"),
    );
    expect(
      within(januaryRow).getByText(formatMonthYear(currentYear, 1, "en")),
    ).toBeInTheDocument();
    expect(
      within(januaryRow).getByText(formatCents(500000, "USD", "en")),
    ).toBeInTheDocument();
    expect(
      within(januaryRow).getByText(formatCents(50000, "USD", "en")),
    ).toBeInTheDocument();
    expect(
      within(januaryRow).getByText(formatCents(450000, "USD", "en")),
    ).toBeInTheDocument();
    expect(within(januaryRow).getByText(enMessages.payroll.payslipStatus.PAID)).toBeInTheDocument();
    expect(
      within(januaryRow).getByText(formatDateOnly("2026-01-31T00:00:00.000Z", "en")),
    ).toBeInTheDocument();
    expect(
      within(januaryRow).getByText(formatDateOnly("2026-02-01T00:00:00.000Z", "en")),
    ).toBeInTheDocument();
  });

  it("opens own payslip details from the payslip table", async () => {
    const user = userEvent.setup();
    renderWithClient(<MyPayrollSection />);
    const period = formatMonthYear(currentYear, 1, "en");
    await screen.findByText(period);

    await user.click(
      screen.getByRole("button", {
        name: enMessages.payroll.my.viewPayslip.replace("{period}", period),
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
          .replace("{period}", period),
      ),
    ).toBeInTheDocument();
    expect(
      within(sheet).getAllByText(formatCents(450000, "USD", "en")).length,
    ).toBeGreaterThan(0);
    expect(
      within(sheet).getByText(enMessages.payroll.payslipDetail.breakdownEmptyTitle),
    ).toBeInTheDocument();
  });

  it("shows a friendly no-salary state for missing salary", async () => {
    mockedGetMySalary.mockRejectedValue(
      new ApiError({
        status: 404,
        code: "SALARY_NOT_FOUND",
        message: "Salary not found",
      }),
    );
    renderWithClient(<MyPayrollSection />);
    expect(
      await screen.findByText(enMessages.payroll.my.salaryEmptyTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.payroll.my.salaryEmptyDescription),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(enMessages.payroll.my.salaryErrorTitle),
    ).not.toBeInTheDocument();
    expect(await screen.findByText(formatMonthYear(currentYear, 1, "en"))).toBeInTheDocument();
  });

  it("shows the employee profile requirement state", async () => {
    mockedGetMySalary.mockRejectedValue(
      new ApiError({
        status: 400,
        code: "EMPLOYEE_PROFILE_REQUIRED",
        message: "Employee profile required",
      }),
    );
    renderWithClient(<MyPayrollSection />);
    expect(
      await screen.findByText(enMessages.payroll.my.salaryProfileTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.payroll.my.salaryProfileDescription),
    ).toBeInTheDocument();
  });

  it("shows salary errors and retries", async () => {
    const user = userEvent.setup();
    mockedGetMySalary.mockRejectedValueOnce(new NetworkError());
    renderWithClient(<MyPayrollSection />);
    expect(
      await screen.findByText(enMessages.payroll.my.salaryErrorTitle),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.payroll.errors.network)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: enMessages.common.retry }));
    const salarySection = screen
      .getByRole("heading", { name: enMessages.payroll.my.salaryTitle })
      .closest("section");
    expect(salarySection).not.toBeNull();
    expect(
      await within(salarySection!).findByText(formatCents(450000, "USD", "en")),
    ).toBeInTheDocument();
  });

  it("filters payslips by year and month, clears filters and paginates", async () => {
    const user = userEvent.setup();
    mockedGetMyPayslips.mockResolvedValue({
      data: payslipsFixture,
      meta: { page: 1, limit: 10, total: 25, totalPages: 3 },
    });
    renderWithClient(<MyPayrollSection />);
    await screen.findByText(formatMonthYear(currentYear, 1, "en"));

    await user.click(
      screen.getByRole("combobox", { name: enMessages.payroll.my.yearLabel }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: formatNumber(currentYear, "en", { useGrouping: false }),
      }),
    );
    await waitFor(() => {
      expect(mockedGetMyPayslips).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        year: currentYear,
      });
    });

    await user.click(
      screen.getByRole("combobox", { name: enMessages.payroll.my.monthLabel }),
    );
    await user.click(
      await screen.findByRole("option", { name: formatMonthShort(2, "en") }),
    );
    await waitFor(() => {
      expect(mockedGetMyPayslips).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        year: currentYear,
        month: 2,
      });
    });

    await user.click(
      screen.getByRole("button", {
        name: enMessages.common.pagination.goToPage.replace("{page}", "2"),
      }),
    );
    await waitFor(() => {
      expect(mockedGetMyPayslips).toHaveBeenLastCalledWith({
        page: 2,
        limit: 10,
        year: currentYear,
        month: 2,
      });
    });

    await user.click(
      screen.getByRole("button", { name: enMessages.payroll.my.clearFilters }),
    );
    await waitFor(() => {
      expect(
        screen.getByRole("combobox", { name: enMessages.payroll.my.yearLabel }),
      ).toHaveTextContent(enMessages.payroll.my.yearAll);
      expect(
        screen.getByRole("combobox", { name: enMessages.payroll.my.monthLabel }),
      ).toHaveTextContent(enMessages.payroll.my.monthAll);
    });
    expect(mockedGetMyPayslips).toHaveBeenCalledWith({ page: 1, limit: 10 });
  });

  it("shows empty and filtered no-match payslip states", async () => {
    const user = userEvent.setup();
    mockedGetMyPayslips.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });
    renderWithClient(<MyPayrollSection />);
    expect(
      await screen.findByText(enMessages.payroll.my.payslipsEmptyTitle),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("combobox", { name: enMessages.payroll.my.yearLabel }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: formatNumber(currentYear, "en", { useGrouping: false }),
      }),
    );
    expect(
      await screen.findByText(enMessages.payroll.my.payslipsNoMatchesTitle),
    ).toBeInTheDocument();
    await user.click(
      screen.getAllByRole("button", { name: enMessages.payroll.my.clearFilters })[0]!,
    );
    expect(
      await screen.findByText(enMessages.payroll.my.payslipsEmptyTitle),
    ).toBeInTheDocument();
  });

  it("shows payslip errors and retries", async () => {
    const user = userEvent.setup();
    mockedGetMyPayslips.mockRejectedValueOnce(new NetworkError());
    renderWithClient(<MyPayrollSection />);
    expect(
      await screen.findByText(enMessages.payroll.my.payslipsErrorTitle),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.payroll.errors.network)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: enMessages.common.retry }));
    expect(await screen.findByText(formatMonthYear(currentYear, 1, "en"))).toBeInTheDocument();
  });

  it("localizes my payroll in Bengali and Hindi", async () => {
    const compact = (value: string) => value.replace(/\s+/g, "");
    const bn = renderWithClient(<MyPayrollSection />, "bn");
    expect(
      await screen.findByRole("heading", { name: bnMessages.payroll.my.salaryTitle }),
    ).toBeInTheDocument();
    const bnSalarySection = screen
      .getByRole("heading", { name: bnMessages.payroll.my.salaryTitle })
      .closest("section");
    expect(bnSalarySection).not.toBeNull();
    expect(
      await within(bnSalarySection!).findByText(
        (content) => compact(content) === compact(formatCents(450000, "USD", "bn")),
      ),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(formatMonthYear(currentYear, 1, "bn")),
    ).toBeInTheDocument();
    bn.unmount();

    renderWithClient(<MyPayrollSection />, "hi");
    expect(
      await screen.findByRole("heading", { name: hiMessages.payroll.my.salaryTitle }),
    ).toBeInTheDocument();
    const hiSalarySection = screen
      .getByRole("heading", { name: hiMessages.payroll.my.salaryTitle })
      .closest("section");
    expect(hiSalarySection).not.toBeNull();
    expect(
      await within(hiSalarySection!).findByText(
        (content) => compact(content) === compact(formatCents(450000, "USD", "hi")),
      ),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(formatMonthYear(currentYear, 1, "hi")),
    ).toBeInTheDocument();
  });
});
