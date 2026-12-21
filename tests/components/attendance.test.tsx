import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { configure, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render";
import { SelfAttendance } from "@/features/attendance/self-attendance";
import type { Locale } from "@/i18n/routing";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import {
  checkIn,
  checkOut,
  getMyAttendance,
  type MyAttendanceQuery,
} from "@/lib/api/attendance";
import { ApiError, NetworkError } from "@/lib/api/errors";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import {
  formatDateOnly,
  formatMinutes,
  formatTime,
  toDateInputValue,
} from "@/lib/utils/format";
import type {
  AttendanceRecord,
  PaginationMeta,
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
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

const mockedGetMyAttendance = vi.mocked(getMyAttendance);
const mockedCheckIn = vi.mocked(checkIn);
const mockedCheckOut = vi.mocked(checkOut);

const TODAY = toDateInputValue();

type AttendancePageResult = { data: AttendanceRecord[]; meta: PaginationMeta };
let todayRecord: AttendanceRecord | null = null;
let historyRecords: AttendanceRecord[] = [];
let historyMeta: PaginationMeta = { page: 1, limit: 10, total: 0, totalPages: 0 };
let todayHandler: ((query?: MyAttendanceQuery) => Promise<AttendancePageResult>) | null = null;
let historyHandler: ((query?: MyAttendanceQuery) => Promise<AttendancePageResult>) | null = null;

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

function makeAttendance(overrides: Partial<AttendanceRecord> = {}): AttendanceRecord {
  const date = overrides.date ?? "2026-01-12";
  return {
    id: "att-present",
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
    date,
    shiftId: "shift-1",
    shift: {
      id: "shift-1",
      name: "Morning Shift",
      startTime: "09:00",
      endTime: "17:30",
    },
    checkInAt: `${date}T09:00:00.000Z`,
    checkOutAt: `${date}T17:30:00.000Z`,
    status: "PRESENT",
    workedMinutes: 480,
    lateMinutes: 0,
    notes: null,
    markedByUserId: "user-1",
    markedBy: { id: "user-1", name: "Ayesha Rahman", email: "ayesha@example.com" },
    createdAt: `${date}T09:00:00.000Z`,
    updatedAt: `${date}T17:30:00.000Z`,
    ...overrides,
  };
}

const presentHistory = makeAttendance({
  id: "att-1",
  date: "2026-01-12",
  status: "PRESENT",
  checkInAt: "2026-01-12T09:00:00.000Z",
  checkOutAt: "2026-01-12T17:30:00.000Z",
  workedMinutes: 480,
  lateMinutes: 0,
});

const lateHistory = makeAttendance({
  id: "att-2",
  date: "2026-01-10",
  status: "LATE",
  checkInAt: "2026-01-10T09:20:00.000Z",
  checkOutAt: "2026-01-10T17:50:00.000Z",
  workedMinutes: 450,
  lateMinutes: 20,
});

const leaveHistory = makeAttendance({
  id: "att-3",
  date: "2026-01-09",
  shiftId: null,
  shift: null,
  status: "ON_LEAVE",
  checkInAt: null,
  checkOutAt: null,
  workedMinutes: null,
  lateMinutes: 0,
});

const checkedInToday = makeAttendance({
  id: "att-today",
  date: TODAY,
  status: "PRESENT",
  checkInAt: `${TODAY}T09:00:00.000Z`,
  checkOutAt: null,
  workedMinutes: null,
  lateMinutes: 0,
  createdAt: `${TODAY}T09:00:00.000Z`,
  updatedAt: `${TODAY}T09:00:00.000Z`,
});

const checkedOutToday = makeAttendance({
  ...checkedInToday,
  id: "att-today",
  checkOutAt: `${TODAY}T17:30:00.000Z`,
  workedMinutes: 480,
  updatedAt: `${TODAY}T17:30:00.000Z`,
});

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

function getTodayRegion(name: string = enMessages.attendance.self.today.title): HTMLElement {
  return screen.getByRole("region", { name });
}

function getHistoryRegion(name: string = enMessages.attendance.self.history.title): HTMLElement {
  return screen.getByRole("region", { name });
}

function findHistoryRow(date: string, locale: Locale = "en"): HTMLElement {
  const table = within(getHistoryRegion()).getByRole("table");
  const cell = within(table).getByText(formatDateOnly(date, locale));
  const row = cell.closest("tr");
  if (!row) {
    throw new Error(`No table row found for ${date}`);
  }
  return row;
}

beforeEach(() => {
  vi.clearAllMocks();
  mockedGetMyAttendance.mockReset();
  mockedCheckIn.mockReset();
  mockedCheckOut.mockReset();
  authState.permissions = [PERMISSIONS.ATTENDANCE_SELF];
  subscriptionState.overview = makeOverview(["attendance"]);
  subscriptionState.isLoading = false;
  todayRecord = null;
  historyRecords = [presentHistory, lateHistory, leaveHistory];
  historyMeta = { page: 1, limit: 10, total: 3, totalPages: 1 };
  todayHandler = null;
  historyHandler = null;

  mockedGetMyAttendance.mockImplementation((query?: MyAttendanceQuery) => {
    if (query?.limit === 1) {
      if (todayHandler) {
        return todayHandler(query);
      }
      return Promise.resolve({
        data: todayRecord ? [todayRecord] : [],
        meta: {
          page: 1,
          limit: 1,
          total: todayRecord ? 1 : 0,
          totalPages: todayRecord ? 1 : 0,
        },
      });
    }
    if (historyHandler) {
      return historyHandler(query);
    }
    return Promise.resolve({ data: historyRecords, meta: historyMeta });
  });
});

describe("SelfAttendance", () => {
  it("renders today's live attendance state and the history table", async () => {
    todayRecord = checkedInToday;
    renderWithClient(<SelfAttendance />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: enMessages.attendance.header.title,
      }),
    ).toBeInTheDocument();
    expect(mockedGetMyAttendance).toHaveBeenCalledWith({
      page: 1,
      limit: 1,
      from: TODAY,
      to: TODAY,
      sortOrder: "desc",
    });
    expect(mockedGetMyAttendance).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      sortOrder: "desc",
    });

    const todayRegion = getTodayRegion();
    expect(
      within(todayRegion).getByRole("heading", {
        level: 3,
        name: enMessages.attendance.self.today.title,
      }),
    ).toBeInTheDocument();
    expect(
      within(todayRegion).getByText(
        enMessages.attendance.self.today.description.replace(
          "{date}",
          formatDateOnly(TODAY, "en"),
        ),
      ),
    ).toBeInTheDocument();
    expect(
      await within(todayRegion).findByText("Present"),
    ).toBeInTheDocument();
    expect(
      await within(todayRegion).findByText(
        `${enMessages.attendance.self.today.shiftLabel}: Morning Shift · ${enMessages.attendance.self.today.shiftRange
          .replace("{start}", formatTime("09:00", "en"))
          .replace("{end}", formatTime("17:30", "en"))}`,
      ),
    ).toBeInTheDocument();
    expect(
      within(todayRegion).getByText(formatTime(checkedInToday.checkInAt, "en")),
    ).toBeInTheDocument();
    expect(
      within(todayRegion).getAllByText(enMessages.attendance.self.today.notYet).length,
    ).toBeGreaterThanOrEqual(2);
    expect(
      within(todayRegion).getByText(enMessages.attendance.self.today.onTime),
    ).toBeInTheDocument();
    expect(
      within(todayRegion).getByRole("button", {
        name: enMessages.attendance.self.today.checkOutAction,
      }),
    ).toBeInTheDocument();
    expect(
      within(todayRegion).queryByRole("button", {
        name: enMessages.attendance.self.today.checkInAction,
      }),
    ).not.toBeInTheDocument();

    const historyRegion = getHistoryRegion();
    const table = await within(historyRegion).findByRole("table", {
      name: enMessages.attendance.self.history.caption,
    });
    expect(table).toBeInTheDocument();
    expect(
      within(table).getByRole("columnheader", {
        name: enMessages.attendance.self.history.columns.status,
      }),
    ).toBeInTheDocument();

    const presentRow = findHistoryRow("2026-01-12");
    expect(within(presentRow).getByText("Present")).toBeInTheDocument();
    expect(
      within(presentRow).getByText(formatTime(presentHistory.checkInAt, "en")),
    ).toBeInTheDocument();
    expect(
      within(presentRow).getByText(formatTime(presentHistory.checkOutAt, "en")),
    ).toBeInTheDocument();
    expect(
      within(presentRow).getByText(formatMinutes(presentHistory.workedMinutes)),
    ).toBeInTheDocument();
    expect(
      within(presentRow).getByText(enMessages.attendance.self.today.onTime),
    ).toBeInTheDocument();

    const lateRow = findHistoryRow("2026-01-10");
    expect(within(lateRow).getByText("Late")).toBeInTheDocument();
    expect(within(lateRow).getByText(formatMinutes(20))).toBeInTheDocument();
    expect(
      within(lateRow).getByText(
        `Morning Shift · ${enMessages.attendance.self.history.shiftTime
          .replace("{start}", formatTime("09:00", "en"))
          .replace("{end}", formatTime("17:30", "en"))}`,
      ),
    ).toBeInTheDocument();

    const leaveRow = findHistoryRow("2026-01-09");
    expect(within(leaveRow).getByText("On leave")).toBeInTheDocument();
    expect(
      within(leaveRow).getAllByText(enMessages.attendance.self.history.notRecorded),
    ).toHaveLength(2);
    expect(
      within(leaveRow).getByText(enMessages.attendance.self.history.notAvailable),
    ).toBeInTheDocument();
  });

  it("checks in from the empty today state and refreshes the UI", async () => {
    const user = userEvent.setup();
    const lateToday = makeAttendance({
      ...checkedInToday,
      id: "att-today-late",
      status: "LATE",
      lateMinutes: 5,
    });
    mockedCheckIn.mockImplementation(async () => {
      todayRecord = lateToday;
      return lateToday;
    });

    const { invalidateSpy } = renderWithClient(<SelfAttendance />);
    const todayRegion = getTodayRegion();
    expect(
      await within(todayRegion).findByText(
        enMessages.attendance.self.today.notCheckedIn,
      ),
    ).toBeInTheDocument();
    expect(
      within(todayRegion).getAllByText(enMessages.attendance.self.today.notYet).length,
    ).toBeGreaterThanOrEqual(3);

    await user.click(
      within(todayRegion).getByRole("button", {
        name: enMessages.attendance.self.today.checkInAction,
      }),
    );

    await waitFor(() => {
      expect(mockedCheckIn).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.attendance.all,
      });
      expect(toastSuccess).toHaveBeenCalledWith(
        enMessages.attendance.self.today.checkInSuccess,
      );
    });
    await waitFor(() => {
      expect(
        within(getTodayRegion()).getAllByText("Late").length,
      ).toBeGreaterThanOrEqual(2);
    });
    expect(
      within(getTodayRegion()).getByText(formatTime(lateToday.checkInAt, "en")),
    ).toBeInTheDocument();
    expect(
      within(getTodayRegion()).getByText(formatMinutes(5)),
    ).toBeInTheDocument();
    expect(
      within(getTodayRegion()).getByRole("button", {
        name: enMessages.attendance.self.today.checkOutAction,
      }),
    ).toBeInTheDocument();
    expect(toastError).not.toHaveBeenCalled();
  });

  it("checks out and shows the completed day state", async () => {
    const user = userEvent.setup();
    todayRecord = checkedInToday;
    mockedCheckOut.mockImplementation(async () => {
      todayRecord = checkedOutToday;
      return checkedOutToday;
    });

    const { invalidateSpy } = renderWithClient(<SelfAttendance />);
    const todayRegion = getTodayRegion();
    await user.click(
      await within(todayRegion).findByRole("button", {
        name: enMessages.attendance.self.today.checkOutAction,
      }),
    );

    await waitFor(() => {
      expect(mockedCheckOut).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.attendance.all,
      });
      expect(toastSuccess).toHaveBeenCalledWith(
        enMessages.attendance.self.today.checkOutSuccess,
      );
    });
    await waitFor(() => {
      expect(
        within(getTodayRegion()).getByText(
          enMessages.attendance.self.today.dayComplete,
        ),
      ).toBeInTheDocument();
    });
    expect(
      within(getTodayRegion()).getByText(
        formatTime(checkedOutToday.checkOutAt, "en"),
      ),
    ).toBeInTheDocument();
    expect(
      within(getTodayRegion()).getByText(formatMinutes(480)),
    ).toBeInTheDocument();
    expect(
      within(getTodayRegion()).queryByRole("button", {
        name: enMessages.attendance.self.today.checkOutAction,
      }),
    ).not.toBeInTheDocument();
    expect(toastError).not.toHaveBeenCalled();
  });

  it("surfaces duplicate check-in conflicts inline and via toast", async () => {
    const user = userEvent.setup();
    mockedCheckIn.mockRejectedValue(
      new ApiError({
        status: 409,
        code: "ATTENDANCE_ALREADY_CHECKED_IN",
        message: "Attendance already checked in",
      }),
    );
    const { invalidateSpy } = renderWithClient(<SelfAttendance />);
    const todayRegion = getTodayRegion();

    await user.click(
      await within(todayRegion).findByRole("button", {
        name: enMessages.attendance.self.today.checkInAction,
      }),
    );

    const message =
      enMessages.attendance.errors.codes.ATTENDANCE_ALREADY_CHECKED_IN;
    expect(
      await within(getTodayRegion()).findByText(message),
    ).toBeInTheDocument();
    expect(
      within(getTodayRegion()).getByText(
        enMessages.attendance.self.today.actionErrorTitle,
      ),
    ).toBeInTheDocument();
    expect(toastError).toHaveBeenCalledWith(message);
    expect(toastSuccess).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.attendance.all,
      });
    });
  });

  it("surfaces duplicate check-out conflicts inline and via toast", async () => {
    const user = userEvent.setup();
    todayRecord = checkedInToday;
    mockedCheckOut.mockRejectedValue(
      new ApiError({
        status: 409,
        code: "ATTENDANCE_ALREADY_CHECKED_OUT",
        message: "Attendance already checked out",
      }),
    );
    renderWithClient(<SelfAttendance />);
    const todayRegion = getTodayRegion();

    await user.click(
      await within(todayRegion).findByRole("button", {
        name: enMessages.attendance.self.today.checkOutAction,
      }),
    );

    const message =
      enMessages.attendance.errors.codes.ATTENDANCE_ALREADY_CHECKED_OUT;
    expect(
      await within(getTodayRegion()).findByText(message),
    ).toBeInTheDocument();
    expect(toastError).toHaveBeenCalledWith(message);
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("blocks access without attendance:self permission", () => {
    authState.permissions = [];
    renderWithClient(<SelfAttendance />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: enMessages.attendance.access.title,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(enMessages.attendance.access.description).length,
    ).toBeGreaterThan(0);
    const dashboardLink = screen.getByRole("link", {
      name: enMessages.attendance.access.action,
    });
    expect(dashboardLink).toHaveAttribute("href", "/dashboard");
    expect(mockedGetMyAttendance).not.toHaveBeenCalled();
  });

  it("shows the upgrade state when the plan lacks the attendance feature", () => {
    subscriptionState.overview = makeOverview([]);
    renderWithClient(<SelfAttendance />);

    expect(
      screen.getByRole("heading", {
        name: enMessages.attendance.access.featureTitle,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.attendance.access.featureDescription),
    ).toBeInTheDocument();
    const links = screen.getAllByRole("link", {
      name: enMessages.attendance.access.featureAction,
    });
    expect(
      links.some((link) => link.getAttribute("href") === "/settings/subscription"),
    ).toBe(true);
    expect(mockedGetMyAttendance).not.toHaveBeenCalled();
  });

  it("shows a loading skeleton while the subscription is loading", () => {
    subscriptionState.overview = null;
    subscriptionState.isLoading = true;
    renderWithClient(<SelfAttendance />);

    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.getByText(enMessages.attendance.loading)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: enMessages.attendance.header.title,
      }),
    ).toBeInTheDocument();
    expect(mockedGetMyAttendance).not.toHaveBeenCalled();
  });

  it("maps API forbidden and feature errors to access and upgrade states", async () => {
    todayHandler = () =>
      Promise.reject(
        new ApiError({ status: 403, code: "FORBIDDEN", message: "Forbidden" }),
      );
    const first = renderWithClient(<SelfAttendance />);
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: enMessages.attendance.access.title,
      }),
    ).toBeInTheDocument();
    first.unmount();

    todayHandler = () =>
      Promise.reject(
        new ApiError({
          status: 403,
          code: "FEATURE_NOT_AVAILABLE",
          message: "Feature not available",
        }),
      );
    renderWithClient(<SelfAttendance />);
    expect(
      await screen.findByRole("heading", {
        name: enMessages.attendance.access.featureTitle,
      }),
    ).toBeInTheDocument();
  });

  it("shows the unlinked profile state for EMPLOYEE_PROFILE_REQUIRED", async () => {
    todayHandler = () =>
      Promise.reject(
        new ApiError({
          status: 400,
          code: "EMPLOYEE_PROFILE_REQUIRED",
          message: "Employee profile required",
        }),
      );
    renderWithClient(<SelfAttendance />);

    expect(
      await screen.findByRole("heading", {
        name: enMessages.attendance.access.profileTitle,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.attendance.access.profileDescription),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("region", {
        name: enMessages.attendance.self.history.title,
      }),
    ).not.toBeInTheDocument();
  });

  it("shows today's load error and retries the today query", async () => {
    const user = userEvent.setup();
    let attempts = 0;
    todayHandler = async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new NetworkError();
      }
      return { data: [], meta: { page: 1, limit: 1, total: 0, totalPages: 0 } };
    };
    renderWithClient(<SelfAttendance />);

    expect(
      await within(getTodayRegion()).findByText(
        enMessages.attendance.self.today.loadErrorTitle,
      ),
    ).toBeInTheDocument();
    expect(
      within(getTodayRegion()).getByText(enMessages.attendance.errors.network),
    ).toBeInTheDocument();

    await user.click(
      within(getTodayRegion()).getByRole("button", {
        name: enMessages.common.retry,
      }),
    );

    await waitFor(() => {
      expect(attempts).toBe(2);
    });
    expect(
      await within(getTodayRegion()).findByText(
        enMessages.attendance.self.today.notCheckedIn,
      ),
    ).toBeInTheDocument();
  });

  it("shows history load errors with localized messages and retries", async () => {
    const user = userEvent.setup();
    let attempts = 0;
    historyHandler = async (query) => {
      attempts += 1;
      if (attempts === 1) {
        throw new NetworkError();
      }
      return {
        data: [presentHistory],
        meta: { page: query?.page ?? 1, limit: 10, total: 1, totalPages: 1 },
      };
    };
    renderWithClient(<SelfAttendance />);

    expect(
      await screen.findByText(enMessages.attendance.self.history.errorTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.attendance.errors.network),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: enMessages.common.retry }),
    );

    await waitFor(() => {
      expect(attempts).toBe(2);
    });
    expect(await screen.findByText(formatDateOnly("2026-01-12", "en"))).toBeInTheDocument();
  });

  it("validates date filters, resets pagination and clears filters", async () => {
    const user = userEvent.setup();
    historyMeta = { page: 1, limit: 10, total: 25, totalPages: 3 };
    historyHandler = (query) =>
      Promise.resolve({
        data: historyRecords,
        meta: {
          page: query?.page ?? 1,
          limit: 10,
          total: 25,
          totalPages: 3,
        },
      });

    renderWithClient(<SelfAttendance />);
    const historyRegion = getHistoryRegion();
    await within(historyRegion).findByText(formatDateOnly("2026-01-12", "en"));

    await user.click(
      within(historyRegion).getByRole("button", {
        name: enMessages.common.pagination.goToPage.replace("{page}", "2"),
      }),
    );
    await waitFor(() => {
      expect(mockedGetMyAttendance).toHaveBeenLastCalledWith({
        page: 2,
        limit: 10,
        sortOrder: "desc",
      });
    });

    const fromInput = within(historyRegion).getByLabelText(
      enMessages.attendance.self.history.fromLabel,
    );
    const toInput = within(historyRegion).getByLabelText(
      enMessages.attendance.self.history.toLabel,
    );
    fireEvent.change(fromInput, { target: { value: "2026-02-01" } });
    fireEvent.change(toInput, { target: { value: "2026-01-01" } });
    const callsBeforeInvalid = mockedGetMyAttendance.mock.calls.length;
    await user.click(
      within(historyRegion).getByRole("button", {
        name: enMessages.attendance.self.history.apply,
      }),
    );
    expect(
      await within(historyRegion).findByText(
        enMessages.attendance.validation.fromAfterTo,
      ),
    ).toBeInTheDocument();
    expect(mockedGetMyAttendance.mock.calls.length).toBe(callsBeforeInvalid);
    expect(toInput).toHaveAttribute("aria-invalid", "true");

    fireEvent.change(fromInput, { target: { value: "2026-01-01" } });
    fireEvent.change(toInput, { target: { value: "2026-01-31" } });
    await user.click(
      within(historyRegion).getByRole("button", {
        name: enMessages.attendance.self.history.apply,
      }),
    );
    await waitFor(() => {
      expect(mockedGetMyAttendance).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        from: "2026-01-01",
        to: "2026-01-31",
        sortOrder: "desc",
      });
    });
    expect(
      within(historyRegion).queryByText(
        enMessages.attendance.validation.fromAfterTo,
      ),
    ).not.toBeInTheDocument();

    await user.click(
      within(historyRegion).getByRole("button", {
        name: enMessages.attendance.self.history.clear,
      }),
    );
    await waitFor(() => {
      expect(fromInput).toHaveValue("");
    });
    expect(toInput).toHaveValue("");
    expect(
      await within(historyRegion).findByText(formatDateOnly("2026-01-12", "en")),
    ).toBeInTheDocument();
  });

  it("shows empty and no-match history states and clears filters", async () => {
    const user = userEvent.setup();
    historyRecords = [];
    historyMeta = { page: 1, limit: 10, total: 0, totalPages: 0 };
    historyHandler = (query) =>
      Promise.resolve({
        data: [],
        meta: {
          page: query?.page ?? 1,
          limit: 10,
          total: 0,
          totalPages: 0,
        },
      });

    renderWithClient(<SelfAttendance />);
    expect(
      await screen.findByText(enMessages.attendance.self.history.emptyTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.attendance.self.history.emptyDescription),
    ).toBeInTheDocument();

    const historyRegion = getHistoryRegion();
    fireEvent.change(
      within(historyRegion).getByLabelText(
        enMessages.attendance.self.history.fromLabel,
      ),
      { target: { value: "2026-01-01" } },
    );
    await user.click(
      within(historyRegion).getByRole("button", {
        name: enMessages.attendance.self.history.apply,
      }),
    );
    expect(
      await screen.findByText(enMessages.attendance.self.history.noMatchesTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.attendance.self.history.noMatchesDescription),
    ).toBeInTheDocument();

    const clearButtons = screen.getAllByRole("button", {
      name: enMessages.attendance.self.history.clear,
    });
    await user.click(clearButtons[clearButtons.length - 1]!);

    expect(
      await screen.findByText(enMessages.attendance.self.history.emptyTitle),
    ).toBeInTheDocument();
    expect(
      within(getHistoryRegion()).getByLabelText(
        enMessages.attendance.self.history.fromLabel,
      ),
    ).toHaveValue("");
  });

  it("localizes the attendance page in Bengali and Hindi", async () => {
    todayRecord = checkedInToday;
    const first = renderWithClient(<SelfAttendance />, "bn");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: bnMessages.attendance.header.title,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: bnMessages.attendance.self.today.title }),
    ).toBeInTheDocument();
    expect(
      await within(
        screen.getByRole("region", { name: bnMessages.attendance.self.today.title }),
      ).findByText(bnMessages.attendance.status.present),
    ).toBeInTheDocument();
    expect(
      within(
        screen.getByRole("region", { name: bnMessages.attendance.self.history.title }),
      ).getByRole("table", { name: bnMessages.attendance.self.history.caption }),
    ).toBeInTheDocument();
    first.unmount();

    renderWithClient(<SelfAttendance />, "hi");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: hiMessages.attendance.header.title,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: hiMessages.attendance.self.today.title }),
    ).toBeInTheDocument();
    expect(
      await within(
        screen.getByRole("region", { name: hiMessages.attendance.self.today.title }),
      ).findByText(hiMessages.attendance.status.present),
    ).toBeInTheDocument();
    expect(
      within(
        screen.getByRole("region", { name: hiMessages.attendance.self.history.title }),
      ).getByRole("table", { name: hiMessages.attendance.self.history.caption }),
    ).toBeInTheDocument();
  });
});
