import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  configure,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render";
import { AuditLogsPage } from "@/features/audit/audit-logs-page";
import type { Locale } from "@/i18n/routing";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import { ApiError, NetworkError } from "@/lib/api/errors";
import { getAuditLog, getAuditLogs } from "@/lib/api/audit-logs";
import { PERMISSIONS } from "@/lib/auth/permissions";
import type { AuditLog, SubscriptionOverview } from "@/types/api";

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

vi.mock("@/lib/api/audit-logs", () => ({
  getAuditLogs: vi.fn(),
  getAuditLog: vi.fn(),
}));

const mockedGetAuditLogs = vi.mocked(getAuditLogs);
const mockedGetAuditLog = vi.mocked(getAuditLog);

const auditLogsFixture: AuditLog[] = [
  {
    id: "log-1",
    action: "EMPLOYEE_CREATED",
    entityType: "Employee",
    entityId: "emp-1",
    metadata: { employeeId: "emp-1", changed: ["name"] },
    ip: "203.0.113.10",
    userAgent: "Mozilla/5.0 Test",
    actorUserId: "user-1",
    actor: {
      id: "user-1",
      name: "Ayesha Rahman",
      email: "ayesha@example.com",
      role: "COMPANY_ADMIN",
    },
    createdAt: "2026-01-10T10:00:00.000Z",
  },
  {
    id: "log-2",
    action: "PAYROLL_PROCESSED",
    entityType: "PayrollRun",
    entityId: null,
    metadata: null,
    ip: null,
    userAgent: null,
    actorUserId: "svc-1",
    actor: null,
    createdAt: "2026-01-11T11:30:00.000Z",
  },
  {
    id: "log-3",
    action: "LEAVE_APPROVED",
    entityType: "LeaveRequest",
    entityId: "leave-9",
    metadata: { days: 2 },
    ip: "198.51.100.7",
    userAgent: "Mozilla/5.0 Test",
    actorUserId: "user-2",
    actor: {
      id: "user-2",
      name: "Imran Hossain",
      email: "imran@example.com",
      role: "HR_MANAGER",
    },
    createdAt: "2026-01-12T09:15:00.000Z",
  },
];

