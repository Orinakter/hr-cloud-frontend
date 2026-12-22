import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { configure, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render";
import { getWeekdayLabel } from "@/features/onboarding/onboarding-config";
import { ShiftsDirectory } from "@/features/shifts/shifts-directory";
import type { Locale } from "@/i18n/routing";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import { ApiError, NetworkError } from "@/lib/api/errors";
import {
  createShift,
  deleteShift,
  getShifts,
  updateShift,
} from "@/lib/api/shifts-holidays";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { formatMinutes, formatNumber } from "@/lib/utils/format";
import type { Shift, SubscriptionOverview } from "@/types/api";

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
  getShifts: vi.fn(),
  createShift: vi.fn(),
  updateShift: vi.fn(),
  deleteShift: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

const mockedGetShifts = vi.mocked(getShifts);
const mockedCreateShift = vi.mocked(createShift);
const mockedUpdateShift = vi.mocked(updateShift);
const mockedDeleteShift = vi.mocked(deleteShift);

const ALL_PERMISSIONS = [PERMISSIONS.SHIFT_READ, PERMISSIONS.SHIFT_MANAGE];

const shiftsFixture: Shift[] = [
  {
    id: "shift-1",
    name: "Day Shift",
    startTime: "09:00",
    endTime: "17:30",
    breakMinutes: 30,
    graceMinutes: 10,
    workingDays: [1, 2, 3, 4, 5],
    isActive: true,
    employeeCount: 12,
    createdAt: "2024-01-01T00:00:00.000Z",
    updatedAt: "2026-01-10T10:00:00.000Z",
  },
  {
    id: "shift-2",
    name: "Night Shift",
    startTime: "22:00",
    endTime: "06:00",
    breakMinutes: 45,
    graceMinutes: 15,
    workingDays: [0, 2, 4, 6],
    isActive: false,
    employeeCount: 0,
    createdAt: "2024-02-01T00:00:00.000Z",
    updatedAt: "2026-01-11T10:00:00.000Z",
  },
  {
    id: "shift-3",
    name: "Weekend Shift",
    startTime: "10:00",
    endTime: "14:00",
    breakMinutes: 0,
    graceMinutes: 0,
    workingDays: [0, 6],
    isActive: true,
    employeeCount: 2,
    createdAt: "2024-03-01T00:00:00.000Z",
    updatedAt: "2026-01-12T10:00:00.000Z",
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

function getShiftRow(name: string, locale: Locale = "en"): HTMLElement {
  const caption =
    locale === "en"
      ? enMessages.shifts.directory.caption
      : locale === "bn"
        ? bnMessages.shifts.directory.caption
        : hiMessages.shifts.directory.caption;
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
  mockedGetShifts.mockReset();
  mockedCreateShift.mockReset();
  mockedUpdateShift.mockReset();
  mockedDeleteShift.mockReset();
  authState.permissions = [...ALL_PERMISSIONS];
  subscriptionState.overview = makeOverview(["attendance"]);
  subscriptionState.isLoading = false;
  mockedGetShifts.mockResolvedValue({
    data: shiftsFixture,
    meta: { page: 1, limit: 10, total: 3, totalPages: 1 },
  });
});

describe("ShiftsDirectory", () => {
  it("renders live shifts with schedules, working days, employees and status", async () => {
    renderWithClient(<ShiftsDirectory />);

    expect(
      screen.getByRole("heading", { level: 1, name: enMessages.shifts.header.title }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Day Shift")).toBeInTheDocument();
    expect(screen.getByText("Night Shift")).toBeInTheDocument();
    expect(screen.getByText("Weekend Shift")).toBeInTheDocument();

    const dayRow = getShiftRow("Day Shift");
    expect(within(dayRow).getByText("09:00 – 17:30")).toBeInTheDocument();
    expect(
      within(dayRow).getByText(
        `${enMessages.shifts.directory.breakSummary.replace("{minutes}", formatMinutes(30))} · ${enMessages.shifts.directory.graceSummary.replace("{minutes}", formatMinutes(10))}`,
      ),
    ).toBeInTheDocument();
    expect(within(dayRow).getByText(formatNumber(12, "en"))).toBeInTheDocument();
    expect(within(dayRow).getByText(enMessages.shifts.status.active)).toBeInTheDocument();
    for (const day of [1, 2, 3, 4, 5]) {
      expect(within(dayRow).getByText(getWeekdayLabel(day, "en"))).toBeInTheDocument();
    }
    expect(
      within(dayRow).getByRole("button", {
        name: enMessages.shifts.directory.rowActions.edit.replace("{name}", "Day Shift"),
      }),
    ).toBeInTheDocument();
    expect(
      within(dayRow).getByRole("button", {
        name: enMessages.shifts.directory.rowActions.delete.replace("{name}", "Day Shift"),
      }),
    ).toBeInTheDocument();

    const nightRow = getShiftRow("Night Shift");
    expect(within(nightRow).getByText("22:00 – 06:00")).toBeInTheDocument();
    expect(within(nightRow).getByText(enMessages.shifts.status.inactive)).toBeInTheDocument();
    expect(within(nightRow).getByText(formatNumber(0, "en"))).toBeInTheDocument();

    expect(mockedGetShifts).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      sortBy: "name",
      sortOrder: "asc",
    });
  });

  it("searches with debounce and resets to the first page", async () => {
    mockedGetShifts.mockResolvedValue({
      data: shiftsFixture.slice(0, 2),
      meta: { page: 1, limit: 10, total: 15, totalPages: 2 },
    });
    renderWithClient(<ShiftsDirectory />);
    await screen.findByText("Day Shift");

    fireEvent.click(screen.getByRole("button", { name: enMessages.common.pagination.nextPage }));
    await waitFor(() => {
      expect(mockedGetShifts).toHaveBeenLastCalledWith({
        page: 2,
        limit: 10,
        sortBy: "name",
        sortOrder: "asc",
      });
    });

    fireEvent.change(
      screen.getByRole("searchbox", { name: enMessages.shifts.directory.searchLabel }),
      { target: { value: "  Night  " } },
    );
    await waitFor(() => {
      expect(mockedGetShifts).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        search: "Night",
        sortBy: "name",
        sortOrder: "asc",
      });
    });
  });

  it("filters by active status and clears filters", async () => {
    const user = userEvent.setup();
    renderWithClient(<ShiftsDirectory />);
    await screen.findByText("Day Shift");

    await user.click(
      screen.getByRole("combobox", { name: enMessages.shifts.directory.statusLabel }),
    );
    await user.click(
      await screen.findByRole("option", { name: enMessages.shifts.directory.statusActive }),
    );
    await waitFor(() => {
      expect(mockedGetShifts).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        isActive: true,
        sortBy: "name",
        sortOrder: "asc",
      });
    });

    await user.click(
      screen.getByRole("combobox", { name: enMessages.shifts.directory.statusLabel }),
    );
    await user.click(
      await screen.findByRole("option", { name: enMessages.shifts.directory.statusInactive }),
    );
    await waitFor(() => {
      expect(mockedGetShifts).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        isActive: false,
        sortBy: "name",
        sortOrder: "asc",
      });
    });

    await user.click(
      screen.getByRole("button", { name: enMessages.shifts.directory.clearFilters }),
    );
    await waitFor(() => {
      expect(
        screen.getByRole("combobox", { name: enMessages.shifts.directory.statusLabel }),
      ).toHaveTextContent(enMessages.shifts.directory.statusAll);
    });
  });

  it("shows the no-matches state and clears filters", async () => {
    mockedGetShifts.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });
    const user = userEvent.setup();
    renderWithClient(<ShiftsDirectory />);
    await screen.findByText(enMessages.shifts.directory.emptyTitle);

    await user.click(
      screen.getByRole("combobox", { name: enMessages.shifts.directory.statusLabel }),
    );
    await user.click(
      await screen.findByRole("option", { name: enMessages.shifts.directory.statusActive }),
    );
    expect(
      await screen.findByText(enMessages.shifts.directory.noMatchesTitle),
    ).toBeInTheDocument();

    await user.click(
      screen.getAllByRole("button", {
        name: enMessages.shifts.directory.clearFilters,
      })[0]!,
    );
    expect(
      await screen.findByText(enMessages.shifts.directory.emptyTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("combobox", { name: enMessages.shifts.directory.statusLabel }),
    ).toHaveTextContent(enMessages.shifts.directory.statusAll);
  });

  it("sorts and paginates through shift pages", async () => {
    mockedGetShifts.mockResolvedValue({
      data: shiftsFixture.slice(0, 2),
      meta: { page: 1, limit: 10, total: 25, totalPages: 3 },
    });
    const user = userEvent.setup();
    renderWithClient(<ShiftsDirectory />);
    await screen.findByText("Day Shift");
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
      expect(mockedGetShifts).toHaveBeenLastCalledWith({
        page: 3,
        limit: 10,
        sortBy: "name",
        sortOrder: "asc",
      });
    });

    mockedGetShifts.mockResolvedValue({
      data: shiftsFixture,
      meta: { page: 1, limit: 10, total: 3, totalPages: 1 },
    });
    await user.click(
      screen.getByRole("combobox", { name: enMessages.shifts.directory.sortByLabel }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.shifts.directory.sort.updatedAt,
      }),
    );
    await waitFor(() => {
      expect(mockedGetShifts).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        sortBy: "updatedAt",
        sortOrder: "asc",
      });
    });

    await user.click(
      screen.getByRole("combobox", { name: enMessages.shifts.directory.sortOrderLabel }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.shifts.directory.order.descending,
      }),
    );
    await waitFor(() => {
      expect(mockedGetShifts).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        sortBy: "updatedAt",
        sortOrder: "desc",
      });
    });
  });

  it("blocks access without shift:read permission", () => {
    authState.permissions = [];
    renderWithClient(<ShiftsDirectory />);
    expect(
      screen.getByRole("heading", { level: 1, name: enMessages.shifts.access.title }),
    ).toBeInTheDocument();
    expect(mockedGetShifts).not.toHaveBeenCalled();
  });

  it("shows the upgrade state when the plan lacks the attendance feature", () => {
    subscriptionState.overview = makeOverview([]);
    renderWithClient(<ShiftsDirectory />);
    expect(
      screen.getByRole("heading", { name: enMessages.shifts.access.featureTitle }),
    ).toBeInTheDocument();
    expect(mockedGetShifts).not.toHaveBeenCalled();
    const links = screen.getAllByRole("link", {
      name: enMessages.shifts.access.featureAction,
    });
    expect(links.some((link) => link.getAttribute("href") === "/settings/subscription")).toBe(
      true,
    );
  });

  it("maps plan and forbidden list errors to upgrade and access states", async () => {
    mockedGetShifts.mockRejectedValueOnce(
      new ApiError({
        status: 403,
        code: "FEATURE_NOT_AVAILABLE",
        message: "Feature not available",
      }),
    );
    const featureView = renderWithClient(<ShiftsDirectory />);
    expect(
      await screen.findByRole("heading", { name: enMessages.shifts.access.featureTitle }),
    ).toBeInTheDocument();
    featureView.unmount();

    mockedGetShifts.mockRejectedValueOnce(
      new ApiError({
        status: 403,
        code: "FORBIDDEN",
        message: "Forbidden",
      }),
    );
    renderWithClient(<ShiftsDirectory />);
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: enMessages.shifts.access.title,
      }),
    ).toBeInTheDocument();
  });

  it("hides create, edit and delete controls without shift:manage", async () => {
    authState.permissions = [PERMISSIONS.SHIFT_READ];
    renderWithClient(<ShiftsDirectory />);
    await screen.findByText("Day Shift");
    expect(
      screen.queryByRole("button", { name: enMessages.shifts.directory.add }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: enMessages.shifts.directory.rowActions.edit.replace("{name}", "Day Shift"),
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: enMessages.shifts.directory.rowActions.delete.replace("{name}", "Day Shift"),
      }),
    ).not.toBeInTheDocument();
  });

  it("shows load errors with localized messages and retries", async () => {
    mockedGetShifts.mockRejectedValueOnce(new NetworkError());
    renderWithClient(<ShiftsDirectory />);

    expect(
      await screen.findByText(enMessages.shifts.directory.errorTitle),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.shifts.errors.network)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: enMessages.common.retry }));
    expect(await screen.findByText("Day Shift")).toBeInTheDocument();
  });

  it("shows the empty state when no shifts exist", async () => {
    mockedGetShifts.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });
    renderWithClient(<ShiftsDirectory />);
    expect(
      await screen.findByText(enMessages.shifts.directory.emptyTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.shifts.directory.emptyDescription),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: enMessages.shifts.directory.add }).length,
    ).toBeGreaterThan(0);
  });

  it("validates fields, creates a shift and invalidates queries", async () => {
    const user = userEvent.setup();
    const created: Shift = {
      id: "shift-4",
      name: "Evening Shift",
      startTime: "14:00",
      endTime: "22:00",
      breakMinutes: 30,
      graceMinutes: 5,
      workingDays: [0, 6],
      isActive: true,
      employeeCount: 0,
      createdAt: "2026-02-01T00:00:00.000Z",
      updatedAt: "2026-02-01T00:00:00.000Z",
    };
    mockedCreateShift.mockResolvedValue(created);
    const { invalidateSpy } = renderWithClient(<ShiftsDirectory />);
    await screen.findByText("Day Shift");

    await user.click(
      screen.getByRole("button", { name: enMessages.shifts.directory.add }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: enMessages.shifts.form.createTitle }),
    ).toBeInTheDocument();

    const startInput = within(dialog).getByLabelText(
      new RegExp(enMessages.shifts.form.startTimeLabel),
    );
    const endInput = within(dialog).getByLabelText(
      new RegExp(enMessages.shifts.form.endTimeLabel),
    );
    const breakInput = within(dialog).getByLabelText(
      new RegExp(enMessages.shifts.form.breakMinutesLabel),
    );
    const graceInput = within(dialog).getByLabelText(
      new RegExp(enMessages.shifts.form.graceMinutesLabel),
    );
    expect(startInput).toHaveValue("09:00");
    expect(endInput).toHaveValue("17:00");

    fireEvent.change(startInput, { target: { value: "" } });
    fireEvent.change(breakInput, { target: { value: "300" } });
    for (const day of [1, 2, 3, 4, 5]) {
      await user.click(
        within(dialog).getByRole("button", {
          name: getWeekdayLabel(day, "en", "long"),
        }),
      );
    }
    await user.click(
      within(dialog).getByRole("button", { name: enMessages.shifts.form.submitCreate }),
    );

    expect(
      await within(dialog).findByText(enMessages.shifts.validation.nameRequired),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(enMessages.shifts.validation.startTimeRequired),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        enMessages.shifts.validation.breakMinutesInvalid
          .replace("{min}", "0")
          .replace("{max}", "240"),
      ),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(enMessages.shifts.validation.workingDaysRequired),
    ).toBeInTheDocument();
    expect(mockedCreateShift).not.toHaveBeenCalled();

    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.shifts.form.nameLabel)),
      { target: { value: "  Evening Shift  " } },
    );
    fireEvent.change(startInput, { target: { value: "14:00" } });
    fireEvent.change(endInput, { target: { value: "22:00" } });
    fireEvent.change(breakInput, { target: { value: "30" } });
    fireEvent.change(graceInput, { target: { value: "5" } });
    await user.click(
      within(dialog).getByRole("button", { name: getWeekdayLabel(0, "en", "long") }),
    );
    await user.click(
      within(dialog).getByRole("button", { name: getWeekdayLabel(6, "en", "long") }),
    );
    await user.click(
      within(dialog).getByRole("button", { name: enMessages.shifts.form.submitCreate }),
    );

    await waitFor(() => {
      expect(mockedCreateShift).toHaveBeenCalledWith({
        name: "Evening Shift",
        startTime: "14:00",
        endTime: "22:00",
        breakMinutes: 30,
        graceMinutes: 5,
        workingDays: [0, 6],
        isActive: true,
      });
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.shifts.all });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.employees.all });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.shifts.form.created);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("surfaces shift name conflicts inside the form", async () => {
    const user = userEvent.setup();
    mockedCreateShift.mockRejectedValue(
      new ApiError({
        status: 409,
        code: "SHIFT_NAME_TAKEN",
        message: "Shift name already exists",
      }),
    );
    renderWithClient(<ShiftsDirectory />);
    await screen.findByText("Day Shift");

    await user.click(
      screen.getByRole("button", { name: enMessages.shifts.directory.add }),
    );
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.shifts.form.nameLabel)),
      { target: { value: "Day Shift" } },
    );
    await user.click(
      within(dialog).getByRole("button", { name: enMessages.shifts.form.submitCreate }),
    );

    expect(
      await within(dialog).findByText(enMessages.shifts.form.saveErrorTitle),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(enMessages.shifts.errors.codes.SHIFT_NAME_TAKEN),
    ).toBeInTheDocument();
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("loads a shift for editing, toggles active status and saves changes", async () => {
    const user = userEvent.setup();
    const updated: Shift = {
      ...shiftsFixture[1]!,
      name: "Night Operations",
      isActive: true,
      updatedAt: "2026-02-02T00:00:00.000Z",
    };
    mockedUpdateShift.mockResolvedValue(updated);
    const { invalidateSpy } = renderWithClient(<ShiftsDirectory />);
    await screen.findByText("Night Shift");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.shifts.directory.rowActions.edit.replace("{name}", "Night Shift"),
      }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: enMessages.shifts.form.editTitle }),
    ).toBeInTheDocument();
    const nameInput = within(dialog).getByLabelText(
      new RegExp(enMessages.shifts.form.nameLabel),
    );
    expect(nameInput).toHaveValue("Night Shift");
    expect(
      within(dialog).getByLabelText(new RegExp(enMessages.shifts.form.startTimeLabel)),
    ).toHaveValue("22:00");
    expect(
      within(dialog).getByLabelText(new RegExp(enMessages.shifts.form.endTimeLabel)),
    ).toHaveValue("06:00");
    expect(
      within(dialog).getByLabelText(new RegExp(enMessages.shifts.form.breakMinutesLabel)),
    ).toHaveValue(45);
    expect(
      within(dialog).getByLabelText(new RegExp(enMessages.shifts.form.graceMinutesLabel)),
    ).toHaveValue(15);
    expect(
      within(dialog).getByRole("button", {
        name: getWeekdayLabel(0, "en", "long"),
        pressed: true,
      }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("button", {
        name: getWeekdayLabel(1, "en", "long"),
        pressed: false,
      }),
    ).toBeInTheDocument();

    const activeSwitch = within(dialog).getByRole("switch", {
      name: enMessages.shifts.form.isActiveLabel,
    });
    expect(activeSwitch).toHaveAttribute("aria-checked", "false");
    await user.click(activeSwitch);
    expect(activeSwitch).toHaveAttribute("aria-checked", "true");

    fireEvent.change(nameInput, { target: { value: "Night Operations" } });
    await user.click(
      within(dialog).getByRole("button", { name: enMessages.shifts.form.submitEdit }),
    );

    await waitFor(() => {
      expect(mockedUpdateShift).toHaveBeenCalledWith("shift-2", {
        name: "Night Operations",
        startTime: "22:00",
        endTime: "06:00",
        breakMinutes: 45,
        graceMinutes: 15,
        workingDays: [0, 2, 4, 6],
        isActive: true,
      });
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.shifts.all });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.employees.all });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.shifts.form.updated);
  });

  it("confirms and deletes a shift", async () => {
    const user = userEvent.setup();
    mockedDeleteShift.mockResolvedValue({ deleted: true });
    const { invalidateSpy } = renderWithClient(<ShiftsDirectory />);
    await screen.findByText("Weekend Shift");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.shifts.directory.rowActions.delete.replace("{name}", "Weekend Shift"),
      }),
    );
    const confirm = await screen.findByRole("alertdialog");
    expect(
      within(confirm).getByText(
        enMessages.shifts.delete.title.replace("{name}", "Weekend Shift"),
      ),
    ).toBeInTheDocument();

    await user.click(
      within(confirm).getByRole("button", { name: enMessages.shifts.delete.confirm }),
    );

    await waitFor(() => {
      expect(mockedDeleteShift).toHaveBeenCalledWith("shift-3");
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.shifts.all });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.shifts.delete.deleted);
  });

  it("keeps the confirm dialog open and localizes shift-in-use conflicts", async () => {
    const user = userEvent.setup();
    mockedDeleteShift.mockRejectedValue(
      new ApiError({
        status: 409,
        code: "SHIFT_IN_USE",
        message: "Shift has employees",
        errors: { employeeCount: 5 },
      }),
    );
    renderWithClient(<ShiftsDirectory />);
    await screen.findByText("Day Shift");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.shifts.directory.rowActions.delete.replace("{name}", "Day Shift"),
      }),
    );
    const confirm = await screen.findByRole("alertdialog");
    await user.click(
      within(confirm).getByRole("button", { name: enMessages.shifts.delete.confirm }),
    );

    const message = enMessages.shifts.errors.shiftInUse.replace("{count}", "5");
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.shifts.delete.conflictTitle),
    ).toBeInTheDocument();
    expect(toastError).toHaveBeenCalledWith(message);
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("localizes the directory in Bengali and Hindi", async () => {
    const bn = renderWithClient(<ShiftsDirectory />, "bn");
    expect(
      await screen.findByRole("heading", { level: 1, name: bnMessages.shifts.header.title }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Day Shift")).toBeInTheDocument();
    const bnRow = getShiftRow("Day Shift", "bn");
    expect(within(bnRow).getByText(bnMessages.shifts.status.active)).toBeInTheDocument();
    expect(within(bnRow).getByText(getWeekdayLabel(1, "bn"))).toBeInTheDocument();
    expect(
      within(bnRow).getByText(
        `${bnMessages.shifts.directory.breakSummary.replace("{minutes}", formatMinutes(30))} · ${bnMessages.shifts.directory.graceSummary.replace("{minutes}", formatMinutes(10))}`,
      ),
    ).toBeInTheDocument();
    bn.unmount();

    renderWithClient(<ShiftsDirectory />, "hi");
    expect(
      await screen.findByRole("heading", { level: 1, name: hiMessages.shifts.header.title }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Day Shift")).toBeInTheDocument();
    const hiRow = getShiftRow("Day Shift", "hi");
    expect(within(hiRow).getByText(hiMessages.shifts.status.active)).toBeInTheDocument();
    expect(within(hiRow).getByText(getWeekdayLabel(1, "hi"))).toBeInTheDocument();
  });
});
