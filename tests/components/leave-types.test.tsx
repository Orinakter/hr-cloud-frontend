import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { configure, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render";
import { LeaveTypesDirectory } from "@/features/leave/leave-types-directory";
import type { Locale } from "@/i18n/routing";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import { ApiError, NetworkError } from "@/lib/api/errors";
import {
  createLeaveType,
  deleteLeaveType,
  getLeaveTypes,
  updateLeaveType,
} from "@/lib/api/leave";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { formatDate, formatNumber } from "@/lib/utils/format";
import type { LeaveType, SubscriptionOverview } from "@/types/api";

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
  createLeaveType: vi.fn(),
  updateLeaveType: vi.fn(),
  deleteLeaveType: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

const mockedGetLeaveTypes = vi.mocked(getLeaveTypes);
const mockedCreateLeaveType = vi.mocked(createLeaveType);
const mockedUpdateLeaveType = vi.mocked(updateLeaveType);
const mockedDeleteLeaveType = vi.mocked(deleteLeaveType);

const ALL_PERMISSIONS = [PERMISSIONS.LEAVE_TYPE_READ, PERMISSIONS.LEAVE_TYPE_MANAGE];

const leaveTypesFixture: LeaveType[] = [
  {
    id: "leave-type-1",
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
    id: "leave-type-2",
    name: "Sick Leave",
    code: "SICK",
    description: null,
    defaultAnnualDays: 8,
    isPaid: true,
    requiresApproval: false,
    isActive: false,
    createdAt: "2024-02-01T00:00:00.000Z",
    updatedAt: "2026-01-11T10:00:00.000Z",
  },
  {
    id: "leave-type-3",
    name: "Casual Leave",
    code: "CASUAL",
    description: "Short notice time off",
    defaultAnnualDays: 6.5,
    isPaid: false,
    requiresApproval: true,
    isActive: true,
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

function getLeaveTypeRow(name: string, locale: Locale = "en"): HTMLElement {
  const caption =
    locale === "en"
      ? enMessages.leaveTypes.directory.caption
      : locale === "bn"
        ? bnMessages.leaveTypes.directory.caption
        : hiMessages.leaveTypes.directory.caption;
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
  mockedGetLeaveTypes.mockReset();
  mockedCreateLeaveType.mockReset();
  mockedUpdateLeaveType.mockReset();
  mockedDeleteLeaveType.mockReset();
  authState.permissions = [...ALL_PERMISSIONS];
  subscriptionState.overview = makeOverview(["leave"]);
  subscriptionState.isLoading = false;
  mockedGetLeaveTypes.mockResolvedValue({
    data: leaveTypesFixture,
    meta: { page: 1, limit: 10, total: 3, totalPages: 1 },
  });
});

describe("LeaveTypesDirectory", () => {
  it("renders live leave types with codes, days, policies, status and dates", async () => {
    renderWithClient(<LeaveTypesDirectory />);

    expect(
      screen.getByRole("heading", { level: 1, name: enMessages.leaveTypes.header.title }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Annual Leave")).toBeInTheDocument();
    expect(screen.getByText("Sick Leave")).toBeInTheDocument();
    expect(screen.getByText("Casual Leave")).toBeInTheDocument();

    const annualRow = getLeaveTypeRow("Annual Leave");
    expect(within(annualRow).getByText("Yearly paid entitlement")).toBeInTheDocument();
    expect(within(annualRow).getByText("ANNUAL")).toBeInTheDocument();
    expect(
      within(annualRow).getByText(
        enMessages.leaveTypes.directory.daysValue.replace(
          "{days}",
          formatNumber(12, "en"),
        ),
      ),
    ).toBeInTheDocument();
    expect(within(annualRow).getByText(enMessages.leaveTypes.status.paid)).toBeInTheDocument();
    expect(
      within(annualRow).getByText(enMessages.leaveTypes.status.approvalRequired),
    ).toBeInTheDocument();
    expect(
      within(annualRow).getByText(enMessages.leaveTypes.status.active),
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
    expect(
      within(annualRow).getByRole("button", {
        name: enMessages.leaveTypes.directory.rowActions.edit.replace(
          "{name}",
          "Annual Leave",
        ),
      }),
    ).toBeInTheDocument();
    expect(
      within(annualRow).getByRole("button", {
        name: enMessages.leaveTypes.directory.rowActions.delete.replace(
          "{name}",
          "Annual Leave",
        ),
      }),
    ).toBeInTheDocument();

    const sickRow = getLeaveTypeRow("Sick Leave");
    expect(
      within(sickRow).getByText(enMessages.leaveTypes.directory.noDescription),
    ).toBeInTheDocument();
    expect(within(sickRow).getByText("SICK")).toBeInTheDocument();
    expect(
      within(sickRow).getByText(enMessages.leaveTypes.status.noApproval),
    ).toBeInTheDocument();
    expect(
      within(sickRow).getByText(enMessages.leaveTypes.status.inactive),
    ).toBeInTheDocument();

    const casualRow = getLeaveTypeRow("Casual Leave");
    expect(
      within(casualRow).getByText(
        enMessages.leaveTypes.directory.daysValue.replace(
          "{days}",
          formatNumber(6.5, "en"),
        ),
      ),
    ).toBeInTheDocument();
    expect(
      within(casualRow).getByText(enMessages.leaveTypes.status.unpaid),
    ).toBeInTheDocument();

    expect(mockedGetLeaveTypes).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      sortBy: "name",
      sortOrder: "asc",
    });
  });

  it("searches with debounce and resets to the first page", async () => {
    mockedGetLeaveTypes.mockResolvedValue({
      data: leaveTypesFixture.slice(0, 2),
      meta: { page: 1, limit: 10, total: 15, totalPages: 2 },
    });
    renderWithClient(<LeaveTypesDirectory />);
    await screen.findByText("Annual Leave");

    fireEvent.click(screen.getByRole("button", { name: enMessages.common.pagination.nextPage }));
    await waitFor(() => {
      expect(mockedGetLeaveTypes).toHaveBeenLastCalledWith({
        page: 2,
        limit: 10,
        sortBy: "name",
        sortOrder: "asc",
      });
    });

    fireEvent.change(
      screen.getByRole("searchbox", { name: enMessages.leaveTypes.directory.searchLabel }),
      { target: { value: "  sick  " } },
    );
    await waitFor(() => {
      expect(mockedGetLeaveTypes).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        search: "sick",
        sortBy: "name",
        sortOrder: "asc",
      });
    });
  });

  it("filters by active status and clears filters", async () => {
    const user = userEvent.setup();
    renderWithClient(<LeaveTypesDirectory />);
    await screen.findByText("Annual Leave");

    await user.click(
      screen.getByRole("combobox", {
        name: enMessages.leaveTypes.directory.statusLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.leaveTypes.directory.statusActive,
      }),
    );
    await waitFor(() => {
      expect(mockedGetLeaveTypes).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        isActive: true,
        sortBy: "name",
        sortOrder: "asc",
      });
    });

    await user.click(
      screen.getByRole("combobox", {
        name: enMessages.leaveTypes.directory.statusLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.leaveTypes.directory.statusInactive,
      }),
    );
    await waitFor(() => {
      expect(mockedGetLeaveTypes).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        isActive: false,
        sortBy: "name",
        sortOrder: "asc",
      });
    });

    await user.click(
      screen.getByRole("button", { name: enMessages.leaveTypes.directory.clearFilters }),
    );
    await waitFor(() => {
      expect(
        screen.getByRole("combobox", {
          name: enMessages.leaveTypes.directory.statusLabel,
        }),
      ).toHaveTextContent(enMessages.leaveTypes.directory.statusAll);
    });
  });

  it("shows the no-matches state and clears filters", async () => {
    mockedGetLeaveTypes.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });
    const user = userEvent.setup();
    renderWithClient(<LeaveTypesDirectory />);
    await screen.findByText(enMessages.leaveTypes.directory.emptyTitle);

    await user.click(
      screen.getByRole("combobox", {
        name: enMessages.leaveTypes.directory.statusLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.leaveTypes.directory.statusActive,
      }),
    );
    expect(
      await screen.findByText(enMessages.leaveTypes.directory.noMatchesTitle),
    ).toBeInTheDocument();

    await user.click(
      screen.getAllByRole("button", {
        name: enMessages.leaveTypes.directory.clearFilters,
      })[0]!,
    );
    expect(
      await screen.findByText(enMessages.leaveTypes.directory.emptyTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("combobox", {
        name: enMessages.leaveTypes.directory.statusLabel,
      }),
    ).toHaveTextContent(enMessages.leaveTypes.directory.statusAll);
  });

  it("sorts by code and creation date and paginates through pages", async () => {
    mockedGetLeaveTypes.mockResolvedValue({
      data: leaveTypesFixture.slice(0, 2),
      meta: { page: 1, limit: 10, total: 25, totalPages: 3 },
    });
    const user = userEvent.setup();
    renderWithClient(<LeaveTypesDirectory />);
    await screen.findByText("Annual Leave");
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
      expect(mockedGetLeaveTypes).toHaveBeenLastCalledWith({
        page: 3,
        limit: 10,
        sortBy: "name",
        sortOrder: "asc",
      });
    });

    mockedGetLeaveTypes.mockResolvedValue({
      data: leaveTypesFixture,
      meta: { page: 1, limit: 10, total: 3, totalPages: 1 },
    });
    await user.click(
      screen.getByRole("combobox", { name: enMessages.leaveTypes.directory.sortByLabel }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.leaveTypes.directory.sort.code,
      }),
    );
    await waitFor(() => {
      expect(mockedGetLeaveTypes).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        sortBy: "code",
        sortOrder: "asc",
      });
    });

    await user.click(
      screen.getByRole("combobox", { name: enMessages.leaveTypes.directory.sortOrderLabel }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.leaveTypes.directory.order.descending,
      }),
    );
    await waitFor(() => {
      expect(mockedGetLeaveTypes).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        sortBy: "code",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getByRole("combobox", { name: enMessages.leaveTypes.directory.sortByLabel }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.leaveTypes.directory.sort.createdAt,
      }),
    );
    await waitFor(() => {
      expect(mockedGetLeaveTypes).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });
  });

  it("blocks access without leave-type:read permission", () => {
    authState.permissions = [];
    renderWithClient(<LeaveTypesDirectory />);
    expect(
      screen.getByRole("heading", { level: 1, name: enMessages.leaveTypes.access.title }),
    ).toBeInTheDocument();
    expect(mockedGetLeaveTypes).not.toHaveBeenCalled();
  });

  it("shows the upgrade state when the plan lacks the leave feature", () => {
    subscriptionState.overview = makeOverview([]);
    renderWithClient(<LeaveTypesDirectory />);
    expect(
      screen.getByRole("heading", { name: enMessages.leaveTypes.access.featureTitle }),
    ).toBeInTheDocument();
    expect(mockedGetLeaveTypes).not.toHaveBeenCalled();
    const links = screen.getAllByRole("link", {
      name: enMessages.leaveTypes.access.featureAction,
    });
    expect(links.some((link) => link.getAttribute("href") === "/settings/subscription")).toBe(
      true,
    );
  });

  it("maps plan and forbidden list errors to upgrade and access states", async () => {
    mockedGetLeaveTypes.mockRejectedValueOnce(
      new ApiError({
        status: 403,
        code: "FEATURE_NOT_AVAILABLE",
        message: "Feature not available",
      }),
    );
    const featureView = renderWithClient(<LeaveTypesDirectory />);
    expect(
      await screen.findByRole("heading", { name: enMessages.leaveTypes.access.featureTitle }),
    ).toBeInTheDocument();
    featureView.unmount();

    mockedGetLeaveTypes.mockRejectedValueOnce(
      new ApiError({
        status: 403,
        code: "FORBIDDEN",
        message: "Forbidden",
      }),
    );
    renderWithClient(<LeaveTypesDirectory />);
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: enMessages.leaveTypes.access.title,
      }),
    ).toBeInTheDocument();
  });

  it("hides create, edit and delete controls without leave-type:manage", async () => {
    authState.permissions = [PERMISSIONS.LEAVE_TYPE_READ];
    renderWithClient(<LeaveTypesDirectory />);
    await screen.findByText("Annual Leave");
    expect(
      screen.queryByRole("button", { name: enMessages.leaveTypes.directory.add }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: enMessages.leaveTypes.directory.rowActions.edit.replace(
          "{name}",
          "Annual Leave",
        ),
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: enMessages.leaveTypes.directory.rowActions.delete.replace(
          "{name}",
          "Annual Leave",
        ),
      }),
    ).not.toBeInTheDocument();
  });

  it("shows load errors with localized messages and retries", async () => {
    mockedGetLeaveTypes.mockRejectedValueOnce(new NetworkError());
    renderWithClient(<LeaveTypesDirectory />);

    expect(
      await screen.findByText(enMessages.leaveTypes.directory.errorTitle),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.leaveTypes.errors.network)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: enMessages.common.retry }));
    expect(await screen.findByText("Annual Leave")).toBeInTheDocument();
  });

  it("shows the empty state when no leave types exist", async () => {
    mockedGetLeaveTypes.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });
    renderWithClient(<LeaveTypesDirectory />);
    expect(
      await screen.findByText(enMessages.leaveTypes.directory.emptyTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.leaveTypes.directory.emptyDescription),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: enMessages.leaveTypes.directory.add }).length,
    ).toBeGreaterThan(0);
  });

  it("validates fields, creates a leave type and invalidates queries", async () => {
    const user = userEvent.setup();
    const created: LeaveType = {
      id: "leave-type-4",
      name: "Maternity Leave",
      code: "MAT",
      description: "Parental leave",
      defaultAnnualDays: 90.5,
      isPaid: true,
      requiresApproval: false,
      isActive: true,
      createdAt: "2026-02-01T00:00:00.000Z",
      updatedAt: "2026-02-01T00:00:00.000Z",
    };
    mockedCreateLeaveType.mockResolvedValue(created);
    const { invalidateSpy } = renderWithClient(<LeaveTypesDirectory />);
    await screen.findByText("Annual Leave");

    await user.click(
      screen.getByRole("button", { name: enMessages.leaveTypes.directory.add }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", {
        name: enMessages.leaveTypes.form.createTitle,
      }),
    ).toBeInTheDocument();

    const nameInput = within(dialog).getByLabelText(
      new RegExp(enMessages.leaveTypes.form.nameLabel),
    );
    const codeInput = within(dialog).getByLabelText(
      new RegExp(enMessages.leaveTypes.form.codeLabel),
    );
    const daysInput = within(dialog).getByLabelText(
      new RegExp(enMessages.leaveTypes.form.defaultAnnualDaysLabel),
    );

    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.leaveTypes.form.submitCreate,
      }),
    );
    expect(
      await within(dialog).findByText(enMessages.leaveTypes.validation.nameRequired),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(enMessages.leaveTypes.validation.codeRequired),
    ).toBeInTheDocument();
    expect(daysInput).toHaveValue(0);
    expect(mockedCreateLeaveType).not.toHaveBeenCalled();

    fireEvent.change(daysInput, { target: { value: "366" } });
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.leaveTypes.form.submitCreate,
      }),
    );
    expect(
      await within(dialog).findByText(
        enMessages.leaveTypes.validation.defaultDaysInvalid
          .replace("{min}", "0")
          .replace("{max}", "365"),
      ),
    ).toBeInTheDocument();
    expect(mockedCreateLeaveType).not.toHaveBeenCalled();

    fireEvent.change(nameInput, { target: { value: "  Maternity Leave  " } });
    fireEvent.change(codeInput, { target: { value: "  mat  " } });
    fireEvent.change(daysInput, { target: { value: "90.5" } });
    fireEvent.change(
      within(dialog).getByLabelText(
        new RegExp(enMessages.leaveTypes.form.descriptionLabel),
      ),
      { target: { value: "  Parental leave  " } },
    );
    await user.click(
      within(dialog).getByRole("switch", {
        name: enMessages.leaveTypes.form.requiresApprovalLabel,
      }),
    );
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.leaveTypes.form.submitCreate,
      }),
    );

    await waitFor(() => {
      expect(mockedCreateLeaveType).toHaveBeenCalledWith({
        name: "Maternity Leave",
        code: "MAT",
        description: "Parental leave",
        defaultAnnualDays: 90.5,
        isPaid: true,
        requiresApproval: false,
        isActive: true,
      });
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.leave.typesAll,
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.analytics.dashboard,
      });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.leaveTypes.form.created);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("surfaces leave type code conflicts inside the form", async () => {
    const user = userEvent.setup();
    mockedCreateLeaveType.mockRejectedValue(
      new ApiError({
        status: 409,
        code: "LEAVE_TYPE_CODE_TAKEN",
        message: "Code already exists",
      }),
    );
    renderWithClient(<LeaveTypesDirectory />);
    await screen.findByText("Annual Leave");

    await user.click(
      screen.getByRole("button", { name: enMessages.leaveTypes.directory.add }),
    );
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.leaveTypes.form.nameLabel)),
      { target: { value: "Duplicate Leave" } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.leaveTypes.form.codeLabel)),
      { target: { value: "ANNUAL" } },
    );
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.leaveTypes.form.submitCreate,
      }),
    );

    expect(
      await within(dialog).findByText(enMessages.leaveTypes.form.saveErrorTitle),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(enMessages.leaveTypes.errors.codes.LEAVE_TYPE_CODE_TAKEN),
    ).toBeInTheDocument();
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("loads a leave type for editing, toggles policies and saves changes", async () => {
    const user = userEvent.setup();
    const updated: LeaveType = {
      ...leaveTypesFixture[1]!,
      description: null,
      isActive: true,
      updatedAt: "2026-02-02T00:00:00.000Z",
    };
    mockedUpdateLeaveType.mockResolvedValue(updated);
    const { invalidateSpy } = renderWithClient(<LeaveTypesDirectory />);
    await screen.findByText("Sick Leave");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.leaveTypes.directory.rowActions.edit.replace(
          "{name}",
          "Sick Leave",
        ),
      }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: enMessages.leaveTypes.form.editTitle }),
    ).toBeInTheDocument();
    const nameInput = within(dialog).getByLabelText(
      new RegExp(enMessages.leaveTypes.form.nameLabel),
    );
    const codeInput = within(dialog).getByLabelText(
      new RegExp(enMessages.leaveTypes.form.codeLabel),
    );
    const daysInput = within(dialog).getByLabelText(
      new RegExp(enMessages.leaveTypes.form.defaultAnnualDaysLabel),
    );
    const descriptionInput = within(dialog).getByLabelText(
      new RegExp(enMessages.leaveTypes.form.descriptionLabel),
    );
    expect(nameInput).toHaveValue("Sick Leave");
    expect(codeInput).toHaveValue("SICK");
    expect(daysInput).toHaveValue(8);
    expect(descriptionInput).toHaveValue("");

    const paidSwitch = within(dialog).getByRole("switch", {
      name: enMessages.leaveTypes.form.isPaidLabel,
    });
    const approvalSwitch = within(dialog).getByRole("switch", {
      name: enMessages.leaveTypes.form.requiresApprovalLabel,
    });
    const activeSwitch = within(dialog).getByRole("switch", {
      name: enMessages.leaveTypes.form.isActiveLabel,
    });
    expect(paidSwitch).toHaveAttribute("aria-checked", "true");
    expect(approvalSwitch).toHaveAttribute("aria-checked", "false");
    expect(activeSwitch).toHaveAttribute("aria-checked", "false");
    await user.click(activeSwitch);
    expect(activeSwitch).toHaveAttribute("aria-checked", "true");

    await user.click(
      within(dialog).getByRole("button", { name: enMessages.leaveTypes.form.submitEdit }),
    );

    await waitFor(() => {
      expect(mockedUpdateLeaveType).toHaveBeenCalledWith("leave-type-2", {
        name: "Sick Leave",
        code: "SICK",
        description: null,
        defaultAnnualDays: 8,
        isPaid: true,
        requiresApproval: false,
        isActive: true,
      });
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.leave.typesAll,
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.analytics.dashboard,
      });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.leaveTypes.form.updated);
  });

  it("confirms and deletes a leave type", async () => {
    const user = userEvent.setup();
    mockedDeleteLeaveType.mockResolvedValue({ deleted: true });
    const { invalidateSpy } = renderWithClient(<LeaveTypesDirectory />);
    await screen.findByText("Casual Leave");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.leaveTypes.directory.rowActions.delete.replace(
          "{name}",
          "Casual Leave",
        ),
      }),
    );
    const confirm = await screen.findByRole("alertdialog");
    expect(
      within(confirm).getByText(
        enMessages.leaveTypes.delete.title.replace("{name}", "Casual Leave"),
      ),
    ).toBeInTheDocument();

    await user.click(
      within(confirm).getByRole("button", { name: enMessages.leaveTypes.delete.confirm }),
    );

    await waitFor(() => {
      expect(mockedDeleteLeaveType).toHaveBeenCalledWith("leave-type-3");
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.leave.typesAll,
      });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.leaveTypes.delete.deleted);
  });

  it("keeps the confirm dialog open and localizes leave-type-in-use conflicts", async () => {
    const user = userEvent.setup();
    mockedDeleteLeaveType.mockRejectedValue(
      new ApiError({
        status: 409,
        code: "LEAVE_TYPE_IN_USE",
        message: "Leave type is in use",
        errors: { requestCount: 4 },
      }),
    );
    renderWithClient(<LeaveTypesDirectory />);
    await screen.findByText("Annual Leave");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.leaveTypes.directory.rowActions.delete.replace(
          "{name}",
          "Annual Leave",
        ),
      }),
    );
    const confirm = await screen.findByRole("alertdialog");
    await user.click(
      within(confirm).getByRole("button", { name: enMessages.leaveTypes.delete.confirm }),
    );

    const message = enMessages.leaveTypes.errors.leaveTypeInUse.replace("{count}", "4");
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.leaveTypes.delete.conflictTitle),
    ).toBeInTheDocument();
    expect(toastError).toHaveBeenCalledWith(message);
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("localizes the directory in Bengali and Hindi", async () => {
    const bn = renderWithClient(<LeaveTypesDirectory />, "bn");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: bnMessages.leaveTypes.header.title,
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Annual Leave")).toBeInTheDocument();
    const bnRow = getLeaveTypeRow("Annual Leave", "bn");
    expect(
      within(bnRow).getByText(bnMessages.leaveTypes.status.active),
    ).toBeInTheDocument();
    expect(
      within(bnRow).getByText(
        bnMessages.leaveTypes.directory.daysValue.replace(
          "{days}",
          formatNumber(12, "bn"),
        ),
      ),
    ).toBeInTheDocument();
    bn.unmount();

    renderWithClient(<LeaveTypesDirectory />, "hi");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: hiMessages.leaveTypes.header.title,
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Annual Leave")).toBeInTheDocument();
    const hiRow = getLeaveTypeRow("Annual Leave", "hi");
    expect(
      within(hiRow).getByText(hiMessages.leaveTypes.status.paid),
    ).toBeInTheDocument();
    expect(
      within(hiRow).getByText(
        hiMessages.leaveTypes.directory.daysValue.replace(
          "{days}",
          formatNumber(12, "hi"),
        ),
      ),
    ).toBeInTheDocument();
  });
});
