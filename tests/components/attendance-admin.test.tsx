import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { configure, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render";
import { AttendanceAdmin } from "@/features/attendance/attendance-admin";
import { AttendancePage } from "@/features/attendance/attendance-page";
import {
  ATTENDANCE_DEPARTMENT_OPTIONS_QUERY,
  ATTENDANCE_EMPLOYEE_OPTIONS_QUERY,
  ATTENDANCE_SHIFT_OPTIONS_QUERY,
  combineDateAndTimeToIso,
} from "@/features/attendance/attendance-admin-utils";
import type { Locale } from "@/i18n/routing";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import {
  deleteAttendanceRecord,
  getAttendance,
  getAttendanceAnalytics,
  getAttendanceSummary,
  markAttendance,
  updateAttendanceRecord,
} from "@/lib/api/attendance";
import { getDepartments } from "@/lib/api/departments";
import { getEmployees } from "@/lib/api/employees";
import { ApiError, NetworkError } from "@/lib/api/errors";
import { getShifts } from "@/lib/api/shifts-holidays";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import {
  formatDateOnly,
  formatMinutes,
  formatNumber,
  formatRate,
  formatTime,
  startOfMonthInputValue,
  toDateInputValue,
} from "@/lib/utils/format";
import type {
  AttendanceAnalytics,
  AttendanceRecord,
  AttendanceSummary,
  AttendanceTotals,
  Department,
  Employee,
  Shift,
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

vi.mock("@/lib/api/attendance", () => ({
  getMyAttendance: vi.fn(),
  checkIn: vi.fn(),
  checkOut: vi.fn(),
  getAttendance: vi.fn(),
  getAttendanceSummary: vi.fn(),
  getAttendanceAnalytics: vi.fn(),
  markAttendance: vi.fn(),
  updateAttendanceRecord: vi.fn(),
  deleteAttendanceRecord: vi.fn(),
}));

vi.mock("@/lib/api/departments", () => ({
  getDepartments: vi.fn(),
}));

vi.mock("@/lib/api/employees", () => ({
  getEmployees: vi.fn(),
}));

vi.mock("@/lib/api/shifts-holidays", () => ({
  getShifts: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

const mockedGetAttendance = vi.mocked(getAttendance);
const mockedGetAttendanceSummary = vi.mocked(getAttendanceSummary);
const mockedGetAttendanceAnalytics = vi.mocked(getAttendanceAnalytics);
const mockedMarkAttendance = vi.mocked(markAttendance);
const mockedUpdateAttendanceRecord = vi.mocked(updateAttendanceRecord);
const mockedDeleteAttendanceRecord = vi.mocked(deleteAttendanceRecord);
const mockedGetDepartments = vi.mocked(getDepartments);
const mockedGetEmployees = vi.mocked(getEmployees);
const mockedGetShifts = vi.mocked(getShifts);

const ALL_PERMISSIONS = [
  PERMISSIONS.ATTENDANCE_READ,
  PERMISSIONS.ATTENDANCE_MANAGE,
  PERMISSIONS.DEPARTMENT_READ,
  PERMISSIONS.EMPLOYEE_READ,
  PERMISSIONS.SHIFT_READ,
  PERMISSIONS.ANALYTICS_ADVANCED,
];

const departmentsFixture: Department[] = [
  {
    id: "dep-1",
    name: "Engineering",
    description: "Builds the product",
    managerId: null,
    manager: null,
    employeeCount: 12,
    createdAt: "2024-01-01T00:00:00.000Z",
    updatedAt: "2026-01-10T10:00:00.000Z",
  },
  {
    id: "dep-2",
    name: "People Operations",
    description: null,
    managerId: null,
    manager: null,
    employeeCount: 4,
    createdAt: "2024-02-01T00:00:00.000Z",
    updatedAt: "2026-01-11T10:00:00.000Z",
  },
];

function makeEmployee(overrides: Partial<Employee> = {}): Employee {
  return {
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
    department: { id: "dep-1", name: "Engineering" },
    designationId: null,
    designation: null,
    managerId: null,
    manager: null,
    shiftId: "shift-1",
    shift: {
      id: "shift-1",
      name: "Morning Shift",
      startTime: "09:00",
      endTime: "17:30",
    },
    userId: null,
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
    ...overrides,
  };
}

const employeesFixture: Employee[] = [
  makeEmployee(),
  makeEmployee({
    id: "emp-2",
    employeeCode: "EMP-002",
    firstName: "Rahim",
    lastName: "Uddin",
    fullName: "Rahim Uddin",
    email: null,
    departmentId: "dep-2",
    department: { id: "dep-2", name: "People Operations" },
    shiftId: null,
    shift: null,
  }),
];

const shiftsFixture: Shift[] = [
  {
    id: "shift-1",
    name: "Morning Shift",
    startTime: "09:00",
    endTime: "17:30",
    breakMinutes: 30,
    graceMinutes: 5,
    workingDays: [1, 2, 3, 4, 5],
    isActive: true,
    employeeCount: 3,
    createdAt: "2024-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
];

function makeOverview(features: SubscriptionOverview["features"]): SubscriptionOverview {
  return {
    organizationId: "org-1",
    plan: {
      id: "plan-paid",
      code: "PROFESSIONAL",
      name: "Professional",
      description: "Professional plan",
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

const presentRecord: AttendanceRecord = {
  id: "att-1",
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
  date: "2026-01-12",
  shiftId: "shift-1",
  shift: {
    id: "shift-1",
    name: "Morning Shift",
    startTime: "09:00",
    endTime: "17:30",
  },
  checkInAt: new Date(2026, 0, 12, 9, 0).toISOString(),
  checkOutAt: new Date(2026, 0, 12, 17, 30).toISOString(),
  status: "PRESENT",
  workedMinutes: 480,
  lateMinutes: 0,
  notes: "Original note",
  markedByUserId: "user-1",
  markedBy: { id: "user-1", name: "Ayesha Rahman", email: "ayesha@example.com" },
  createdAt: "2026-01-12T09:00:00.000Z",
  updatedAt: "2026-01-12T17:30:00.000Z",
};

const lateRecord: AttendanceRecord = {
  id: "att-2",
  employeeId: "emp-2",
  employee: {
    id: "emp-2",
    employeeCode: "EMP-002",
    firstName: "Rahim",
    lastName: "Uddin",
    fullName: "Rahim Uddin",
    departmentId: null,
    department: null,
  },
  date: "2026-01-10",
  shiftId: null,
  shift: null,
  checkInAt: new Date(2026, 0, 10, 9, 20).toISOString(),
  checkOutAt: new Date(2026, 0, 10, 17, 50).toISOString(),
  status: "LATE",
  workedMinutes: 450,
  lateMinutes: 20,
  notes: null,
  markedByUserId: null,
  markedBy: null,
  createdAt: "2026-01-10T09:20:00.000Z",
  updatedAt: "2026-01-10T17:50:00.000Z",
};

function makeTotals(overrides: Partial<AttendanceTotals> = {}): AttendanceTotals {
  return {
    records: 4,
    scheduledRecords: 4,
    present: 2,
    absent: 1,
    late: 1,
    halfDay: 0,
    onLeave: 0,
    holiday: 0,
    workedMinutes: 540,
    lateMinutes: 15,
    attendanceRate: 75,
    absenceRate: 25,
    punctualityRate: 50,
    ...overrides,
  };
}

function makeSummary(
  overrides: Partial<AttendanceSummary["totals"]> = {},
): AttendanceSummary {
  return {
    from: "2026-01-01",
    to: "2026-01-31",
    totals: {
      records: 4,
      present: 2,
      absent: 1,
      late: 1,
      halfDay: 0,
      onLeave: 0,
      holiday: 0,
      workedMinutes: 540,
      lateMinutes: 15,
      employees: 2,
      ...overrides,
    },
    byEmployee: [],
  };
}

const analyticsFixture: AttendanceAnalytics = {
  from: "2026-01-01",
  to: "2026-01-31",
  totals: makeTotals(),
  byDepartment: [],
  byDay: [
    { date: "2026-01-12", ...makeTotals({ attendanceRate: 100, present: 2, late: 0, absent: 0 }) },
    { date: "2026-01-13", ...makeTotals({ attendanceRate: 50, present: 1, late: 1, absent: 0 }) },
  ],
};

const defaultFrom = startOfMonthInputValue();
const defaultTo = toDateInputValue();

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

function getSummaryRegion(name: string = enMessages.attendance.summary.title): HTMLElement {
  return screen.getByRole("region", { name });
}

function getDirectoryRegion(
  name: string = enMessages.attendance.directory.title,
): HTMLElement {
  return screen.getByRole("region", { name });
}

function expectSummaryCard(label: string, value: string) {
  const labelEl = within(getSummaryRegion()).getByText(label);
  const card = labelEl.parentElement;
  if (!card) {
    throw new Error(`No card container found for ${label}`);
  }
  expect(within(card).getByText(value)).toBeInTheDocument();
}

function getRecordRow(employeeName: string, locale: Locale = "en"): HTMLElement {
  const regionName =
    locale === "en"
      ? enMessages.attendance.directory.title
      : locale === "bn"
        ? bnMessages.attendance.directory.title
        : hiMessages.attendance.directory.title;
  const table = within(getDirectoryRegion(regionName)).getByRole("table", {
    name:
      locale === "en"
        ? enMessages.attendance.directory.caption
        : locale === "bn"
          ? bnMessages.attendance.directory.caption
          : hiMessages.attendance.directory.caption,
  });
  const cell = within(table).getByText(employeeName);
  const row = cell.closest("tr");
  if (!row) {
    throw new Error(`No table row found for ${employeeName}`);
  }
  return row;
}

beforeEach(() => {
  vi.clearAllMocks();
  mockedGetAttendance.mockReset();
  mockedGetAttendanceSummary.mockReset();
  mockedGetAttendanceAnalytics.mockReset();
  mockedMarkAttendance.mockReset();
  mockedUpdateAttendanceRecord.mockReset();
  mockedDeleteAttendanceRecord.mockReset();
  mockedGetDepartments.mockReset();
  mockedGetEmployees.mockReset();
  mockedGetShifts.mockReset();

  authState.permissions = [...ALL_PERMISSIONS];
  subscriptionState.overview = makeOverview(["attendance", "advanced_analytics"]);
  subscriptionState.isLoading = false;

  mockedGetAttendance.mockResolvedValue({
    data: [presentRecord, lateRecord],
    meta: { page: 1, limit: 10, total: 2, totalPages: 1 },
  });
  mockedGetAttendanceSummary.mockImplementation(async (query) => ({
    ...makeSummary(),
    from: query?.from ?? defaultFrom,
    to: query?.to ?? defaultTo,
  }));
  mockedGetAttendanceAnalytics.mockResolvedValue(analyticsFixture);
  mockedGetDepartments.mockResolvedValue({
    data: departmentsFixture,
    meta: { page: 1, limit: 100, total: 2, totalPages: 1 },
  });
  mockedGetEmployees.mockResolvedValue({
    data: employeesFixture,
    meta: { page: 1, limit: 100, total: 2, totalPages: 1 },
  });
  mockedGetShifts.mockResolvedValue({
    data: shiftsFixture,
    meta: { page: 1, limit: 100, total: 1, totalPages: 1 },
  });
});

describe("AttendancePage role routing", () => {
  it("renders the admin experience for attendance readers and self-service for employees", async () => {
    authState.permissions = [PERMISSIONS.ATTENDANCE_READ];
    const adminView = renderWithClient(<AttendancePage />);
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: enMessages.attendance.admin.header.title,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: enMessages.attendance.directory.title }),
    ).toBeInTheDocument();
    adminView.unmount();

    authState.permissions = [PERMISSIONS.ATTENDANCE_SELF];
    renderWithClient(<AttendancePage />);
    expect(
      await screen.findByRole("region", { name: enMessages.attendance.self.today.title }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: enMessages.attendance.directory.title }),
    ).not.toBeInTheDocument();
  });
});

describe("AttendanceAdmin", () => {
  it("renders summary KPIs, live records and advanced attendance insights", async () => {
    renderWithClient(<AttendanceAdmin />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: enMessages.attendance.admin.header.title,
      }),
    ).toBeInTheDocument();
    expect(mockedGetAttendance).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      sortOrder: "desc",
    });
    expect(mockedGetDepartments).toHaveBeenCalledWith({
      ...ATTENDANCE_DEPARTMENT_OPTIONS_QUERY,
    });
    expect(mockedGetEmployees).toHaveBeenCalledWith({
      ...ATTENDANCE_EMPLOYEE_OPTIONS_QUERY,
    });
    expect(mockedGetShifts).toHaveBeenCalledWith({
      ...ATTENDANCE_SHIFT_OPTIONS_QUERY,
    });
    expect(mockedGetAttendanceSummary).toHaveBeenCalledWith({
      from: defaultFrom,
      to: defaultTo,
    });

    const summaryRegion = getSummaryRegion();
    await within(summaryRegion).findByText(enMessages.attendance.summary.cards.records);
    expect(
      within(summaryRegion).getByText(
        enMessages.attendance.summary.description
          .replace("{from}", formatDateOnly(defaultFrom, "en"))
          .replace("{to}", formatDateOnly(defaultTo, "en")),
      ),
    ).toBeInTheDocument();
    expectSummaryCard(enMessages.attendance.summary.cards.records, formatNumber(4, "en"));
    expectSummaryCard(enMessages.attendance.summary.cards.employees, formatNumber(2, "en"));
    expectSummaryCard(enMessages.attendance.summary.cards.present, formatNumber(2, "en"));
    expectSummaryCard(enMessages.attendance.summary.cards.absent, formatNumber(1, "en"));
    expectSummaryCard(enMessages.attendance.summary.cards.late, formatNumber(1, "en"));
    expectSummaryCard(enMessages.attendance.summary.cards.worked, formatMinutes(540));
    expectSummaryCard(enMessages.attendance.summary.cards.lateTime, formatMinutes(15));

    const directoryRegion = getDirectoryRegion();
    const table = await within(directoryRegion).findByRole("table", {
      name: enMessages.attendance.directory.caption,
    });
    expect(table).toBeInTheDocument();

    const presentRow = getRecordRow("Ayesha Rahman");
    expect(within(presentRow).getByText(/Engineering/)).toBeInTheDocument();
    expect(within(presentRow).getByText(formatDateOnly("2026-01-12", "en"))).toBeInTheDocument();
    expect(within(presentRow).getByText(enMessages.attendance.status.present)).toBeInTheDocument();
    expect(within(presentRow).getByText(formatTime(presentRecord.checkInAt, "en"))).toBeInTheDocument();
    expect(within(presentRow).getByText(formatTime(presentRecord.checkOutAt, "en"))).toBeInTheDocument();
    expect(within(presentRow).getByText(formatMinutes(480))).toBeInTheDocument();
    expect(within(presentRow).getByText(enMessages.attendance.directory.onTime)).toBeInTheDocument();
    expect(
      within(presentRow).getByRole("button", {
        name: enMessages.attendance.directory.rowActions.edit
          .replace("{name}", "Ayesha Rahman")
          .replace("{date}", formatDateOnly("2026-01-12", "en")),
      }),
    ).toBeInTheDocument();

    const lateRow = getRecordRow("Rahim Uddin");
    expect(
      within(lateRow).getByText(
        new RegExp(enMessages.attendance.directory.departmentFallback),
      ),
    ).toBeInTheDocument();
    expect(within(lateRow).getByText(enMessages.attendance.status.late)).toBeInTheDocument();
    expect(within(lateRow).getByText(formatMinutes(20))).toBeInTheDocument();

    expect(mockedGetAttendanceAnalytics).toHaveBeenCalledWith({
      from: defaultFrom,
      to: defaultTo,
    });
    expect(
      await screen.findByRole("img", {
        name: enMessages.attendance.insights.trendSummary
          .replace("{rate}", formatRate(75, "en"))
          .replace("{present}", formatNumber(2, "en"))
          .replace("{late}", formatNumber(1, "en"))
          .replace("{absent}", formatNumber(1, "en")),
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", {
        name: enMessages.attendance.insights.heatmapCellLabel
          .replace("{date}", formatDateOnly("2026-01-12", "en"))
          .replace("{rate}", formatRate(100, "en")),
      }),
    ).toBeInTheDocument();
  });

  it("blocks access, shows the loading skeleton and gates the attendance feature", async () => {
    authState.permissions = [];
    const noAccess = renderWithClient(<AttendanceAdmin />);
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: enMessages.attendance.access.adminTitle,
      }),
    ).toBeInTheDocument();
    expect(mockedGetAttendance).not.toHaveBeenCalled();
    noAccess.unmount();

    authState.permissions = [...ALL_PERMISSIONS];
    subscriptionState.overview = null;
    subscriptionState.isLoading = true;
    const loading = renderWithClient(<AttendanceAdmin />);
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.getByText(enMessages.attendance.admin.loading)).toBeInTheDocument();
    expect(mockedGetAttendance).not.toHaveBeenCalled();
    loading.unmount();

    subscriptionState.overview = makeOverview([]);
    subscriptionState.isLoading = false;
    renderWithClient(<AttendanceAdmin />);
    expect(
      screen.getByRole("heading", { name: enMessages.attendance.access.featureTitle }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.attendance.access.featureDescription),
    ).toBeInTheDocument();
    expect(mockedGetAttendance).not.toHaveBeenCalled();
    expect(mockedGetAttendanceSummary).not.toHaveBeenCalled();
  });

  it("maps API forbidden and feature errors to admin access and upgrade states", async () => {
    mockedGetAttendance.mockRejectedValueOnce(
      new ApiError({ status: 403, code: "FORBIDDEN", message: "Forbidden" }),
    );
    const first = renderWithClient(<AttendanceAdmin />);
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: enMessages.attendance.access.adminTitle,
      }),
    ).toBeInTheDocument();
    first.unmount();

    mockedGetAttendance.mockRejectedValueOnce(
      new ApiError({
        status: 403,
        code: "FEATURE_NOT_AVAILABLE",
        message: "Feature not available",
      }),
    );
    renderWithClient(<AttendanceAdmin />);
    expect(
      await screen.findByRole("heading", {
        name: enMessages.attendance.access.featureTitle,
      }),
    ).toBeInTheDocument();
  });

  it("validates the summary range, applies department filters and clears defaults", async () => {
    const user = userEvent.setup();
    renderWithClient(<AttendanceAdmin />);
    const summaryRegion = getSummaryRegion();
    await within(summaryRegion).findByText(enMessages.attendance.summary.cards.records);

    const fromInput = within(summaryRegion).getByLabelText(
      enMessages.attendance.summary.fromLabel,
    );
    const toInput = within(summaryRegion).getByLabelText(enMessages.attendance.summary.toLabel);
    const apply = within(summaryRegion).getByRole("button", {
      name: enMessages.attendance.summary.apply,
    });

    fireEvent.change(fromInput, { target: { value: "2026-02-01" } });
    fireEvent.change(toInput, { target: { value: "2026-01-01" } });
    await user.click(apply);
    expect(
      await within(summaryRegion).findByText(enMessages.attendance.validation.fromAfterTo),
    ).toBeInTheDocument();
    expect(mockedGetAttendanceSummary).toHaveBeenCalledTimes(1);

    fireEvent.change(fromInput, { target: { value: "2025-01-01" } });
    fireEvent.change(toInput, { target: { value: "2026-01-03" } });
    await user.click(apply);
    expect(
      await within(summaryRegion).findByText(
        enMessages.attendance.validation.rangeTooLong.replace("{days}", "366"),
      ),
    ).toBeInTheDocument();
    expect(mockedGetAttendanceSummary).toHaveBeenCalledTimes(1);

    fireEvent.change(fromInput, { target: { value: "2026-01-01" } });
    fireEvent.change(toInput, { target: { value: "2026-01-31" } });
    await user.click(
      within(summaryRegion).getByRole("combobox", {
        name: enMessages.attendance.summary.departmentLabel,
      }),
    );
    await user.click(await screen.findByRole("option", { name: "Engineering" }));
    await user.click(apply);

    await waitFor(() => {
      expect(mockedGetAttendanceSummary).toHaveBeenLastCalledWith({
        from: "2026-01-01",
        to: "2026-01-31",
        departmentId: "dep-1",
      });
      expect(mockedGetAttendanceAnalytics).toHaveBeenLastCalledWith({
        from: "2026-01-01",
        to: "2026-01-31",
        departmentId: "dep-1",
      });
    });

    await user.click(
      within(summaryRegion).getByRole("button", {
        name: enMessages.attendance.summary.clear,
      }),
    );
    await waitFor(() => {
      expect(fromInput).toHaveValue(defaultFrom);
      expect(toInput).toHaveValue(defaultTo);
    });
    expect(
      within(summaryRegion).getByText(
        enMessages.attendance.summary.description
          .replace("{from}", formatDateOnly(defaultFrom, "en"))
          .replace("{to}", formatDateOnly(defaultTo, "en")),
      ),
    ).toBeInTheDocument();
  });

  it("shows summary errors and retries into the empty state", async () => {
    const user = userEvent.setup();
    mockedGetAttendanceSummary
      .mockRejectedValueOnce(new NetworkError())
      .mockImplementationOnce(async (query) => ({
        ...makeSummary({ records: 0, present: 0, absent: 0, late: 0, employees: 0 }),
        from: query?.from ?? defaultFrom,
        to: query?.to ?? defaultTo,
      }));
    renderWithClient(<AttendanceAdmin />);

    expect(
      await within(getSummaryRegion()).findByText(enMessages.attendance.summary.errorTitle),
    ).toBeInTheDocument();
    expect(
      within(getSummaryRegion()).getByText(enMessages.attendance.errors.network),
    ).toBeInTheDocument();

    await user.click(
      within(getSummaryRegion()).getByRole("button", { name: enMessages.common.retry }),
    );
    expect(
      await within(getSummaryRegion()).findByText(enMessages.attendance.summary.emptyTitle),
    ).toBeInTheDocument();
    expect(
      within(getSummaryRegion()).getByText(enMessages.attendance.summary.emptyDescription),
    ).toBeInTheDocument();
  });

  it("filters and paginates attendance records with server queries", async () => {
    const user = userEvent.setup();
    mockedGetAttendance.mockImplementation(async (query) => ({
      data: [presentRecord, lateRecord],
      meta: {
        page: query?.page ?? 1,
        limit: 10,
        total: 25,
        totalPages: 3,
      },
    }));
    renderWithClient(<AttendanceAdmin />);
    const directoryRegion = getDirectoryRegion();
    await within(directoryRegion).findByText("Ayesha Rahman");

    await user.click(
      within(directoryRegion).getByRole("button", {
        name: enMessages.common.pagination.goToPage.replace("{page}", "2"),
      }),
    );
    await waitFor(() => {
      expect(mockedGetAttendance).toHaveBeenLastCalledWith({
        page: 2,
        limit: 10,
        sortOrder: "desc",
      });
    });

    await user.click(
      within(directoryRegion).getByRole("combobox", {
        name: enMessages.attendance.directory.dateModeLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.attendance.directory.dateMode.date,
      }),
    );
    const dateInput = within(directoryRegion).getByLabelText(
      enMessages.attendance.directory.dateLabel,
    );
    const callsBeforeInvalid = mockedGetAttendance.mock.calls.length;
    await user.click(
      within(directoryRegion).getByRole("button", {
        name: enMessages.attendance.directory.apply,
      }),
    );
    expect(
      await within(directoryRegion).findByText(enMessages.attendance.validation.dateRequired),
    ).toBeInTheDocument();
    expect(mockedGetAttendance.mock.calls.length).toBe(callsBeforeInvalid);

    fireEvent.change(dateInput, { target: { value: "2026-01-12" } });
    await user.click(
      within(directoryRegion).getByRole("combobox", {
        name: enMessages.attendance.directory.statusLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", { name: enMessages.attendance.status.late }),
    );
    await user.click(
      within(directoryRegion).getByRole("combobox", {
        name: enMessages.attendance.directory.sortOrderLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.attendance.directory.order.ascending,
      }),
    );
    await user.click(
      within(directoryRegion).getByRole("button", {
        name: enMessages.attendance.directory.apply,
      }),
    );

    await waitFor(() => {
      expect(mockedGetAttendance).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        sortOrder: "asc",
        date: "2026-01-12",
        status: "LATE",
      });
    });

    await user.click(
      within(directoryRegion).getByRole("button", {
        name: enMessages.attendance.directory.clearFilters,
      }),
    );
    await waitFor(() => {
      expect(dateInput).not.toBeInTheDocument();
    });
    expect(
      within(directoryRegion).getByRole("combobox", {
        name: enMessages.attendance.directory.dateModeLabel,
      }),
    ).toHaveTextContent(enMessages.attendance.directory.dateMode.all);
    expect(
      within(directoryRegion).getByRole("combobox", {
        name: enMessages.attendance.directory.statusLabel,
      }),
    ).toHaveTextContent(enMessages.attendance.directory.allStatuses);
    expect(
      within(directoryRegion).getByRole("combobox", {
        name: enMessages.attendance.directory.sortOrderLabel,
      }),
    ).toHaveTextContent(enMessages.attendance.directory.order.descending);
  });

  it("validates range filters and includes department and employee filters", async () => {
    const user = userEvent.setup();
    renderWithClient(<AttendanceAdmin />);
    const directoryRegion = getDirectoryRegion();
    await within(directoryRegion).findByText("Ayesha Rahman");

    await user.click(
      within(directoryRegion).getByRole("combobox", {
        name: enMessages.attendance.directory.dateModeLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.attendance.directory.dateMode.range,
      }),
    );
    const fromInput = within(directoryRegion).getByLabelText(
      enMessages.attendance.directory.fromLabel,
    );
    const toInput = within(directoryRegion).getByLabelText(
      enMessages.attendance.directory.toLabel,
    );
    fireEvent.change(fromInput, { target: { value: "2026-02-01" } });
    fireEvent.change(toInput, { target: { value: "2026-01-01" } });
    await user.click(
      within(directoryRegion).getByRole("button", {
        name: enMessages.attendance.directory.apply,
      }),
    );
    expect(
      await within(directoryRegion).findByText(enMessages.attendance.validation.fromAfterTo),
    ).toBeInTheDocument();

    fireEvent.change(fromInput, { target: { value: "2026-01-01" } });
    fireEvent.change(toInput, { target: { value: "2026-01-31" } });
    await user.click(
      within(directoryRegion).getByRole("combobox", {
        name: enMessages.attendance.directory.departmentLabel,
      }),
    );
    await user.click(await screen.findByRole("option", { name: "Engineering" }));
    await user.click(
      within(directoryRegion).getByRole("combobox", {
        name: enMessages.attendance.directory.employeeLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", { name: "Ayesha Rahman (EMP-001)" }),
    );
    await user.click(
      within(directoryRegion).getByRole("button", {
        name: enMessages.attendance.directory.apply,
      }),
    );

    await waitFor(() => {
      expect(mockedGetAttendance).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        sortOrder: "desc",
        from: "2026-01-01",
        to: "2026-01-31",
        departmentId: "dep-1",
        employeeId: "emp-1",
      });
    });
  });

  it("shows empty and no-match record states and clears filters", async () => {
    const user = userEvent.setup();
    mockedGetAttendance.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });
    renderWithClient(<AttendanceAdmin />);
    const directoryRegion = getDirectoryRegion();
    expect(
      await within(directoryRegion).findByText(enMessages.attendance.directory.emptyTitle),
    ).toBeInTheDocument();
    expect(
      within(directoryRegion).getByText(enMessages.attendance.directory.emptyDescription),
    ).toBeInTheDocument();

    await user.click(
      within(directoryRegion).getByRole("combobox", {
        name: enMessages.attendance.directory.dateModeLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.attendance.directory.dateMode.date,
      }),
    );
    fireEvent.change(
      within(directoryRegion).getByLabelText(enMessages.attendance.directory.dateLabel),
      { target: { value: "2026-01-12" } },
    );
    await user.click(
      within(directoryRegion).getByRole("button", {
        name: enMessages.attendance.directory.apply,
      }),
    );
    expect(
      await within(directoryRegion).findByText(enMessages.attendance.directory.noMatchesTitle),
    ).toBeInTheDocument();
    expect(
      within(directoryRegion).getByText(enMessages.attendance.directory.noMatchesDescription),
    ).toBeInTheDocument();

    const clearButtons = within(directoryRegion).getAllByRole("button", {
      name: enMessages.attendance.directory.clearFilters,
    });
    await user.click(clearButtons[clearButtons.length - 1]!);
    expect(
      await within(directoryRegion).findByText(enMessages.attendance.directory.emptyTitle),
    ).toBeInTheDocument();
  });

  it("shows record load errors and retries", async () => {
    const user = userEvent.setup();
    mockedGetAttendance.mockRejectedValueOnce(new NetworkError());
    renderWithClient(<AttendanceAdmin />);
    const directoryRegion = getDirectoryRegion();

    expect(
      await within(directoryRegion).findByText(enMessages.attendance.directory.errorTitle),
    ).toBeInTheDocument();
    expect(
      within(directoryRegion).getByText(enMessages.attendance.errors.network),
    ).toBeInTheDocument();

    await user.click(
      within(directoryRegion).getByRole("button", { name: enMessages.common.retry }),
    );
    expect(await within(directoryRegion).findByText("Ayesha Rahman")).toBeInTheDocument();
  });

  it("hides manage controls and loads only permitted options without attendance:manage", async () => {
    authState.permissions = [PERMISSIONS.ATTENDANCE_READ];
    renderWithClient(<AttendanceAdmin />);
    const directoryRegion = getDirectoryRegion();
    await within(directoryRegion).findByText("Ayesha Rahman");

    expect(
      within(directoryRegion).queryByRole("button", {
        name: enMessages.attendance.directory.add,
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: enMessages.attendance.directory.add }),
    ).not.toBeInTheDocument();
    expect(
      within(directoryRegion).queryByRole("button", {
        name: enMessages.attendance.directory.rowActions.edit
          .replace("{name}", "Ayesha Rahman")
          .replace("{date}", formatDateOnly("2026-01-12", "en")),
      }),
    ).not.toBeInTheDocument();
    expect(mockedGetDepartments).not.toHaveBeenCalled();
    expect(mockedGetEmployees).not.toHaveBeenCalled();
    expect(mockedGetShifts).not.toHaveBeenCalled();
  });

  it("marks attendance manually, validates fields and invalidates queries", async () => {
    const user = userEvent.setup();
    const created: AttendanceRecord = {
      ...presentRecord,
      id: "att-new",
      date: "2026-01-15",
      notes: "Manual entry",
    };
    mockedMarkAttendance.mockResolvedValue(created);
    const { invalidateSpy } = renderWithClient(<AttendanceAdmin />);
    await within(getDirectoryRegion()).findByText("Ayesha Rahman");

    await user.click(
      screen.getByRole("button", { name: enMessages.attendance.directory.add }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: enMessages.attendance.form.createTitle }),
    ).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole("button", { name: enMessages.attendance.form.submitCreate }),
    );
    expect(
      await within(dialog).findByText(enMessages.attendance.validation.employeeRequired),
    ).toBeInTheDocument();
    expect(mockedMarkAttendance).not.toHaveBeenCalled();

    await user.click(
      within(dialog).getByRole("combobox", { name: enMessages.attendance.form.employeeLabel }),
    );
    await user.click(
      await screen.findByRole("option", { name: "Ayesha Rahman (EMP-001)" }),
    );
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.attendance.form.dateLabel)),
      { target: { value: "2026-01-15" } },
    );
    await user.click(
      within(dialog).getByRole("combobox", { name: enMessages.attendance.form.shiftLabel }),
    );
    await user.click(await screen.findByRole("option", { name: "Morning Shift" }));
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.attendance.form.checkInLabel)),
      { target: { value: "09:05" } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.attendance.form.checkOutLabel)),
      { target: { value: "17:35" } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.attendance.form.notesLabel)),
      { target: { value: "Manual entry" } },
    );
    await user.click(
      within(dialog).getByRole("button", { name: enMessages.attendance.form.submitCreate }),
    );

    await waitFor(() => {
      expect(mockedMarkAttendance).toHaveBeenCalledWith({
        employeeId: "emp-1",
        date: "2026-01-15",
        status: "PRESENT",
        checkInAt: combineDateAndTimeToIso("2026-01-15", "09:05"),
        checkOutAt: combineDateAndTimeToIso("2026-01-15", "17:35"),
        shiftId: "shift-1",
        notes: "Manual entry",
      });
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.attendance.all });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.analytics.attendanceAll,
      });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.analytics.dashboard });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.attendance.form.created);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("clears times for non-working statuses and surfaces save errors inline", async () => {
    const user = userEvent.setup();
    mockedMarkAttendance.mockRejectedValue(
      new ApiError({
        status: 404,
        code: "EMPLOYEE_NOT_FOUND",
        message: "Employee not found",
      }),
    );
    renderWithClient(<AttendanceAdmin />);
    await within(getDirectoryRegion()).findByText("Ayesha Rahman");

    await user.click(
      screen.getByRole("button", { name: enMessages.attendance.directory.add }),
    );
    const dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("combobox", { name: enMessages.attendance.form.employeeLabel }),
    );
    await user.click(
      await screen.findByRole("option", { name: "Ayesha Rahman (EMP-001)" }),
    );
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.attendance.form.dateLabel)),
      { target: { value: "2026-01-16" } },
    );
    await user.click(
      within(dialog).getByRole("combobox", { name: enMessages.attendance.form.statusLabel }),
    );
    await user.click(
      await screen.findByRole("option", { name: enMessages.attendance.status.absent }),
    );
    expect(
      within(dialog).getByText(enMessages.attendance.form.nonWorkingHint),
    ).toBeInTheDocument();
    expect(
      within(dialog).queryByLabelText(new RegExp(enMessages.attendance.form.checkInLabel)),
    ).not.toBeInTheDocument();

    await user.click(
      within(dialog).getByRole("button", { name: enMessages.attendance.form.submitCreate }),
    );
    await waitFor(() => {
      expect(mockedMarkAttendance).toHaveBeenCalledWith({
        employeeId: "emp-1",
        date: "2026-01-16",
        status: "ABSENT",
        checkInAt: null,
        checkOutAt: null,
        shiftId: null,
        notes: null,
      });
    });
    expect(
      await within(dialog).findByText(enMessages.attendance.form.saveErrorTitle),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(enMessages.attendance.errors.codes.EMPLOYEE_NOT_FOUND),
    ).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("edits an attendance record with prefilled values", async () => {
    const user = userEvent.setup();
    const updated: AttendanceRecord = {
      ...presentRecord,
      status: "LATE",
      notes: "Updated note",
    };
    mockedUpdateAttendanceRecord.mockResolvedValue(updated);
    const { invalidateSpy } = renderWithClient(<AttendanceAdmin />);
    await within(getDirectoryRegion()).findByText("Ayesha Rahman");

    await user.click(
      within(getDirectoryRegion()).getByRole("button", {
        name: enMessages.attendance.directory.rowActions.edit
          .replace("{name}", "Ayesha Rahman")
          .replace("{date}", formatDateOnly("2026-01-12", "en")),
      }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: enMessages.attendance.form.editTitle }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        enMessages.attendance.form.editDescription
          .replace("{name}", "Ayesha Rahman")
          .replace("{date}", formatDateOnly("2026-01-12", "en")),
      ),
    ).toBeInTheDocument();
    expect(
      within(dialog).queryByRole("combobox", { name: enMessages.attendance.form.employeeLabel }),
    ).not.toBeInTheDocument();
    const checkInInput = within(dialog).getByLabelText(
      new RegExp(enMessages.attendance.form.checkInLabel),
    );
    const checkOutInput = within(dialog).getByLabelText(
      new RegExp(enMessages.attendance.form.checkOutLabel),
    );
    expect(checkInInput).toHaveValue("09:00");
    expect(checkOutInput).toHaveValue("17:30");

    await user.click(
      within(dialog).getByRole("combobox", { name: enMessages.attendance.form.statusLabel }),
    );
    await user.click(
      await screen.findByRole("option", { name: enMessages.attendance.status.late }),
    );
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.attendance.form.notesLabel)),
      { target: { value: "Updated note" } },
    );
    await user.click(
      within(dialog).getByRole("button", { name: enMessages.attendance.form.submitEdit }),
    );

    await waitFor(() => {
      expect(mockedUpdateAttendanceRecord).toHaveBeenCalledWith("att-1", {
        status: "LATE",
        checkInAt: combineDateAndTimeToIso("2026-01-12", "09:00"),
        checkOutAt: combineDateAndTimeToIso("2026-01-12", "17:30"),
        shiftId: "shift-1",
        notes: "Updated note",
      });
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.attendance.all });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.analytics.attendanceAll,
      });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.attendance.form.updated);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("confirms and deletes an attendance record", async () => {
    const user = userEvent.setup();
    mockedDeleteAttendanceRecord.mockResolvedValue({ deleted: true });
    const { invalidateSpy } = renderWithClient(<AttendanceAdmin />);
    await within(getDirectoryRegion()).findByText("Rahim Uddin");

    await user.click(
      within(getDirectoryRegion()).getByRole("button", {
        name: enMessages.attendance.directory.rowActions.delete
          .replace("{name}", "Rahim Uddin")
          .replace("{date}", formatDateOnly("2026-01-10", "en")),
      }),
    );
    const confirm = await screen.findByRole("alertdialog");
    expect(
      within(confirm).getByText(enMessages.attendance.delete.title),
    ).toBeInTheDocument();
    expect(
      within(confirm).getByText(
        enMessages.attendance.delete.description
          .replace("{name}", "Rahim Uddin")
          .replace("{date}", formatDateOnly("2026-01-10", "en")),
      ),
    ).toBeInTheDocument();

    await user.click(
      within(confirm).getByRole("button", { name: enMessages.attendance.delete.confirm }),
    );
    await waitFor(() => {
      expect(mockedDeleteAttendanceRecord).toHaveBeenCalledWith("att-2");
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.attendance.all });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.analytics.attendanceAll,
      });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.analytics.dashboard });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.attendance.delete.deleted);
    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });
  });

  it("keeps the delete dialog open and localizes delete conflicts", async () => {
    const user = userEvent.setup();
    mockedDeleteAttendanceRecord.mockRejectedValue(
      new ApiError({
        status: 404,
        code: "ATTENDANCE_NOT_FOUND",
        message: "Attendance not found",
      }),
    );
    renderWithClient(<AttendanceAdmin />);
    await within(getDirectoryRegion()).findByText("Rahim Uddin");

    await user.click(
      within(getDirectoryRegion()).getByRole("button", {
        name: enMessages.attendance.directory.rowActions.delete
          .replace("{name}", "Rahim Uddin")
          .replace("{date}", formatDateOnly("2026-01-10", "en")),
      }),
    );
    const confirm = await screen.findByRole("alertdialog");
    await user.click(
      within(confirm).getByRole("button", { name: enMessages.attendance.delete.confirm }),
    );

    const message = enMessages.attendance.errors.codes.ATTENDANCE_NOT_FOUND;
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByText(enMessages.attendance.delete.conflictTitle)).toBeInTheDocument();
    expect(toastError).toHaveBeenCalledWith(message);
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("locks advanced insights without permission or advanced_analytics and retries errors", async () => {
    const user = userEvent.setup();
    authState.permissions = [
      PERMISSIONS.ATTENDANCE_READ,
      PERMISSIONS.ATTENDANCE_MANAGE,
      PERMISSIONS.DEPARTMENT_READ,
      PERMISSIONS.EMPLOYEE_READ,
      PERMISSIONS.SHIFT_READ,
    ];
    const noPermission = renderWithClient(<AttendanceAdmin />);
    expect(
      await screen.findByRole("heading", {
        name: enMessages.attendance.insights.lockedTitle,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.attendance.insights.lockedDescription),
    ).toBeInTheDocument();
    const links = screen.getAllByRole("link", {
      name: enMessages.attendance.insights.lockedAction,
    });
    expect(
      links.some((link) => link.getAttribute("href") === "/settings/subscription"),
    ).toBe(true);
    expect(mockedGetAttendanceAnalytics).not.toHaveBeenCalled();
    noPermission.unmount();

    authState.permissions = [...ALL_PERMISSIONS];
    subscriptionState.overview = makeOverview(["attendance"]);
    const noFeature = renderWithClient(<AttendanceAdmin />);
    expect(
      await screen.findByRole("heading", {
        name: enMessages.attendance.insights.lockedTitle,
      }),
    ).toBeInTheDocument();
    expect(mockedGetAttendanceAnalytics).not.toHaveBeenCalled();
    noFeature.unmount();

    subscriptionState.overview = makeOverview(["attendance", "advanced_analytics"]);
    mockedGetAttendanceAnalytics
      .mockRejectedValueOnce(new NetworkError())
      .mockResolvedValueOnce(analyticsFixture);
    renderWithClient(<AttendanceAdmin />);
    const insightsRegion = await screen.findByRole("region", {
      name: enMessages.attendance.insights.title,
    });
    expect(
      await within(insightsRegion).findByText(enMessages.attendance.insights.errorTitle),
    ).toBeInTheDocument();
    expect(
      within(insightsRegion).getByText(enMessages.attendance.errors.network),
    ).toBeInTheDocument();

    await user.click(
      within(insightsRegion).getByRole("button", { name: enMessages.common.retry }),
    );
    expect(
      await within(insightsRegion).findByRole("heading", {
        name: enMessages.attendance.insights.trendTitle,
      }),
    ).toBeInTheDocument();
    expect(mockedGetAttendanceAnalytics).toHaveBeenCalledTimes(2);
  });

  it("localizes the admin attendance page in Bengali and Hindi", async () => {
    subscriptionState.overview = makeOverview(["attendance"]);
    const bn = renderWithClient(<AttendanceAdmin />, "bn");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: bnMessages.attendance.admin.header.title,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: bnMessages.attendance.summary.title }),
    ).toBeInTheDocument();
    expect(
      await within(
        screen.getByRole("region", { name: bnMessages.attendance.directory.title }),
      ).findByRole("table", { name: bnMessages.attendance.directory.caption }),
    ).toBeInTheDocument();
    expect(
      within(getRecordRow("Ayesha Rahman", "bn")).getByText(
        bnMessages.attendance.status.present,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: bnMessages.attendance.insights.lockedTitle }),
    ).toBeInTheDocument();
    bn.unmount();

    renderWithClient(<AttendanceAdmin />, "hi");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: hiMessages.attendance.admin.header.title,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: hiMessages.attendance.summary.title }),
    ).toBeInTheDocument();
    expect(
      await within(
        screen.getByRole("region", { name: hiMessages.attendance.directory.title }),
      ).findByRole("table", { name: hiMessages.attendance.directory.caption }),
    ).toBeInTheDocument();
    expect(
      within(getRecordRow("Ayesha Rahman", "hi")).getByText(
        hiMessages.attendance.status.present,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: hiMessages.attendance.insights.lockedTitle }),
    ).toBeInTheDocument();
  });
});