function makeOverview(
  features: SubscriptionOverview["features"],
): SubscriptionOverview {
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

function messagesFor(locale: Locale) {
  return locale === "en"
    ? enMessages
    : locale === "bn"
      ? bnMessages
      : hiMessages;
}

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

function getAuditRow(action: string, locale: Locale = "en"): HTMLElement {
  const messages = messagesFor(locale);
  const table = screen.getByRole("table", {
    name: messages.auditLogs.directory.caption,
  });
  const row = within(table).getByText(action).closest("tr");
  if (!row) {
    throw new Error(`No audit row found for ${action}`);
  }
  return row;
}

beforeEach(() => {
  vi.clearAllMocks();
  mockedGetAuditLogs.mockReset();
  mockedGetAuditLog.mockReset();
  authState.permissions = [PERMISSIONS.AUDIT_READ];
  subscriptionState.overview = makeOverview(["audit_logs"]);
  subscriptionState.isLoading = false;
  mockedGetAuditLogs.mockResolvedValue({
    data: auditLogsFixture,
    meta: { page: 1, limit: 10, total: 3, totalPages: 1 },
  });
});

describe("AuditLogsPage gating", () => {
  it("shows the access state without the audit read permission", () => {
    authState.permissions = [];
    renderWithClient(<AuditLogsPage />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: enMessages.auditLogs.access.title,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(enMessages.auditLogs.access.description).length,
    ).toBeGreaterThan(0);
    expect(mockedGetAuditLogs).not.toHaveBeenCalled();
  });

  it("shows a loading skeleton while subscription data is pending", () => {
    subscriptionState.overview = null;
    subscriptionState.isLoading = true;
    renderWithClient(<AuditLogsPage />);

    expect(screen.getByRole("status")).toHaveTextContent(
      enMessages.auditLogs.loading,
    );
    expect(mockedGetAuditLogs).not.toHaveBeenCalled();
  });

  it("shows the upgrade state when the plan lacks audit logs", () => {
    subscriptionState.overview = makeOverview([]);
    renderWithClient(<AuditLogsPage />);

    expect(
      screen.getByText(enMessages.auditLogs.access.featureTitle),
    ).toBeInTheDocument();
    const link = screen.getByRole("link", {
      name: enMessages.auditLogs.access.featureAction,
    });
    expect(link).toHaveAttribute("href", "/settings/subscription");
    expect(mockedGetAuditLogs).not.toHaveBeenCalled();
  });

  it("maps feature and forbidden list errors to access states", async () => {
    mockedGetAuditLogs.mockRejectedValueOnce(
      new ApiError({
        status: 403,
        code: "FEATURE_NOT_AVAILABLE",
        message: "Feature unavailable",
      }),
    );
    const first = renderWithClient(<AuditLogsPage />);
    expect(
      await screen.findByText(enMessages.auditLogs.access.featureTitle),
    ).toBeInTheDocument();
    first.unmount();

    mockedGetAuditLogs.mockRejectedValueOnce(
      new ApiError({
        status: 403,
        code: "FORBIDDEN",
        message: "Forbidden",
      }),
    );
    renderWithClient(<AuditLogsPage />);
    expect(
      await screen.findByText(enMessages.auditLogs.access.description),
    ).toBeInTheDocument();
  });
});

describe("AuditLogsPage directory", () => {
  it("renders live audit logs with entity, actor, IP and detail actions", async () => {
    renderWithClient(<AuditLogsPage />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: enMessages.auditLogs.header.title,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.auditLogs.header.description),
    ).toBeInTheDocument();

    expect(await screen.findByText("EMPLOYEE_CREATED")).toBeInTheDocument();

    const createdRow = getAuditRow("EMPLOYEE_CREATED");
    expect(within(createdRow).getByText("Employee")).toBeInTheDocument();
    expect(within(createdRow).getByText("emp-1")).toBeInTheDocument();
    expect(within(createdRow).getByText("Ayesha Rahman")).toBeInTheDocument();
    expect(
      within(createdRow).getByText("ayesha@example.com"),
    ).toBeInTheDocument();
    expect(within(createdRow).getByText("203.0.113.10")).toBeInTheDocument();
    expect(
      within(createdRow).getByRole("button", {
        name: enMessages.auditLogs.directory.rowActions.view.replace(
          "{action}",
          "EMPLOYEE_CREATED",
        ),
      }),
    ).toBeInTheDocument();

    const payrollRow = getAuditRow("PAYROLL_PROCESSED");
    expect(
      within(payrollRow).getByText(
        enMessages.auditLogs.directory.noEntityId,
      ),
    ).toBeInTheDocument();
    expect(within(payrollRow).getByText("svc-1")).toBeInTheDocument();

    expect(mockedGetAuditLogs).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      sortBy: "createdAt",
      sortOrder: "desc",
    });
  });

  it("submits trimmed filters, validates date range and clears filters", async () => {
    const user = userEvent.setup();
    renderWithClient(<AuditLogsPage />);
    await screen.findByText("EMPLOYEE_CREATED");

    const fromInput = screen.getByLabelText(
      enMessages.auditLogs.directory.fromLabel,
    );
    const toInput = screen.getByLabelText(enMessages.auditLogs.directory.toLabel);
    fireEvent.change(fromInput, { target: { value: "2026-02-10" } });
    fireEvent.change(toInput, { target: { value: "2026-02-01" } });
    await user.click(
      screen.getByRole("button", {
        name: enMessages.auditLogs.directory.applyFilters,
      }),
    );
    expect(
      await screen.findByText(enMessages.auditLogs.validation.fromAfterTo),
    ).toBeInTheDocument();

    fireEvent.change(fromInput, { target: { value: "2026-01-01" } });
    fireEvent.change(toInput, { target: { value: "2026-01-31" } });
    fireEvent.change(
      screen.getByLabelText(enMessages.auditLogs.directory.actionLabel),
      { target: { value: "  EMPLOYEE_CREATED  " } },
    );
    fireEvent.change(
      screen.getByLabelText(enMessages.auditLogs.directory.entityTypeLabel),
      { target: { value: "  Employee  " } },
    );
    fireEvent.change(
      screen.getByLabelText(enMessages.auditLogs.directory.entityIdLabel),
      { target: { value: "  emp-1  " } },
    );
    fireEvent.change(
      screen.getByLabelText(enMessages.auditLogs.directory.actorLabel),
      { target: { value: "  user-1  " } },
    );
    await user.click(
      screen.getByRole("button", {
        name: enMessages.auditLogs.directory.applyFilters,
      }),
    );
    await waitFor(() => {
      expect(mockedGetAuditLogs).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        action: "EMPLOYEE_CREATED",
        entityType: "Employee",
        entityId: "emp-1",
        actorUserId: "user-1",
        from: "2026-01-01",
        to: "2026-01-31",
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getAllByRole("button", {
        name: enMessages.auditLogs.directory.clearFilters,
      })[0]!,
    );
    await waitFor(() => {
      expect(
        screen.getByLabelText(enMessages.auditLogs.directory.actionLabel),
      ).toHaveValue("");
    });
    expect(
      screen.getByLabelText(enMessages.auditLogs.directory.fromLabel),
    ).toHaveValue("");
    expect(
      screen.queryByRole("button", {
        name: enMessages.auditLogs.directory.clearFilters,
      }),
    ).not.toBeInTheDocument();
  });

  it("searches with debounce and resets to the first page", async () => {
    mockedGetAuditLogs.mockResolvedValue({
      data: auditLogsFixture.slice(0, 2),
      meta: { page: 1, limit: 10, total: 15, totalPages: 2 },
    });
    renderWithClient(<AuditLogsPage />);
    await screen.findByText("EMPLOYEE_CREATED");

    fireEvent.click(
      screen.getByRole("button", {
        name: enMessages.common.pagination.nextPage,
      }),
    );
    await waitFor(() => {
      expect(mockedGetAuditLogs).toHaveBeenLastCalledWith({
        page: 2,
        limit: 10,
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    fireEvent.change(
      screen.getByRole("searchbox", {
        name: enMessages.auditLogs.directory.searchLabel,
      }),
      { target: { value: "  payroll  " } },
    );
    await waitFor(() => {
      expect(mockedGetAuditLogs).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        search: "payroll",
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });
  });

  it("sorts and paginates through audit log pages", async () => {
    mockedGetAuditLogs.mockResolvedValue({
      data: auditLogsFixture.slice(0, 2),
      meta: { page: 1, limit: 10, total: 25, totalPages: 3 },
    });
    const user = userEvent.setup();
    renderWithClient(<AuditLogsPage />);
    await screen.findByText("EMPLOYEE_CREATED");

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
      expect(mockedGetAuditLogs).toHaveBeenLastCalledWith({
        page: 3,
        limit: 10,
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getByRole("combobox", {
        name: enMessages.auditLogs.directory.sortByLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.auditLogs.directory.sort.action,
      }),
    );
    await waitFor(() => {
      expect(mockedGetAuditLogs).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        sortBy: "action",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getByRole("combobox", {
        name: enMessages.auditLogs.directory.sortOrderLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.auditLogs.directory.order.ascending,
      }),
    );
    await waitFor(() => {
      expect(mockedGetAuditLogs).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        sortBy: "action",
        sortOrder: "asc",
      });
    });
  });

  it("shows empty and no-match states and recovers after clearing filters", async () => {
    mockedGetAuditLogs.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });
    const user = userEvent.setup();
    renderWithClient(<AuditLogsPage />);
    expect(
      await screen.findByText(enMessages.auditLogs.directory.emptyTitle),
    ).toBeInTheDocument();

    fireEvent.change(
      screen.getByLabelText(enMessages.auditLogs.directory.actionLabel),
      { target: { value: "EMPLOYEE_CREATED" } },
    );
    await user.click(
      screen.getByRole("button", {
        name: enMessages.auditLogs.directory.applyFilters,
      }),
    );
    expect(
      await screen.findByText(enMessages.auditLogs.directory.noMatchesTitle),
    ).toBeInTheDocument();

    await user.click(
      screen.getAllByRole("button", {
        name: enMessages.auditLogs.directory.clearFilters,
      })[0]!,
    );
    expect(
      await screen.findByText(enMessages.auditLogs.directory.emptyTitle),
    ).toBeInTheDocument();
  });

  it("shows a localized error with retry when loading fails", async () => {
    mockedGetAuditLogs.mockRejectedValueOnce(new NetworkError());
    const user = userEvent.setup();
    renderWithClient(<AuditLogsPage />);

    expect(
      await screen.findByText(enMessages.auditLogs.directory.errorTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.auditLogs.errors.network),
    ).toBeInTheDocument();

    mockedGetAuditLogs.mockResolvedValueOnce({
      data: auditLogsFixture,
      meta: { page: 1, limit: 10, total: 3, totalPages: 1 },
    });
    await user.click(
      screen.getByRole("button", { name: enMessages.common.retry }),
    );
    expect(await screen.findByText("EMPLOYEE_CREATED")).toBeInTheDocument();
  });

  it("renders localized Bengali and Hindi copy", async () => {
    const { unmount } = renderWithClient(<AuditLogsPage />, "bn");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: bnMessages.auditLogs.header.title,
      }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(bnMessages.auditLogs.directory.caption, {
        selector: "caption",
      }),
    ).toBeInTheDocument();
    unmount();

    renderWithClient(<AuditLogsPage />, "hi");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: hiMessages.auditLogs.header.title,
      }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(hiMessages.auditLogs.directory.caption, {
        selector: "caption",
      }),
    ).toBeInTheDocument();
  });
});

