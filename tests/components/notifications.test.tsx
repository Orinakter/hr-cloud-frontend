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
import { NotificationsMenu } from "@/components/layout/notifications-menu";
import { NotificationsPage } from "@/features/notifications/notifications-page";
import type { Locale } from "@/i18n/routing";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import { ApiError, NetworkError } from "@/lib/api/errors";
import {
  deleteNotification,
  getNotifications,
  getUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/api/notifications";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { formatDate } from "@/lib/utils/format";
import type { Notification } from "@/types/api";

configure({ asyncUtilTimeout: 5000 });

const authState = vi.hoisted(() => ({
  permissions: [] as string[],
  isAuthenticated: true,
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
    isAuthenticated: authState.isAuthenticated,
  }),
}));

vi.mock("@/lib/api/notifications", () => ({
  getNotifications: vi.fn(),
  getUnreadNotificationCount: vi.fn(),
  markAllNotificationsRead: vi.fn(),
  markNotificationRead: vi.fn(),
  deleteNotification: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

const mockedGetNotifications = vi.mocked(getNotifications);
const mockedGetUnreadNotificationCount = vi.mocked(getUnreadNotificationCount);
const mockedMarkAllNotificationsRead = vi.mocked(markAllNotificationsRead);
const mockedMarkNotificationRead = vi.mocked(markNotificationRead);
const mockedDeleteNotification = vi.mocked(deleteNotification);

const notificationsFixture: Notification[] = [
  {
    id: "notification-1",
    type: "LEAVE_REQUESTED",
    title: "New leave request",
    message: "Ayesha Khan requested annual leave from 2026-01-12 to 2026-01-14.",
    data: { requestId: "req-1" },
    isRead: false,
    readAt: null,
    createdAt: "2026-01-10T09:30:00.000Z",
  },
  {
    id: "notification-2",
    type: "LEAVE_APPROVED",
    title: "Leave request approved",
    message: "Your annual leave request has been approved.",
    data: null,
    isRead: true,
    readAt: "2026-01-11T12:00:00.000Z",
    createdAt: "2026-01-09T08:00:00.000Z",
  },
  {
    id: "notification-3",
    type: "LEAVE_STEP_APPROVED",
    title: "Approval step completed",
    message: "Your leave request passed the department manager review.",
    data: null,
    isRead: false,
    readAt: null,
    createdAt: "2026-01-08T07:15:00.000Z",
  },
];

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
  const invalidateSpy = vi.spyOn(client, "invalidateQueries");
  const view = renderWithIntl(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
    undefined,
    locale,
  );
  return { ...view, client, invalidateSpy };
}

function getNotificationRow(
  title: string,
  locale: Locale = "en",
): HTMLElement {
  const caption = messagesFor(locale).notifications.directory.caption;
  const table = screen.getByRole("table", { name: caption });
  const cell = within(table).getByText(title);
  const row = cell.closest("tr");
  if (!row) {
    throw new Error(`No table row found for ${title}`);
  }
  return row;
}

function markReadLabel(title: string, locale: Locale = "en"): string {
  return messagesFor(
    locale,
  ).notifications.directory.rowActions.markRead.replace("{title}", title);
}

function deleteLabel(title: string, locale: Locale = "en"): string {
  return messagesFor(
    locale,
  ).notifications.directory.rowActions.delete.replace("{title}", title);
}

function menuTriggerName(locale: Locale, unread: number): string {
  const messages = messagesFor(locale).shell.notifications;
  return unread > 0
    ? `${messages.label} — ${messages.unreadCount.replace("{count}", String(unread))}`
    : messages.label;
}

beforeEach(() => {
  vi.clearAllMocks();
  mockedGetNotifications.mockReset();
  mockedGetUnreadNotificationCount.mockReset();
  mockedMarkAllNotificationsRead.mockReset();
  mockedMarkNotificationRead.mockReset();
  mockedDeleteNotification.mockReset();
  authState.permissions = [PERMISSIONS.NOTIFICATION_READ];
  authState.isAuthenticated = true;
  mockedGetNotifications.mockResolvedValue({
    data: notificationsFixture,
    meta: { page: 1, limit: 10, total: 3, totalPages: 1 },
  });
  mockedGetUnreadNotificationCount.mockResolvedValue({ unreadCount: 2 });
});

describe("NotificationsPage", () => {
  it("renders live notifications with status, type, dates and actions", async () => {
    renderWithClient(<NotificationsPage />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: enMessages.notifications.header.title,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.notifications.header.description),
    ).toBeInTheDocument();

    expect(await screen.findByText("New leave request")).toBeInTheDocument();
    expect(screen.getByText("Leave request approved")).toBeInTheDocument();
    expect(screen.getByText("Approval step completed")).toBeInTheDocument();

    const unreadRow = getNotificationRow("New leave request");
    expect(
      within(unreadRow).getByText("LEAVE_REQUESTED"),
    ).toBeInTheDocument();
    expect(
      within(unreadRow).getByText(
        enMessages.notifications.directory.status.unread,
      ),
    ).toBeInTheDocument();
    expect(
      within(unreadRow).getByText(
        formatDate(notificationsFixture[0]!.createdAt, "en"),
      ),
    ).toBeInTheDocument();
    expect(
      within(unreadRow).getByRole("button", {
        name: markReadLabel("New leave request"),
      }),
    ).toBeInTheDocument();
    expect(
      within(unreadRow).getByRole("button", {
        name: deleteLabel("New leave request"),
      }),
    ).toBeInTheDocument();

    const readRow = getNotificationRow("Leave request approved");
    expect(
      within(readRow).getByText(enMessages.notifications.directory.status.read),
    ).toBeInTheDocument();
    expect(
      within(readRow).queryByRole("button", {
        name: markReadLabel("Leave request approved"),
      }),
    ).not.toBeInTheDocument();
    expect(
      within(readRow).getByText(
        formatDate(notificationsFixture[1]!.readAt, "en"),
      ),
    ).toBeInTheDocument();

    expect(mockedGetNotifications).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      sortBy: "createdAt",
      sortOrder: "desc",
    });
    expect(mockedGetUnreadNotificationCount).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(
        screen.getByRole("button", {
          name: enMessages.notifications.actions.markAllRead,
        }),
      ).toBeEnabled();
    });
  });

  it("blocks access without notification:read permission", () => {
    authState.permissions = [];
    renderWithClient(<NotificationsPage />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: enMessages.notifications.access.title,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(enMessages.notifications.access.description).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getByRole("link", {
        name: enMessages.notifications.access.action,
      }),
    ).toHaveAttribute("href", "/dashboard");
    expect(mockedGetNotifications).not.toHaveBeenCalled();
    expect(mockedGetUnreadNotificationCount).not.toHaveBeenCalled();
  });

  it("maps forbidden list errors to the access state", async () => {
    mockedGetNotifications.mockRejectedValueOnce(
      new ApiError({
        status: 403,
        code: "FORBIDDEN",
        message: "Forbidden",
      }),
    );
    renderWithClient(<NotificationsPage />);

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: enMessages.notifications.access.title,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: enMessages.notifications.access.action,
      }),
    ).toHaveAttribute("href", "/dashboard");
  });

  it("searches with debounce and resets to the first page", async () => {
    mockedGetNotifications.mockResolvedValue({
      data: notificationsFixture.slice(0, 2),
      meta: { page: 1, limit: 10, total: 25, totalPages: 3 },
    });
    renderWithClient(<NotificationsPage />);
    await screen.findByText("New leave request");

    fireEvent.click(
      screen.getByRole("button", {
        name: enMessages.common.pagination.nextPage,
      }),
    );
    await waitFor(() => {
      expect(mockedGetNotifications).toHaveBeenLastCalledWith({
        page: 2,
        limit: 10,
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    fireEvent.change(
      screen.getByRole("searchbox", {
        name: enMessages.notifications.directory.searchLabel,
      }),
      { target: { value: "  approved  " } },
    );
    await waitFor(() => {
      expect(mockedGetNotifications).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        search: "approved",
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });
  });

  it("filters by read status", async () => {
    const user = userEvent.setup();
    renderWithClient(<NotificationsPage />);
    await screen.findByText("New leave request");

    await user.click(
      screen.getByRole("combobox", {
        name: enMessages.notifications.directory.unreadLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.notifications.directory.unread.unread,
      }),
    );
    await waitFor(() => {
      expect(mockedGetNotifications).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        unreadOnly: true,
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getByRole("combobox", {
        name: enMessages.notifications.directory.unreadLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.notifications.directory.unread.read,
      }),
    );
    await waitFor(() => {
      expect(mockedGetNotifications).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        unreadOnly: false,
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getByRole("combobox", {
        name: enMessages.notifications.directory.unreadLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.notifications.directory.unread.all,
      }),
    );
    expect(
      screen.getByRole("combobox", {
        name: enMessages.notifications.directory.unreadLabel,
      }),
    ).toHaveTextContent(enMessages.notifications.directory.unread.all);
  });

  it("applies type and date range filters and validates date order", async () => {
    const user = userEvent.setup();
    renderWithClient(<NotificationsPage />);
    await screen.findByText("New leave request");

    const typeInput = screen.getByLabelText(
      enMessages.notifications.directory.typeLabel,
    );
    const fromInput = screen.getByLabelText(
      enMessages.notifications.directory.fromLabel,
    );
    const toInput = screen.getByLabelText(
      enMessages.notifications.directory.toLabel,
    );
    const applyButton = screen.getByRole("button", {
      name: enMessages.notifications.directory.applyFilters,
    });

    fireEvent.change(typeInput, { target: { value: "A".repeat(101) } });
    fireEvent.change(fromInput, { target: { value: "2026-02-02" } });
    fireEvent.change(toInput, { target: { value: "2026-02-01" } });
    await user.click(applyButton);

    expect(
      await screen.findByText(
        enMessages.notifications.validation.typeTooLong.replace(
          "{max}",
          "100",
        ),
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.notifications.validation.fromAfterTo),
    ).toBeInTheDocument();
    expect(typeInput).toHaveAttribute("aria-invalid", "true");
    expect(toInput).toHaveAttribute("aria-invalid", "true");
    expect(mockedGetNotifications).toHaveBeenCalledTimes(1);

    fireEvent.change(typeInput, {
      target: { value: "  LEAVE_APPROVED  " },
    });
    fireEvent.change(fromInput, { target: { value: "2026-01-01" } });
    fireEvent.change(toInput, { target: { value: "2026-01-31" } });
    await user.click(applyButton);

    await waitFor(() => {
      expect(mockedGetNotifications).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        type: "LEAVE_APPROVED",
        from: "2026-01-01",
        to: "2026-01-31",
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });
    expect(typeInput).toHaveValue("LEAVE_APPROVED");
  });

  it("sorts and paginates through notification pages", async () => {
    mockedGetNotifications.mockResolvedValue({
      data: notificationsFixture.slice(0, 2),
      meta: { page: 1, limit: 10, total: 25, totalPages: 3 },
    });
    const user = userEvent.setup();
    renderWithClient(<NotificationsPage />);
    await screen.findByText("New leave request");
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
      expect(mockedGetNotifications).toHaveBeenLastCalledWith({
        page: 3,
        limit: 10,
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getByRole("combobox", {
        name: enMessages.notifications.directory.sortByLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.notifications.directory.sort.type,
      }),
    );
    await waitFor(() => {
      expect(mockedGetNotifications).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        sortBy: "type",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getByRole("combobox", {
        name: enMessages.notifications.directory.sortOrderLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.notifications.directory.order.ascending,
      }),
    );
    await waitFor(() => {
      expect(mockedGetNotifications).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        sortBy: "type",
        sortOrder: "asc",
      });
    });

    await user.click(
      screen.getByRole("combobox", {
        name: enMessages.notifications.directory.sortByLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.notifications.directory.sort.readAt,
      }),
    );
    await waitFor(() => {
      expect(mockedGetNotifications).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        sortBy: "readAt",
        sortOrder: "asc",
      });
    });
  });

  it("shows empty and no-matches states and clears filters", async () => {
    mockedGetNotifications.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });
    mockedGetUnreadNotificationCount.mockResolvedValue({ unreadCount: 0 });
    const user = userEvent.setup();
    renderWithClient(<NotificationsPage />);

    expect(
      await screen.findByText(enMessages.notifications.directory.emptyTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.notifications.directory.emptyDescription),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(
        screen.getByRole("button", {
          name: enMessages.notifications.actions.markAllRead,
        }),
      ).toBeDisabled();
    });

    await user.click(
      screen.getByRole("combobox", {
        name: enMessages.notifications.directory.unreadLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.notifications.directory.unread.unread,
      }),
    );
    expect(
      await screen.findByText(
        enMessages.notifications.directory.noMatchesTitle,
      ),
    ).toBeInTheDocument();

    await user.click(
      screen.getAllByRole("button", {
        name: enMessages.notifications.directory.clearFilters,
      })[0]!,
    );
    expect(
      await screen.findByText(enMessages.notifications.directory.emptyTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("combobox", {
        name: enMessages.notifications.directory.unreadLabel,
      }),
    ).toHaveTextContent(enMessages.notifications.directory.unread.all);
  });

  it("shows load errors with localized messages and retries", async () => {
    mockedGetNotifications.mockRejectedValueOnce(new NetworkError());
    renderWithClient(<NotificationsPage />);

    expect(
      await screen.findByText(enMessages.notifications.directory.errorTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.notifications.errors.network),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: enMessages.common.retry }),
    );
    expect(await screen.findByText("New leave request")).toBeInTheDocument();
  });

  it("marks one notification and all notifications as read, invalidating shared queries", async () => {
    const user = userEvent.setup();
    mockedMarkNotificationRead.mockResolvedValue({
      ...notificationsFixture[0]!,
      isRead: true,
      readAt: "2026-01-10T10:00:00.000Z",
    });
    mockedMarkAllNotificationsRead.mockResolvedValue({ updatedCount: 2 });
    const { invalidateSpy } = renderWithClient(<NotificationsPage />);
    await screen.findByText("New leave request");

    await user.click(
      screen.getByRole("button", {
        name: markReadLabel("New leave request"),
      }),
    );
    await waitFor(() => {
      expect(mockedMarkNotificationRead).toHaveBeenCalledWith("notification-1");
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.notifications.unreadCount,
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.notifications.listAll,
      });
    });
    expect(toastSuccess).toHaveBeenCalledWith(
      enMessages.notifications.actions.markedRead,
    );

    await user.click(
      screen.getByRole("button", {
        name: enMessages.notifications.actions.markAllRead,
      }),
    );
    await waitFor(() => {
      expect(mockedMarkAllNotificationsRead).toHaveBeenCalledTimes(1);
    });
    expect(toastSuccess).toHaveBeenCalledWith(
      enMessages.notifications.actions.markedAllRead,
    );
  });

  it("surfaces localized errors when marking a notification read fails", async () => {
    const user = userEvent.setup();
    mockedMarkNotificationRead.mockRejectedValue(
      new ApiError({
        status: 404,
        code: "NOTIFICATION_NOT_FOUND",
        message: "Not found",
      }),
    );
    renderWithClient(<NotificationsPage />);
    await screen.findByText("New leave request");

    await user.click(
      screen.getByRole("button", {
        name: markReadLabel("New leave request"),
      }),
    );
    await waitFor(() => {
      expect(toastError).toHaveBeenCalledWith(
        enMessages.notifications.actions.markReadFailed,
        {
          description:
            enMessages.notifications.errors.codes.NOTIFICATION_NOT_FOUND,
        },
      );
    });
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("confirms deletion and keeps the dialog open on rejection", async () => {
    const user = userEvent.setup();
    mockedDeleteNotification.mockRejectedValueOnce(
      new ApiError({
        status: 404,
        code: "NOTIFICATION_NOT_FOUND",
        message: "Not found",
      }),
    );
    const { invalidateSpy } = renderWithClient(<NotificationsPage />);
    await screen.findByText("New leave request");

    await user.click(
      screen.getByRole("button", {
        name: deleteLabel("New leave request"),
      }),
    );
    const confirm = await screen.findByRole("alertdialog");
    expect(
      within(confirm).getByText(
        enMessages.notifications.delete.title.replace(
          "{title}",
          "New leave request",
        ),
      ),
    ).toBeInTheDocument();
    expect(
      within(confirm).getByText(
        enMessages.notifications.delete.description.replace(
          "{title}",
          "New leave request",
        ),
      ),
    ).toBeInTheDocument();

    await user.click(
      within(confirm).getByRole("button", {
        name: enMessages.notifications.delete.confirm,
      }),
    );
    expect(
      await screen.findByText(
        enMessages.notifications.delete.errorTitle,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        enMessages.notifications.errors.codes.NOTIFICATION_NOT_FOUND,
      ),
    ).toBeInTheDocument();
    expect(toastError).toHaveBeenCalledWith(
      enMessages.notifications.errors.codes.NOTIFICATION_NOT_FOUND,
    );
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(mockedDeleteNotification).toHaveBeenCalledWith("notification-1");
    expect(toastSuccess).not.toHaveBeenCalled();

    mockedDeleteNotification.mockResolvedValue({ deleted: true });
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", {
        name: enMessages.notifications.delete.confirm,
      }),
    );
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.notifications.unreadCount,
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.notifications.listAll,
      });
    });
    expect(toastSuccess).toHaveBeenCalledWith(
      enMessages.notifications.delete.deleted,
    );
    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });
  });

  it("syncs the topbar unread count and recent popover with directory actions", async () => {
    const user = userEvent.setup();
    const { invalidateSpy } = renderWithClient(
      <>
        <NotificationsMenu />
        <NotificationsPage />
      </>,
    );
    await screen.findByText("New leave request");

    await waitFor(() => {
      expect(
        screen.getByRole("button", {
          name: menuTriggerName("en", 2),
        }),
      ).toBeInTheDocument();
    });

    await user.click(
      screen.getByRole("button", { name: menuTriggerName("en", 2) }),
    );
    await waitFor(() => {
      expect(mockedGetNotifications).toHaveBeenCalledWith({
        page: 1,
        limit: 6,
      });
    });
    const popover = await screen.findByRole("dialog", {
      name: enMessages.shell.notifications.label,
    });
    expect(
      within(popover).getByText("New leave request"),
    ).toBeInTheDocument();

    mockedGetUnreadNotificationCount.mockResolvedValue({ unreadCount: 1 });
    mockedMarkNotificationRead.mockResolvedValue({
      ...notificationsFixture[0]!,
      isRead: true,
      readAt: "2026-01-10T11:00:00.000Z",
    });

    await user.click(
      screen.getByRole("button", {
        name: markReadLabel("New leave request"),
      }),
    );

    await waitFor(() => {
      expect(mockedMarkNotificationRead).toHaveBeenCalledWith("notification-1");
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.notifications.unreadCount,
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.notifications.listAll,
      });
    });
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: menuTriggerName("en", 1) }),
      ).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(mockedGetUnreadNotificationCount).toHaveBeenCalledTimes(2);
    });
    const refreshedTrigger = screen.getByRole("button", {
      name: menuTriggerName("en", 1),
    });
    if (refreshedTrigger.getAttribute("aria-expanded") !== "true") {
      await user.click(refreshedTrigger);
    }
    await waitFor(() => {
      const recentCalls = mockedGetNotifications.mock.calls.filter(
        ([query]) => query?.limit === 6,
      );
      expect(recentCalls.length).toBe(2);
    });
    expect(toastSuccess).toHaveBeenCalledWith(
      enMessages.notifications.actions.markedRead,
    );
  });

  it("localizes the directory in Bengali and Hindi", async () => {
    const bn = renderWithClient(<NotificationsPage />, "bn");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: bnMessages.notifications.header.title,
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText("New leave request")).toBeInTheDocument();
    const bnRow = getNotificationRow("New leave request", "bn");
    expect(
      within(bnRow).getByText(
        bnMessages.notifications.directory.status.unread,
      ),
    ).toBeInTheDocument();
    expect(
      within(bnRow).getByRole("button", {
        name: markReadLabel("New leave request", "bn"),
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: bnMessages.notifications.actions.markAllRead,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: bnMessages.notifications.directory.applyFilters,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("searchbox", {
        name: bnMessages.notifications.directory.searchLabel,
      }),
    ).toBeInTheDocument();
    bn.unmount();

    const hi = renderWithClient(<NotificationsPage />, "hi");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: hiMessages.notifications.header.title,
      }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText("Leave request approved"),
    ).toBeInTheDocument();
    const hiRow = getNotificationRow("Leave request approved", "hi");
    expect(
      within(hiRow).getByText(hiMessages.notifications.directory.status.read),
    ).toBeInTheDocument();
    expect(
      within(hiRow).getByRole("button", {
        name: deleteLabel("Leave request approved", "hi"),
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: hiMessages.notifications.actions.markAllRead,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: hiMessages.notifications.directory.applyFilters,
      }),
    ).toBeInTheDocument();
    hi.unmount();
  });
});
