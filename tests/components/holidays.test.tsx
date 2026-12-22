import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { configure, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render";
import {
  currentHolidayCalendarMonth,
  getHolidayMonthRange,
  shiftHolidayCalendarMonth,
} from "@/features/holidays/holiday-calendar-utils";
import { HolidaysDirectory } from "@/features/holidays/holidays-directory";
import { getWeekdayLabel } from "@/features/onboarding/onboarding-config";
import type { Locale } from "@/i18n/routing";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import { ApiError, NetworkError } from "@/lib/api/errors";
import {
  createHoliday,
  deleteHoliday,
  getHolidays,
  updateHoliday,
} from "@/lib/api/shifts-holidays";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { formatDate, formatDateOnly, formatMonthYear, parseDateValue, toDateInputValue } from "@/lib/utils/format";
import type { Holiday, PaginationMeta, SubscriptionOverview } from "@/types/api";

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

vi.mock("@/lib/api/shifts-holidays", () => ({
  getHolidays: vi.fn(),
  createHoliday: vi.fn(),
  updateHoliday: vi.fn(),
  deleteHoliday: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

const mockedGetHolidays = vi.mocked(getHolidays);
const mockedCreateHoliday = vi.mocked(createHoliday);
const mockedUpdateHoliday = vi.mocked(updateHoliday);
const mockedDeleteHoliday = vi.mocked(deleteHoliday);

const ALL_PERMISSIONS = [PERMISSIONS.HOLIDAY_READ, PERMISSIONS.HOLIDAY_MANAGE];

const holidaysFixture: Holiday[] = [
  {
    id: "holiday-1",
    name: "Independence Day",
    date: "2026-03-26",
    description: "National holiday",
    isOptional: false,
    createdAt: "2024-01-01T00:00:00.000Z",
    updatedAt: "2026-01-10T10:00:00.000Z",
  },
  {
    id: "holiday-2",
    name: "Founders Day",
    date: "2026-02-15",
    description: null,
    isOptional: true,
    createdAt: "2024-02-01T00:00:00.000Z",
    updatedAt: "2026-01-11T10:00:00.000Z",
  },
  {
    id: "holiday-3",
    name: "New Year",
    date: "2026-01-01",
    description: "Start of the year",
    isOptional: false,
    createdAt: "2024-03-01T00:00:00.000Z",
    updatedAt: "2026-01-12T10:00:00.000Z",
  },
];

const currentMonth = currentHolidayCalendarMonth();
const currentRange = getHolidayMonthRange(currentMonth.year, currentMonth.month);
const todayDate = toDateInputValue();

const calendarFixtures: Holiday[] = [
  {
    id: "calendar-holiday-1",
    name: "Monthly Observance",
    date: todayDate,
    description: null,
    isOptional: true,
    createdAt: "2024-01-01T00:00:00.000Z",
    updatedAt: "2026-01-10T10:00:00.000Z",
  },
];

function makeMeta(overrides: Partial<PaginationMeta> = {}): PaginationMeta {
  return { page: 1, limit: 10, total: 3, totalPages: 1, ...overrides };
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

function mockHolidayResponses(
  listData: Holiday[],
  listMeta: PaginationMeta = makeMeta(),
  calendarData: Holiday[] = calendarFixtures,
) {
  mockedGetHolidays.mockImplementation(async (query) => {
    if (query?.limit === 100) {
      return {
        data: calendarData,
        meta: {
          page: 1,
          limit: 100,
          total: calendarData.length,
          totalPages: calendarData.length > 0 ? 1 : 0,
        },
      };
    }
    return { data: listData, meta: listMeta };
  });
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

function getHolidayRow(name: string, locale: Locale = "en"): HTMLElement {
  const caption =
    locale === "en"
      ? enMessages.holidays.directory.caption
      : locale === "bn"
        ? bnMessages.holidays.directory.caption
        : hiMessages.holidays.directory.caption;
  const table = screen.getByRole("table", { name: caption });
  const cell = within(table).getByText(name);
  const row = cell.closest("tr");
  if (!row) {
    throw new Error(`No table row found for ${name}`);
  }
  return row;
}

beforeEach(() => {
  vi.clearAllMocks();
  mockedGetHolidays.mockReset();
  mockedCreateHoliday.mockReset();
  mockedUpdateHoliday.mockReset();
  mockedDeleteHoliday.mockReset();
  authState.permissions = [...ALL_PERMISSIONS];
  subscriptionState.overview = makeOverview(["attendance"]);
  subscriptionState.isLoading = false;
  mockHolidayResponses(holidaysFixture);
});

describe("HolidaysDirectory", () => {
  it("renders live holidays, filters and calendar presentation", async () => {
    renderWithClient(<HolidaysDirectory />);

    expect(
      screen.getByRole("heading", { level: 1, name: enMessages.holidays.header.title }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Independence Day")).toBeInTheDocument();
    expect(screen.getByText("Founders Day")).toBeInTheDocument();
    expect(screen.getByText("New Year")).toBeInTheDocument();

    const row = getHolidayRow("Independence Day");
    expect(within(row).getByText(formatDateOnly("2026-03-26", "en"))).toBeInTheDocument();
    expect(
      within(row).getByText(
        getWeekdayLabel(parseDateValue("2026-03-26").getDay(), "en", "long"),
      ),
    ).toBeInTheDocument();
    expect(within(row).getByText("National holiday")).toBeInTheDocument();
    expect(
      within(row).getByText(enMessages.holidays.directory.type.public),
    ).toBeInTheDocument();
    expect(
      within(row).getByText(
        formatDate("2026-01-10T10:00:00.000Z", "en", {
          year: "numeric",
          month: "short",
          day: "numeric",
        }),
      ),
    ).toBeInTheDocument();
    expect(
      within(row).getByRole("button", {
        name: enMessages.holidays.directory.rowActions.edit.replace(
          "{name}",
          "Independence Day",
        ),
      }),
    ).toBeInTheDocument();
    expect(
      within(row).getByRole("button", {
        name: enMessages.holidays.directory.rowActions.delete.replace(
          "{name}",
          "Independence Day",
        ),
      }),
    ).toBeInTheDocument();

    const optionalRow = getHolidayRow("Founders Day");
    expect(within(optionalRow).getByText(enMessages.holidays.directory.type.optional)).toBeInTheDocument();
    expect(
      within(optionalRow).getByText(enMessages.holidays.directory.noDescription),
    ).toBeInTheDocument();

    expect(mockedGetHolidays).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      sortOrder: "asc",
    });
    expect(mockedGetHolidays).toHaveBeenCalledWith({
      page: 1,
      limit: 100,
      from: currentRange.from,
      to: currentRange.to,
      sortOrder: "asc",
    });

    const monthLabel = formatMonthYear(currentMonth.year, currentMonth.month, "en", {
      month: "long",
    });
    expect(
      await screen.findByRole("table", {
        name: enMessages.holidays.calendar.gridLabel.replace("{month}", monthLabel),
      }),
    ).toBeInTheDocument();
    const calendarTable = screen.getByRole("table", {
      name: enMessages.holidays.calendar.gridLabel.replace("{month}", monthLabel),
    });
    expect(within(calendarTable).getByText("Monthly Observance")).toBeInTheDocument();
    expect(
      within(calendarTable).getAllByText(getWeekdayLabel(0, "en")).length,
    ).toBeGreaterThan(0);
  });

  it("navigates calendar months and loads that month's holidays", async () => {
    const user = userEvent.setup();
    renderWithClient(<HolidaysDirectory />);
    await screen.findByText("Independence Day");

    const nextButton = screen.getByRole("button", {
      name: enMessages.holidays.calendar.nextMonth,
    });
    const nextMonth = shiftHolidayCalendarMonth(currentMonth, 1);
    const nextRange = getHolidayMonthRange(nextMonth.year, nextMonth.month);

    await user.click(nextButton);
    await waitFor(() => {
      expect(mockedGetHolidays).toHaveBeenLastCalledWith({
        page: 1,
        limit: 100,
        from: nextRange.from,
        to: nextRange.to,
        sortOrder: "asc",
      });
    });

    const todayButton = screen.getByRole("button", {
      name: enMessages.holidays.calendar.today,
    });
    expect(todayButton).toBeEnabled();
    const currentMonthLabel = formatMonthYear(
      currentMonth.year,
      currentMonth.month,
      "en",
      { month: "long" },
    );
    const nextMonthLabel = formatMonthYear(nextMonth.year, nextMonth.month, "en", {
      month: "long",
    });
    expect(
      screen.getByRole("heading", { level: 3, name: nextMonthLabel }),
    ).toBeInTheDocument();
    const prevButton = screen.getByRole("button", {
      name: enMessages.holidays.calendar.previousMonth,
    });
    await user.click(prevButton);
    expect(
      await screen.findByRole("heading", { level: 3, name: currentMonthLabel }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("table", {
        name: enMessages.holidays.calendar.gridLabel.replace(
          "{month}",
          currentMonthLabel,
        ),
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: enMessages.holidays.calendar.today }),
    ).toBeDisabled();
  });

  it("shows calendar load errors and retries", async () => {
    let failCalendar = true;
    mockedGetHolidays.mockImplementation(async (query) => {
      if (query?.limit === 100) {
        if (failCalendar) {
          failCalendar = false;
          throw new NetworkError();
        }
        return {
          data: calendarFixtures,
          meta: { page: 1, limit: 100, total: calendarFixtures.length, totalPages: 1 },
        };
      }
      return { data: holidaysFixture, meta: makeMeta() };
    });
    renderWithClient(<HolidaysDirectory />);

    expect(await screen.findByText("Independence Day")).toBeInTheDocument();
    expect(
      await screen.findByText(enMessages.holidays.calendar.errorTitle),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.holidays.errors.network)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: enMessages.common.retry }));
    expect(
      await screen.findByRole("table", {
        name: enMessages.holidays.calendar.gridLabel.replace(
          "{month}",
          formatMonthYear(currentMonth.year, currentMonth.month, "en", {
            month: "long",
          }),
        ),
      }),
    ).toBeInTheDocument();
  });

  it("searches with debounce and resets to the first page", async () => {
    mockHolidayResponses(
      holidaysFixture.slice(0, 2),
      makeMeta({ page: 1, limit: 10, total: 25, totalPages: 3 }),
    );
    renderWithClient(<HolidaysDirectory />);
    await screen.findByText("Independence Day");

    fireEvent.click(screen.getByRole("button", { name: enMessages.common.pagination.nextPage }));
    await waitFor(() => {
      expect(mockedGetHolidays).toHaveBeenLastCalledWith({
        page: 2,
        limit: 10,
        sortOrder: "asc",
      });
    });

    fireEvent.change(
      screen.getByRole("searchbox", { name: enMessages.holidays.directory.searchLabel }),
      { target: { value: "  Founders  " } },
    );
    await waitFor(() => {
      expect(mockedGetHolidays).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        search: "Founders",
        sortOrder: "asc",
      });
    });
  });

  it("validates and applies year and date range filters, then clears them", async () => {
    const user = userEvent.setup();
    renderWithClient(<HolidaysDirectory />);
    await screen.findByText("Independence Day");
    mockedGetHolidays.mockClear();

    const filterForm = screen.getByRole("form", {
      name: enMessages.holidays.directory.filtersLabel,
    });
    const yearInput = within(filterForm).getByLabelText(
      enMessages.holidays.directory.yearLabel,
    );
    const fromInput = within(filterForm).getByLabelText(
      enMessages.holidays.directory.fromLabel,
    );
    const toInput = within(filterForm).getByLabelText(enMessages.holidays.directory.toLabel);
    fireEvent.change(yearInput, { target: { value: "1999" } });
    fireEvent.change(fromInput, { target: { value: "2026-05-10" } });
    fireEvent.change(toInput, { target: { value: "2026-05-01" } });
    await user.click(
      within(filterForm).getByRole("button", {
        name: enMessages.holidays.directory.applyFilters,
      }),
    );

    const yearMessage = enMessages.holidays.validation.yearInvalid
      .replace("{min}", "2000")
      .replace("{max}", "2100");
    expect(await within(filterForm).findByText(yearMessage)).toBeInTheDocument();
    expect(
      within(filterForm).getByText(enMessages.holidays.validation.fromAfterTo),
    ).toBeInTheDocument();
    expect(mockedGetHolidays).not.toHaveBeenCalled();

    fireEvent.change(yearInput, { target: { value: "2026" } });
    fireEvent.change(fromInput, { target: { value: "2026-03-01" } });
    fireEvent.change(toInput, { target: { value: "2026-03-31" } });
    await user.click(
      within(filterForm).getByRole("button", {
        name: enMessages.holidays.directory.applyFilters,
      }),
    );
    await waitFor(() => {
      expect(mockedGetHolidays).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        year: 2026,
        from: "2026-03-01",
        to: "2026-03-31",
        sortOrder: "asc",
      });
    });

    await user.click(screen.getByRole("combobox", { name: enMessages.holidays.directory.sortOrderLabel }));
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.holidays.directory.order.descending,
      }),
    );
    await waitFor(() => {
      expect(mockedGetHolidays).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        year: 2026,
        from: "2026-03-01",
        to: "2026-03-31",
        sortOrder: "desc",
      });
    });

    mockedGetHolidays.mockClear();
    await user.click(
      within(filterForm).getByRole("button", {
        name: enMessages.holidays.directory.clearFilters,
      }),
    );
    await waitFor(() => {
      expect(mockedGetHolidays).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        sortOrder: "desc",
      });
    });
    expect(yearInput).toHaveValue(null);
    expect(fromInput).toHaveValue("");
    expect(toInput).toHaveValue("");
  });

  it("shows the no-matches state and clears filters", async () => {
    mockHolidayResponses([], makeMeta({ total: 0, totalPages: 0 }));
    const user = userEvent.setup();
    renderWithClient(<HolidaysDirectory />);
    await screen.findByText(enMessages.holidays.directory.emptyTitle);

    const filterForm = screen.getByRole("form", {
      name: enMessages.holidays.directory.filtersLabel,
    });
    fireEvent.change(
      within(filterForm).getByLabelText(enMessages.holidays.directory.yearLabel),
      { target: { value: "2026" } },
    );
    await user.click(
      within(filterForm).getByRole("button", {
        name: enMessages.holidays.directory.applyFilters,
      }),
    );
    expect(
      await screen.findByText(enMessages.holidays.directory.noMatchesTitle),
    ).toBeInTheDocument();

    await user.click(
      within(filterForm).getByRole("button", {
        name: enMessages.holidays.directory.clearFilters,
      }),
    );
    expect(
      await screen.findByText(enMessages.holidays.directory.emptyTitle),
    ).toBeInTheDocument();
  });

  it("paginates through holiday pages", async () => {
    const user = userEvent.setup();
    mockHolidayResponses(
      holidaysFixture.slice(0, 2),
      makeMeta({ page: 1, limit: 10, total: 25, totalPages: 3 }),
    );
    renderWithClient(<HolidaysDirectory />);
    await screen.findByText("Independence Day");

    await user.click(
      screen.getByRole("button", { name: enMessages.common.pagination.nextPage }),
    );
    await waitFor(() => {
      expect(mockedGetHolidays).toHaveBeenLastCalledWith({
        page: 2,
        limit: 10,
        sortOrder: "asc",
      });
    });
  });

  it("blocks access without holiday:read permission", () => {
    authState.permissions = [];
    renderWithClient(<HolidaysDirectory />);
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: enMessages.holidays.access.title,
      }),
    ).toBeInTheDocument();
    expect(mockedGetHolidays).not.toHaveBeenCalled();
  });

  it("shows the upgrade state when the plan lacks the attendance feature", () => {
    subscriptionState.overview = makeOverview([]);
    renderWithClient(<HolidaysDirectory />);
    expect(
      screen.getByRole("heading", { name: enMessages.holidays.access.featureTitle }),
    ).toBeInTheDocument();
    expect(mockedGetHolidays).not.toHaveBeenCalled();
    const links = screen.getAllByRole("link", {
      name: enMessages.holidays.access.featureAction,
    });
    expect(links.some((link) => link.getAttribute("href") === "/settings/subscription")).toBe(
      true,
    );
  });

  it("maps plan and forbidden list errors to upgrade and access states", async () => {
    mockedGetHolidays.mockImplementation(async (query) => {
      if (query?.limit === 100) {
        return {
          data: calendarFixtures,
          meta: { page: 1, limit: 100, total: calendarFixtures.length, totalPages: 1 },
        };
      }
      throw new ApiError({
        status: 403,
        code: "FEATURE_NOT_AVAILABLE",
        message: "Feature not available",
      });
    });
    const featureView = renderWithClient(<HolidaysDirectory />);
    expect(
      await screen.findByRole("heading", { name: enMessages.holidays.access.featureTitle }),
    ).toBeInTheDocument();
    featureView.unmount();

    mockedGetHolidays.mockImplementation(async (query) => {
      if (query?.limit === 100) {
        return {
          data: calendarFixtures,
          meta: { page: 1, limit: 100, total: calendarFixtures.length, totalPages: 1 },
        };
      }
      throw new ApiError({
        status: 403,
        code: "FORBIDDEN",
        message: "Forbidden",
      });
    });
    renderWithClient(<HolidaysDirectory />);
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: enMessages.holidays.access.title,
      }),
    ).toBeInTheDocument();
  });

  it("hides create, edit and delete controls without holiday:manage", async () => {
    authState.permissions = [PERMISSIONS.HOLIDAY_READ];
    renderWithClient(<HolidaysDirectory />);
    await screen.findByText("Independence Day");
    expect(
      screen.queryByRole("button", { name: enMessages.holidays.directory.add }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: enMessages.holidays.directory.rowActions.edit.replace(
          "{name}",
          "Independence Day",
        ),
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: enMessages.holidays.directory.rowActions.delete.replace(
          "{name}",
          "Independence Day",
        ),
      }),
    ).not.toBeInTheDocument();
  });

  it("shows list load errors with localized messages and retries", async () => {
    let failList = true;
    mockedGetHolidays.mockImplementation(async (query) => {
      if (query?.limit === 100) {
        return {
          data: calendarFixtures,
          meta: { page: 1, limit: 100, total: calendarFixtures.length, totalPages: 1 },
        };
      }
      if (failList) {
        failList = false;
        throw new NetworkError();
      }
      return { data: holidaysFixture, meta: makeMeta() };
    });
    renderWithClient(<HolidaysDirectory />);

    expect(
      await screen.findByText(enMessages.holidays.directory.errorTitle),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.holidays.errors.network)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: enMessages.common.retry }));
    expect(await screen.findByText("Independence Day")).toBeInTheDocument();
  });

  it("validates and submits a new holiday, then refreshes holiday queries", async () => {
    const user = userEvent.setup();
    const created: Holiday = {
      id: "holiday-4",
      name: "Eid Festival",
      date: "2026-05-01",
      description: "Community holiday",
      isOptional: true,
      createdAt: "2026-02-01T00:00:00.000Z",
      updatedAt: "2026-02-01T00:00:00.000Z",
    };
    mockedCreateHoliday.mockResolvedValue(created);
    const { invalidateSpy } = renderWithClient(<HolidaysDirectory />);
    await screen.findByText("Independence Day");

    await user.click(screen.getByRole("button", { name: enMessages.holidays.directory.add }));
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: enMessages.holidays.form.createTitle }),
    ).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole("button", { name: enMessages.holidays.form.submitCreate }),
    );
    expect(
      await within(dialog).findByText(enMessages.holidays.validation.nameRequired),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(enMessages.holidays.validation.dateRequired),
    ).toBeInTheDocument();
    expect(mockedCreateHoliday).not.toHaveBeenCalled();

    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.holidays.form.nameLabel)),
      { target: { value: "  Eid Festival  " } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.holidays.form.dateLabel)),
      { target: { value: "2026-05-01" } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.holidays.form.descriptionLabel)),
      { target: { value: "  Community holiday  " } },
    );
    await user.click(
      within(dialog).getByRole("switch", {
        name: enMessages.holidays.form.isOptionalLabel,
      }),
    );
    await user.click(
      within(dialog).getByRole("button", { name: enMessages.holidays.form.submitCreate }),
    );

    await waitFor(() => {
      expect(mockedCreateHoliday).toHaveBeenCalledWith({
        name: "Eid Festival",
        date: "2026-05-01",
        description: "Community holiday",
        isOptional: true,
      });
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.holidays.all });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.analytics.dashboard });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.holidays.form.created);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("surfaces holiday conflicts inside the form", async () => {
    const user = userEvent.setup();
    mockedCreateHoliday.mockRejectedValue(
      new ApiError({
        status: 409,
        code: "HOLIDAY_EXISTS",
        message: "Holiday already exists",
      }),
    );
    renderWithClient(<HolidaysDirectory />);
    await screen.findByText("Independence Day");

    await user.click(screen.getByRole("button", { name: enMessages.holidays.directory.add }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.holidays.form.nameLabel)),
      { target: { value: "Independence Day" } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.holidays.form.dateLabel)),
      { target: { value: "2026-03-26" } },
    );
    await user.click(
      within(dialog).getByRole("button", { name: enMessages.holidays.form.submitCreate }),
    );

    expect(
      await within(dialog).findByText(enMessages.holidays.form.saveErrorTitle),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(enMessages.holidays.errors.codes.HOLIDAY_EXISTS),
    ).toBeInTheDocument();
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("loads a holiday for editing, toggles optional status and saves changes", async () => {
    const user = userEvent.setup();
    const updated: Holiday = {
      ...holidaysFixture[1]!,
      name: "Founders Day Holiday",
      isOptional: false,
      updatedAt: "2026-02-02T00:00:00.000Z",
    };
    mockedUpdateHoliday.mockResolvedValue(updated);
    const { invalidateSpy } = renderWithClient(<HolidaysDirectory />);
    await screen.findByText("Founders Day");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.holidays.directory.rowActions.edit.replace(
          "{name}",
          "Founders Day",
        ),
      }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: enMessages.holidays.form.editTitle }),
    ).toBeInTheDocument();
    const nameInput = within(dialog).getByLabelText(
      new RegExp(enMessages.holidays.form.nameLabel),
    );
    expect(nameInput).toHaveValue("Founders Day");
    expect(
      within(dialog).getByLabelText(new RegExp(enMessages.holidays.form.dateLabel)),
    ).toHaveValue("2026-02-15");
    expect(
      within(dialog).getByLabelText(new RegExp(enMessages.holidays.form.descriptionLabel)),
    ).toHaveValue("");
    const optionalSwitch = within(dialog).getByRole("switch", {
      name: enMessages.holidays.form.isOptionalLabel,
    });
    expect(optionalSwitch).toHaveAttribute("aria-checked", "true");
    await user.click(optionalSwitch);
    expect(optionalSwitch).toHaveAttribute("aria-checked", "false");

    fireEvent.change(nameInput, { target: { value: "Founders Day Holiday" } });
    await user.click(
      within(dialog).getByRole("button", { name: enMessages.holidays.form.submitEdit }),
    );

    await waitFor(() => {
      expect(mockedUpdateHoliday).toHaveBeenCalledWith("holiday-2", {
        name: "Founders Day Holiday",
        date: "2026-02-15",
        description: null,
        isOptional: false,
      });
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.holidays.all });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.analytics.dashboard });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.holidays.form.updated);
  });

  it("confirms and deletes a holiday", async () => {
    const user = userEvent.setup();
    mockedDeleteHoliday.mockResolvedValue({ deleted: true });
    const { invalidateSpy } = renderWithClient(<HolidaysDirectory />);
    await screen.findByText("New Year");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.holidays.directory.rowActions.delete.replace(
          "{name}",
          "New Year",
        ),
      }),
    );
    const confirm = await screen.findByRole("alertdialog");
    expect(
      within(confirm).getByText(
        enMessages.holidays.delete.title.replace("{name}", "New Year"),
      ),
    ).toBeInTheDocument();

    await user.click(
      within(confirm).getByRole("button", { name: enMessages.holidays.delete.confirm }),
    );

    await waitFor(() => {
      expect(mockedDeleteHoliday).toHaveBeenCalledWith("holiday-3");
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.holidays.all });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.holidays.delete.deleted);
  });

  it("keeps the confirm dialog open and localizes delete errors", async () => {
    const user = userEvent.setup();
    mockedDeleteHoliday.mockRejectedValue(
      new ApiError({
        status: 404,
        code: "HOLIDAY_NOT_FOUND",
        message: "Holiday not found",
      }),
    );
    renderWithClient(<HolidaysDirectory />);
    await screen.findByText("New Year");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.holidays.directory.rowActions.delete.replace(
          "{name}",
          "New Year",
        ),
      }),
    );
    const confirm = await screen.findByRole("alertdialog");
    await user.click(
      within(confirm).getByRole("button", { name: enMessages.holidays.delete.confirm }),
    );

    const message = enMessages.holidays.errors.codes.HOLIDAY_NOT_FOUND;
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByText(enMessages.holidays.delete.errorTitle)).toBeInTheDocument();
    expect(toastError).toHaveBeenCalledWith(message);
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("localizes the directory and calendar in Bengali and Hindi", async () => {
    const bn = renderWithClient(<HolidaysDirectory />, "bn");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: bnMessages.holidays.header.title,
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Independence Day")).toBeInTheDocument();
    const bnRow = getHolidayRow("Independence Day", "bn");
    expect(
      within(bnRow).getByText(bnMessages.holidays.directory.type.public),
    ).toBeInTheDocument();
    expect(
      within(bnRow).getByText(
        getWeekdayLabel(parseDateValue("2026-03-26").getDay(), "bn", "long"),
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(bnMessages.holidays.calendar.title)).toBeInTheDocument();
    bn.unmount();

    renderWithClient(<HolidaysDirectory />, "hi");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: hiMessages.holidays.header.title,
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Independence Day")).toBeInTheDocument();
    const hiRow = getHolidayRow("Independence Day", "hi");
    expect(
      within(hiRow).getByText(hiMessages.holidays.directory.type.public),
    ).toBeInTheDocument();
    expect(
      within(hiRow).getByText(
        getWeekdayLabel(parseDateValue("2026-03-26").getDay(), "hi", "long"),
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(hiMessages.holidays.calendar.title)).toBeInTheDocument();
  });
});