describe("AuditLogDetailSheet", () => {
  async function openLog(action: string) {
    const user = userEvent.setup();
    renderWithClient(<AuditLogsPage />);
    await screen.findByText(action);
    await user.click(
      within(getAuditRow(action)).getByRole("button", {
        name: enMessages.auditLogs.directory.rowActions.view.replace(
          "{action}",
          action,
        ),
      }),
    );
    return screen.findByRole("dialog");
  }

  it("loads detail data, actor and metadata in the drawer", async () => {
    mockedGetAuditLog.mockResolvedValue(auditLogsFixture[0]!);
    const dialog = await openLog("EMPLOYEE_CREATED");
    const scoped = within(dialog);

    expect(
      scoped.getByRole("heading", {
        name: enMessages.auditLogs.detail.title,
      }),
    ).toBeInTheDocument();
    expect(mockedGetAuditLog).toHaveBeenCalledWith("log-1");
    expect(await scoped.findByText("Ayesha Rahman")).toBeInTheDocument();
    expect(scoped.getByText("ayesha@example.com")).toBeInTheDocument();
    expect(
      scoped.getByText(enMessages.common.roles.companyAdmin),
    ).toBeInTheDocument();
    expect(scoped.getByText("203.0.113.10")).toBeInTheDocument();
    expect(scoped.getByText("Mozilla/5.0 Test")).toBeInTheDocument();
    expect(scoped.getAllByText("EMPLOYEE_CREATED").length).toBeGreaterThan(0);
    expect(scoped.getByText("emp-1")).toBeInTheDocument();

    const metadata = scoped.getByLabelText(
      enMessages.auditLogs.detail.metadataLabel,
    );
    expect(metadata.textContent).toBe(
      JSON.stringify(
        { employeeId: "emp-1", changed: ["name"] },
        null,
        2,
      ),
    );
  });

  it("handles null metadata and missing actor without fabricating fields", async () => {
    mockedGetAuditLog.mockResolvedValue(auditLogsFixture[1]!);
    const dialog = await openLog("PAYROLL_PROCESSED");
    const scoped = within(dialog);

    expect(
      await scoped.findByText(enMessages.auditLogs.detail.noMetadata),
    ).toBeInTheDocument();
    expect(
      scoped.getAllByText(enMessages.auditLogs.detail.notAvailable).length,
    ).toBeGreaterThan(0);
    expect(scoped.getAllByText("svc-1").length).toBeGreaterThan(0);
  });

  it("shows the not-found state when the entry no longer exists", async () => {
    mockedGetAuditLog.mockRejectedValue(
      new ApiError({
        status: 404,
        code: "AUDIT_LOG_NOT_FOUND",
        message: "Audit log not found",
      }),
    );
    const dialog = await openLog("EMPLOYEE_CREATED");
    const scoped = within(dialog);

    expect(
      await scoped.findByText(enMessages.auditLogs.detail.notFoundTitle),
    ).toBeInTheDocument();
    expect(
      scoped.getByText(enMessages.auditLogs.detail.notFoundDescription),
    ).toBeInTheDocument();
  });

  it("retries detail loading after a failure", async () => {
    mockedGetAuditLog.mockRejectedValueOnce(new NetworkError());
    const dialog = await openLog("EMPLOYEE_CREATED");
    const scoped = within(dialog);

    expect(
      await scoped.findByText(enMessages.auditLogs.detail.errorTitle),
    ).toBeInTheDocument();
    expect(
      scoped.getByText(enMessages.auditLogs.errors.network),
    ).toBeInTheDocument();

    mockedGetAuditLog.mockResolvedValueOnce(auditLogsFixture[0]!);
    const user = userEvent.setup();
    await user.click(
      scoped.getByRole("button", { name: enMessages.common.retry }),
    );
    expect(
      await scoped.findByText(enMessages.auditLogs.detail.metadataTitle),
    ).toBeInTheDocument();
    expect(await scoped.findByText("Ayesha Rahman")).toBeInTheDocument();
  });
});
