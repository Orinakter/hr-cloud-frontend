import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { configure, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render";
import type { Locale } from "@/i18n/routing";
import { LOCALE_LABELS } from "@/i18n/routing";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import { ApiError, NetworkError } from "@/lib/api/errors";
import { getSessions, revokeSession } from "@/lib/api/auth";
import { deactivateUser, getUsers, inviteUser, updateUser } from "@/lib/api/users";
import { uploadAvatar } from "@/lib/api/documents";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { formatDate, formatDateOnly, formatDateTime } from "@/lib/utils/format";
import type {
  OrganizationSummary,
  PublicUser,
  SessionInfo,
  UserRecord,
} from "@/types/api";
import { SettingsHub } from "@/features/settings/settings-hub";
import { SettingsProfilePage } from "@/features/settings/settings-profile-page";
import { SettingsRolesPage } from "@/features/settings/settings-roles-page";
import { getRolePermissionEntries } from "@/features/settings/settings-config";
import { UsersPage } from "@/features/users/users-page";

configure({ asyncUtilTimeout: 5000 });

const routerReplace = vi.hoisted(() => vi.fn());
const pathnameState = vi.hoisted(() => ({ value: "/settings/profile" }));
const clipboardWriteText = vi.hoisted(() =>
  vi.fn<() => Promise<void>>(async () => undefined),
);
const toastSuccess = vi.hoisted(() => vi.fn());
const toastError = vi.hoisted(() => vi.fn());

const authState = vi.hoisted(() => ({
  user: null as PublicUser | null,
  organization: null as OrganizationSummary | null,
  permissions: [] as string[],
  isPlatformOwner: false,
  logout: (async () => undefined) as (allDevices?: boolean) => Promise<void>,
  updateLocale: (async () => undefined) as (locale: Locale) => Promise<void>,
  reloadSession: async () => undefined,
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
  useRouter: () => ({ replace: routerReplace, push: vi.fn(), back: vi.fn() }),
  usePathname: () => pathnameState.value,
}));

vi.mock("@/lib/auth/auth-context", () => ({
  useAuth: () => ({
    user: authState.user,
    organization: authState.organization,
    permissions: authState.permissions,
    isPlatformOwner: authState.isPlatformOwner,
    can: (permission: string) => authState.permissions.includes(permission),
    logout: authState.logout,
    updateLocale: authState.updateLocale,
    reloadSession: authState.reloadSession,
  }),
}));

vi.mock("@/lib/api/auth", () => ({
  getSessions: vi.fn(),
  revokeSession: vi.fn(),
}));

vi.mock("@/lib/api/users", () => ({
  getUsers: vi.fn(),
  inviteUser: vi.fn(),
  updateUser: vi.fn(),
  deactivateUser: vi.fn(),
}));

vi.mock("@/lib/api/documents", () => ({
  uploadAvatar: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

const mockedGetSessions = vi.mocked(getSessions);
const mockedRevokeSession = vi.mocked(revokeSession);
const mockedGetUsers = vi.mocked(getUsers);
const mockedInviteUser = vi.mocked(inviteUser);
const mockedUpdateUser = vi.mocked(updateUser);
const mockedDeactivateUser = vi.mocked(deactivateUser);
const mockedUploadAvatar = vi.mocked(uploadAvatar);

const currentUser: PublicUser = {
  id: "user-1",
  email: "ayesha@example.com",
  name: "Ayesha Rahman",
  role: "COMPANY_ADMIN",
  organizationId: "org-1",
  locale: "en",
  avatarUrl: null,
  emailVerified: true,
  isActive: true,
  employeeId: null,
  departmentId: null,
  createdAt: "2025-03-15T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const organization: OrganizationSummary = {
  id: "org-1",
  name: "Northwind Labs",
  slug: "northwind-labs",
};

const bobUser: UserRecord = {
  ...currentUser,
  id: "user-2",
  email: "bob@company.com",
  name: "Bob Smith",
  role: "HR_MANAGER",
  emailVerified: false,
  isActive: false,
  createdAt: "2025-06-01T00:00:00.000Z",
};

const charlieUser: UserRecord = {
  ...currentUser,
  id: "user-3",
  email: "charlie@company.com",
  name: "Charlie Day",
  role: "EMPLOYEE",
  emailVerified: true,
  isActive: true,
  createdAt: "2025-09-10T00:00:00.000Z",
};

const usersFixture: UserRecord[] = [currentUser, bobUser, charlieUser];

const sessionsFixture: SessionInfo[] = [
  {
    id: "family-current",
    current: true,
    ip: "203.0.113.5",
    userAgent: "Chrome on Windows",
    createdAt: "2026-02-01T08:00:00.000Z",
    expiresAt: "2026-02-08T08:00:00.000Z",
  },
  {
    id: "family-other",
    current: false,
    ip: null,
    userAgent: null,
    createdAt: "2026-01-20T09:30:00.000Z",
    expiresAt: "2026-01-27T09:30:00.000Z",
  },
];

const ADMIN_PERMISSIONS = [
  PERMISSIONS.USER_READ,
  PERMISSIONS.USER_MANAGE,
  PERMISSIONS.ORG_READ,
  PERMISSIONS.SUBSCRIPTION_READ,
];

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

function makeApiError(status: number, code: string, message = "Error"): ApiError {
  return new ApiError({ status, code, message });
}

function getUserRow(name: string, locale: Locale = "en"): HTMLElement {
  const caption =
    locale === "en"
      ? enMessages.settings.users.directory.caption
      : locale === "bn"
        ? bnMessages.settings.users.directory.caption
        : hiMessages.settings.users.directory.caption;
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
  mockedGetSessions.mockReset();
  mockedRevokeSession.mockReset();
  mockedGetUsers.mockReset();
  mockedInviteUser.mockReset();
  mockedUpdateUser.mockReset();
  mockedDeactivateUser.mockReset();
  mockedUploadAvatar.mockReset();

  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: clipboardWriteText },
  });

  routerReplace.mockReset();
  clipboardWriteText.mockReset();
  clipboardWriteText.mockResolvedValue(undefined);
  pathnameState.value = "/settings/profile";

  authState.user = currentUser;
  authState.organization = organization;
  authState.permissions = [...ADMIN_PERMISSIONS];
  authState.isPlatformOwner = false;
  authState.logout = vi.fn(async () => undefined);
  authState.updateLocale = vi.fn(async () => undefined);
  authState.reloadSession = vi.fn(async () => undefined);

  mockedGetSessions.mockResolvedValue(sessionsFixture);
  mockedRevokeSession.mockResolvedValue({ revoked: true });
  mockedGetUsers.mockResolvedValue({
    data: usersFixture,
    meta: { page: 1, limit: 20, total: usersFixture.length, totalPages: 1 },
  });
  mockedUpdateUser.mockResolvedValue({ ...bobUser, isActive: true });
  mockedDeactivateUser.mockResolvedValue({ ...charlieUser, isActive: false });
});

describe("SettingsHub", () => {
  it("shows settings cards allowed by permission and links to destinations", () => {
    renderWithClient(<SettingsHub />);

    expect(
      screen.getByRole("heading", { level: 1, name: enMessages.settings.hub.title }),
    ).toBeInTheDocument();
    expect(screen.getByText(organization.name)).toBeInTheDocument();

    const open = (title: string) =>
      enMessages.settings.hub.openCard.replace("{title}", title);
    expect(
      screen.getByRole("link", {
        name: open(enMessages.settings.hub.cards.profile.title),
      }),
    ).toHaveAttribute("href", "/settings/profile");
    expect(
      screen.getByRole("link", {
        name: open(enMessages.settings.hub.cards.users.title),
      }),
    ).toHaveAttribute("href", "/settings/users");
    expect(
      screen.getByRole("link", {
        name: open(enMessages.settings.hub.cards.roles.title),
      }),
    ).toHaveAttribute("href", "/settings/roles");
    expect(
      screen.getByRole("link", {
        name: open(enMessages.settings.hub.cards.organization.title),
      }),
    ).toHaveAttribute("href", "/organization");
    expect(
      screen.getByRole("link", {
        name: open(enMessages.settings.hub.cards.subscription.title),
      }),
    ).toHaveAttribute("href", "/settings/subscription");
    expect(
      screen.queryByRole("link", {
        name: open(enMessages.settings.hub.cards.platform.title),
      }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(enMessages.settings.hub.cards.roles.readOnly)).toBeInTheDocument();
  });

  it("hides restricted cards for employees and shows the platform console for platform owners", () => {
    authState.user = { ...currentUser, role: "EMPLOYEE", organizationId: null };
    authState.organization = null;
    authState.permissions = [PERMISSIONS.SETTINGS_READ, PERMISSIONS.ORG_READ];
    const employeeView = renderWithClient(<SettingsHub />);

    const open = (title: string) =>
      enMessages.settings.hub.openCard.replace("{title}", title);
    expect(
      screen.getByRole("link", {
        name: open(enMessages.settings.hub.cards.profile.title),
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: open(enMessages.settings.hub.cards.organization.title),
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", {
        name: open(enMessages.settings.hub.cards.users.title),
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", {
        name: open(enMessages.settings.hub.cards.roles.title),
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", {
        name: open(enMessages.settings.hub.cards.subscription.title),
      }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(enMessages.settings.hub.noOrganization)).toBeInTheDocument();
    employeeView.unmount();

    authState.user = { ...currentUser, role: "PLATFORM_OWNER", organizationId: null };
    authState.organization = null;
    authState.permissions = [PERMISSIONS.PLATFORM_MANAGE];
    authState.isPlatformOwner = true;
    renderWithClient(<SettingsHub />);

    expect(
      screen.getByRole("link", {
        name: open(enMessages.settings.hub.cards.platform.title),
      }),
    ).toHaveAttribute("href", "/platform");
    expect(
      screen.getByRole("link", {
        name: open(enMessages.settings.hub.cards.profile.title),
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", {
        name: open(enMessages.settings.hub.cards.users.title),
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", {
        name: open(enMessages.settings.hub.cards.organization.title),
      }),
    ).not.toBeInTheDocument();
  });

  it("localizes settings hub cards in Bengali and Hindi", () => {
    const bn = renderWithClient(<SettingsHub />, "bn");
    expect(
      screen.getByRole("heading", { level: 1, name: bnMessages.settings.hub.title }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(bnMessages.settings.hub.cards.profile.title),
    ).toBeInTheDocument();
    bn.unmount();

    renderWithClient(<SettingsHub />, "hi");
    expect(
      screen.getByRole("heading", { level: 1, name: hiMessages.settings.hub.title }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(hiMessages.settings.hub.cards.users.title),
    ).toBeInTheDocument();
  });
});

describe("SettingsProfilePage", () => {
  it("renders account details, avatar card, locale selector and active sessions", async () => {
    renderWithClient(<SettingsProfilePage />);

    expect(
      screen.getByRole("heading", { level: 1, name: enMessages.settings.profile.title }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(currentUser.name).length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText(currentUser.email).length).toBeGreaterThan(0);
    expect(screen.getAllByText(enMessages.common.roles.companyAdmin).length).toBeGreaterThan(0);
    expect(screen.getByText(organization.name)).toBeInTheDocument();
    expect(
      screen.getByText(formatDateOnly(currentUser.createdAt, "en")),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.settings.profile.account.emailVerified)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: enMessages.documents.avatar.title }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: enMessages.settings.profile.locale.title }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("combobox", { name: enMessages.settings.profile.locale.label }),
    ).toBeInTheDocument();

    expect(await screen.findByText("Chrome on Windows")).toBeInTheDocument();
    expect(screen.getByText(enMessages.settings.profile.sessions.currentBadge)).toBeInTheDocument();
    expect(screen.getByText(enMessages.settings.profile.sessions.unknownDevice)).toBeInTheDocument();
    expect(
      screen.getAllByText(enMessages.settings.profile.sessions.unknownIp).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(formatDateTime(sessionsFixture[0]!.createdAt, "en")).length,
    ).toBeGreaterThan(0);
  });

  it("updates the account locale and navigates to the localized profile route", async () => {
    const user = userEvent.setup();
    renderWithClient(<SettingsProfilePage />);
    await screen.findByText("Chrome on Windows");

    await user.click(
      screen.getByRole("combobox", { name: enMessages.settings.profile.locale.label }),
    );
    await user.click(await screen.findByRole("option", { name: LOCALE_LABELS.bn }));

    await waitFor(() => {
      expect(authState.updateLocale).toHaveBeenCalledWith("bn");
    });
    expect(document.cookie).toContain("NEXT_LOCALE=bn");
    expect(toastSuccess).toHaveBeenCalledWith(
      enMessages.settings.profile.locale.updated,
    );
    expect(routerReplace).toHaveBeenCalledWith("/settings/profile", { locale: "bn" });
  });

  it("keeps the current locale and surfaces localized errors when updateLocale fails", async () => {
    const user = userEvent.setup();
    authState.updateLocale = vi.fn(async () => {
      throw makeApiError(403, "FORBIDDEN", "Forbidden");
    });
    renderWithClient(<SettingsProfilePage />);
    await screen.findByText("Chrome on Windows");

    await user.click(
      screen.getByRole("combobox", { name: enMessages.settings.profile.locale.label }),
    );
    await user.click(await screen.findByRole("option", { name: LOCALE_LABELS.hi }));

    expect(
      await screen.findByText(enMessages.settings.errors.codes.FORBIDDEN),
    ).toBeInTheDocument();
    expect(routerReplace).not.toHaveBeenCalled();
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("revokes a non-current session and refreshes the sessions list", async () => {
    const user = userEvent.setup();
    const { invalidateSpy } = renderWithClient(<SettingsProfilePage />);
    await screen.findByText("Chrome on Windows");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.settings.profile.sessions.revokeAria.replace(
          "{device}",
          enMessages.settings.profile.sessions.unknownDevice,
        ),
      }),
    );
    const confirm = await screen.findByRole("alertdialog");
    expect(
      within(confirm).getByText(enMessages.settings.profile.sessions.revokeTitle),
    ).toBeInTheDocument();
    await user.click(
      within(confirm).getByRole("button", {
        name: enMessages.settings.profile.sessions.revokeConfirm,
      }),
    );

    await waitFor(() => {
      expect(mockedRevokeSession).toHaveBeenCalledWith("family-other");
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.auth.sessions });
    });
    expect(toastSuccess).toHaveBeenCalledWith(
      enMessages.settings.profile.sessions.revoked,
    );
    await waitFor(() => {
      expect(mockedGetSessions).toHaveBeenCalledTimes(2);
    });
  });

  it("keeps the revoke dialog open and surfaces SESSION_NOT_FOUND errors", async () => {
    const user = userEvent.setup();
    mockedRevokeSession.mockRejectedValueOnce(
      makeApiError(404, "SESSION_NOT_FOUND", "Session not found"),
    );
    renderWithClient(<SettingsProfilePage />);
    await screen.findByText("Chrome on Windows");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.settings.profile.sessions.revokeAria.replace(
          "{device}",
          enMessages.settings.profile.sessions.unknownDevice,
        ),
      }),
    );
    const confirm = await screen.findByRole("alertdialog");
    await user.click(
      within(confirm).getByRole("button", {
        name: enMessages.settings.profile.sessions.revokeConfirm,
      }),
    );

    const message = enMessages.settings.errors.codes.SESSION_NOT_FOUND;
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.settings.profile.sessions.revokeErrorTitle),
    ).toBeInTheDocument();
    expect(toastError).toHaveBeenCalledWith(message);
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("signs out the current device and signs out all devices through auth context", async () => {
    const user = userEvent.setup();
    renderWithClient(<SettingsProfilePage />);
    await screen.findByText("Chrome on Windows");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.settings.profile.sessions.signOutCurrent,
      }),
    );
    let confirm = await screen.findByRole("alertdialog");
    expect(
      within(confirm).getByText(
        enMessages.settings.profile.sessions.signOutCurrentTitle,
      ),
    ).toBeInTheDocument();
    await user.click(
      within(confirm).getByRole("button", {
        name: enMessages.settings.profile.sessions.signOutCurrentConfirm,
      }),
    );
    await waitFor(() => {
      expect(authState.logout).toHaveBeenCalledTimes(1);
    });
    expect(authState.logout).toHaveBeenCalledWith();
    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });

    await user.click(
      screen.getByRole("button", {
        name: enMessages.settings.profile.sessions.signOutAll,
      }),
    );
    confirm = await screen.findByRole("alertdialog");
    expect(
      within(confirm).getByText(enMessages.settings.profile.sessions.signOutAllTitle),
    ).toBeInTheDocument();
    await user.click(
      within(confirm).getByRole("button", {
        name: enMessages.settings.profile.sessions.signOutAllConfirm,
      }),
    );
    await waitFor(() => {
      expect(authState.logout).toHaveBeenCalledWith(true);
    });
  });

  it("shows the sessions error state with retry", async () => {
    mockedGetSessions.mockRejectedValueOnce(new NetworkError());
    renderWithClient(<SettingsProfilePage />);

    expect(
      await screen.findByText(enMessages.settings.profile.sessions.errorTitle),
    ).toBeInTheDocument();
    expect(screen.getAllByText(enMessages.settings.errors.network).length).toBeGreaterThan(0);
    mockedGetSessions.mockResolvedValueOnce(sessionsFixture);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: enMessages.common.retry }));
    expect(await screen.findByText("Chrome on Windows")).toBeInTheDocument();
  });
});

describe("UsersPage", () => {
  it("denies access without user:read permission", () => {
    authState.permissions = [PERMISSIONS.SETTINGS_READ];
    renderWithClient(<UsersPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: enMessages.settings.users.access.title }),
    ).toBeInTheDocument();
    expect(mockedGetUsers).not.toHaveBeenCalled();
  });

  it("renders the directory with roles, statuses, dates and row actions", async () => {
    renderWithClient(<UsersPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: enMessages.settings.users.title }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Bob Smith")).toBeInTheDocument();
    expect(screen.getByText("Charlie Day")).toBeInTheDocument();

    const adminRow = getUserRow(currentUser.name);
    expect(within(adminRow).getByText(enMessages.settings.users.directory.you)).toBeInTheDocument();
    expect(within(adminRow).getByText(enMessages.settings.users.directory.verified)).toBeInTheDocument();
    expect(within(adminRow).getByText(enMessages.settings.users.directory.active)).toBeInTheDocument();
    expect(within(adminRow).getByText(enMessages.common.roles.companyAdmin)).toBeInTheDocument();
    expect(
      within(adminRow).getByText(
        formatDate(currentUser.createdAt, "en", {
          year: "numeric",
          month: "short",
          day: "numeric",
        }),
      ),
    ).toBeInTheDocument();
    expect(
      within(adminRow).getByRole("button", {
        name: enMessages.settings.users.directory.rowActions.edit.replace(
          "{name}",
          currentUser.name,
        ),
      }),
    ).toBeInTheDocument();
    expect(
      within(adminRow).queryByRole("button", {
        name: enMessages.settings.users.directory.rowActions.deactivate.replace(
          "{name}",
          currentUser.name,
        ),
      }),
    ).not.toBeInTheDocument();

    const bobRow = getUserRow("Bob Smith");
    expect(within(bobRow).getByText("bob@company.com")).toBeInTheDocument();
    expect(within(bobRow).getByText(enMessages.settings.users.directory.unverified)).toBeInTheDocument();
    expect(within(bobRow).getByText(enMessages.settings.users.directory.inactive)).toBeInTheDocument();
    expect(within(bobRow).getByText(enMessages.common.roles.hrManager)).toBeInTheDocument();
    expect(
      within(bobRow).getByRole("button", {
        name: enMessages.settings.users.directory.rowActions.reactivate.replace(
          "{name}",
          "Bob Smith",
        ),
      }),
    ).toBeInTheDocument();

    const charlieRow = getUserRow("Charlie Day");
    expect(
      within(charlieRow).getByText(enMessages.common.roles.employee),
    ).toBeInTheDocument();
    expect(
      within(charlieRow).getByRole("button", {
        name: enMessages.settings.users.directory.rowActions.deactivate.replace(
          "{name}",
          "Charlie Day",
        ),
      }),
    ).toBeInTheDocument();
  });

  it("hides management controls when the user only has user:read", async () => {
    authState.permissions = [PERMISSIONS.USER_READ];
    renderWithClient(<UsersPage />);
    await screen.findByText("Bob Smith");

    expect(
      screen.queryByRole("button", { name: enMessages.settings.users.directory.invite }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: enMessages.settings.users.directory.rowActions.edit.replace(
          "{name}",
          "Bob Smith",
        ),
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: enMessages.settings.users.directory.rowActions.deactivate.replace(
          "{name}",
          "Charlie Day",
        ),
      }),
    ).not.toBeInTheDocument();
  });

  it("maps forbidden directory errors to the access state", async () => {
    mockedGetUsers.mockRejectedValueOnce(makeApiError(403, "FORBIDDEN", "Forbidden"));
    renderWithClient(<UsersPage />);

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: enMessages.settings.users.access.title,
      }),
    ).toBeInTheDocument();
  });

  it("sends search, filter, sort and pagination parameters to the API", async () => {
    const user = userEvent.setup();
    renderWithClient(<UsersPage />);
    await screen.findByText("Bob Smith");

    await user.type(
      screen.getByRole("searchbox", {
        name: enMessages.settings.users.directory.searchLabel,
      }),
      "bob",
    );
    await waitFor(() => {
      expect(mockedGetUsers).toHaveBeenCalledWith(
        expect.objectContaining({ page: 1, limit: 20, search: "bob" }),
      );
    });

    await user.click(
      screen.getByRole("combobox", { name: enMessages.settings.users.directory.roleLabel }),
    );
    await user.click(await screen.findByRole("option", { name: enMessages.common.roles.hrManager }));
    await waitFor(() => {
      expect(mockedGetUsers).toHaveBeenCalledWith(
        expect.objectContaining({ search: "bob", role: "HR_MANAGER" }),
      );
    });

    await user.click(
      screen.getByRole("combobox", {
        name: enMessages.settings.users.directory.statusLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.settings.users.directory.statusInactive,
      }),
    );
    await waitFor(() => {
      expect(mockedGetUsers).toHaveBeenCalledWith(
        expect.objectContaining({ role: "HR_MANAGER", isActive: false }),
      );
    });

    await user.click(
      screen.getByRole("combobox", { name: enMessages.settings.users.directory.sortByLabel }),
    );
    await user.click(
      await screen.findByRole("option", { name: enMessages.settings.users.directory.sort.email }),
    );
    await waitFor(() => {
      expect(mockedGetUsers).toHaveBeenCalledWith(
        expect.objectContaining({ sortBy: "email" }),
      );
    });

    await user.click(
      screen.getByRole("combobox", {
        name: enMessages.settings.users.directory.sortOrderLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.settings.users.directory.order.ascending,
      }),
    );
    await waitFor(() => {
      expect(mockedGetUsers).toHaveBeenCalledWith(
        expect.objectContaining({ sortBy: "email", sortOrder: "asc" }),
      );
    });
  });

  it("clears filters when no users match", async () => {
    const user = userEvent.setup();
    mockedGetUsers.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
    });
    renderWithClient(<UsersPage />);

    expect(
      await screen.findByText(enMessages.settings.users.directory.emptyTitle),
    ).toBeInTheDocument();

    await user.type(
      screen.getByRole("searchbox", {
        name: enMessages.settings.users.directory.searchLabel,
      }),
      "zzz",
    );
    expect(
      await screen.findByRole("heading", {
        level: 3,
        name: enMessages.settings.users.directory.noMatchesTitle,
      }),
    ).toBeInTheDocument();
    const clearButtons = screen.getAllByRole("button", {
      name: enMessages.settings.users.directory.clearFilters,
    });
    await user.click(clearButtons[0]!);
    await waitFor(() => {
      expect(
        screen.getByRole("searchbox", {
          name: enMessages.settings.users.directory.searchLabel,
        }),
      ).toHaveValue("");
    });
  });

  it("shows load errors with localized messaging and retries", async () => {
    const user = userEvent.setup();
    mockedGetUsers.mockRejectedValueOnce(new NetworkError());
    renderWithClient(<UsersPage />);

    expect(
      await screen.findByText(enMessages.settings.users.directory.errorTitle),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.settings.errors.network)).toBeInTheDocument();

    mockedGetUsers.mockResolvedValueOnce({
      data: usersFixture,
      meta: { page: 1, limit: 20, total: usersFixture.length, totalPages: 1 },
    });
    await user.click(screen.getByRole("button", { name: enMessages.common.retry }));
    expect(await screen.findByText("Bob Smith")).toBeInTheDocument();
  });

  it("validates and invites a user, showing and copying the development token", async () => {
    const user = userEvent.setup();
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: clipboardWriteText },
    });
    const invitedUser: UserRecord = {
      ...currentUser,
      id: "user-4",
      email: "newbie@company.com",
      name: "New Hire",
      role: "EMPLOYEE",
      emailVerified: false,
      isActive: true,
    };
    mockedInviteUser.mockResolvedValueOnce({
      user: invitedUser,
      devToken: "dev-token-123",
    });
    const { invalidateSpy } = renderWithClient(<UsersPage />);
    await screen.findByText("Bob Smith");

    await user.click(
      screen.getByRole("button", { name: enMessages.settings.users.directory.invite }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: enMessages.settings.users.invite.title }),
    ).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole("button", { name: enMessages.settings.users.invite.submit }),
    );
    expect(
      await within(dialog).findByText(enMessages.settings.validation.nameRequired),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(enMessages.settings.validation.emailRequired),
    ).toBeInTheDocument();
    expect(mockedInviteUser).not.toHaveBeenCalled();

    await user.type(
      within(dialog).getByLabelText(new RegExp(enMessages.settings.users.invite.nameLabel)),
      "  New Hire  ",
    );
    await user.type(
      within(dialog).getByLabelText(new RegExp(enMessages.settings.users.invite.emailLabel)),
      " NEWBIE@Company.com ",
    );
    await user.click(
      within(dialog).getByRole("button", { name: enMessages.settings.users.invite.submit }),
    );

    await waitFor(() => {
      expect(mockedInviteUser).toHaveBeenCalledWith({
        name: "New Hire",
        email: "newbie@company.com",
        role: "EMPLOYEE",
      });
    });
    expect(
      await within(dialog).findByRole("heading", {
        name: enMessages.settings.users.invite.successTitle,
      }),
    ).toBeInTheDocument();
    const tokenInput = within(dialog).getByLabelText(
      new RegExp(enMessages.settings.users.invite.devTokenLabel),
    );
    expect(tokenInput).toHaveValue("dev-token-123");

    await user.click(
      within(dialog).getByRole("button", { name: enMessages.settings.users.invite.copyToken }),
    );
    await waitFor(() => {
      expect(clipboardWriteText).toHaveBeenCalledWith("dev-token-123");
    });
    expect(toastSuccess).toHaveBeenCalledWith(
      enMessages.settings.users.invite.tokenCopied,
    );
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.users.all });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.subscription });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.analytics.dashboard });
    });

    await user.click(
      within(dialog).getByRole("button", { name: enMessages.settings.users.invite.done }),
    );
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("surfaces localized invite conflicts inside the sheet", async () => {
    const user = userEvent.setup();
    mockedInviteUser.mockRejectedValueOnce(
      makeApiError(409, "USER_EMAIL_TAKEN", "Email taken"),
    );
    renderWithClient(<UsersPage />);
    await screen.findByText("Bob Smith");

    await user.click(
      screen.getByRole("button", { name: enMessages.settings.users.directory.invite }),
    );
    const dialog = await screen.findByRole("dialog");
    await user.type(
      within(dialog).getByLabelText(new RegExp(enMessages.settings.users.invite.nameLabel)),
      "Duplicate User",
    );
    await user.type(
      within(dialog).getByLabelText(new RegExp(enMessages.settings.users.invite.emailLabel)),
      "bob@company.com",
    );
    await user.click(
      within(dialog).getByRole("button", { name: enMessages.settings.users.invite.submit }),
    );

    expect(
      await within(dialog).findByText(enMessages.settings.users.invite.saveErrorTitle),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(enMessages.settings.errors.codes.USER_EMAIL_TAKEN),
    ).toBeInTheDocument();
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("edits another user's profile, role and active status", async () => {
    const user = userEvent.setup();
    const updated: UserRecord = {
      ...bobUser,
      name: "Bob Jones",
      role: "DEPARTMENT_MANAGER",
      isActive: true,
    };
    mockedUpdateUser.mockResolvedValueOnce(updated);
    const { invalidateSpy } = renderWithClient(<UsersPage />);
    await screen.findByText("Bob Smith");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.settings.users.directory.rowActions.edit.replace(
          "{name}",
          "Bob Smith",
        ),
      }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: enMessages.settings.users.edit.title }),
    ).toBeInTheDocument();

    const nameInput = within(dialog).getByLabelText(
      new RegExp(enMessages.settings.users.edit.nameLabel),
    );
    expect(nameInput).toHaveValue("Bob Smith");
    await user.clear(nameInput);
    await user.type(nameInput, "  Bob Jones  ");

    await user.click(
      within(dialog).getByRole("combobox", {
        name: enMessages.settings.users.edit.roleLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", { name: enMessages.common.roles.departmentManager }),
    );

    const activeSwitch = within(dialog).getByRole("switch", {
      name: enMessages.settings.users.edit.activeLabel,
    });
    expect(activeSwitch).toHaveAttribute("aria-checked", "false");
    await user.click(activeSwitch);
    expect(activeSwitch).toHaveAttribute("aria-checked", "true");

    await user.click(
      within(dialog).getByRole("button", { name: enMessages.settings.users.edit.submit }),
    );

    await waitFor(() => {
      expect(mockedUpdateUser).toHaveBeenCalledWith("user-2", {
        name: "Bob Jones",
        role: "DEPARTMENT_MANAGER",
        isActive: true,
      });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.settings.users.edit.updated);
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.users.all });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.subscription });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.analytics.dashboard });
    });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("restricts self edits to the name and refreshes the session", async () => {
    const user = userEvent.setup();
    mockedUpdateUser.mockResolvedValueOnce({
      ...currentUser,
      name: "Ayesha Rahman Updated",
    });
    const { invalidateSpy } = renderWithClient(<UsersPage />);
    await screen.findByText("Bob Smith");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.settings.users.directory.rowActions.edit.replace(
          "{name}",
          currentUser.name,
        ),
      }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText(enMessages.settings.users.edit.selfHint),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("combobox", {
        name: enMessages.settings.users.edit.roleLabel,
      }),
    ).toBeDisabled();
    expect(
      within(dialog).getByRole("switch", {
        name: enMessages.settings.users.edit.activeLabel,
      }),
    ).toBeDisabled();

    const nameInput = within(dialog).getByLabelText(
      new RegExp(enMessages.settings.users.edit.nameLabel),
    );
    await user.clear(nameInput);
    await user.type(nameInput, "Ayesha Rahman Updated");
    await user.click(
      within(dialog).getByRole("button", { name: enMessages.settings.users.edit.submit }),
    );

    await waitFor(() => {
      expect(mockedUpdateUser).toHaveBeenCalledWith("user-1", {
        name: "Ayesha Rahman Updated",
      });
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.auth.me });
    });
  });

  it("maps edit conflicts and plan limits to localized messages", async () => {
    const user = userEvent.setup();
    mockedUpdateUser.mockRejectedValueOnce(
      makeApiError(409, "USER_LAST_ADMIN", "Last admin"),
    );
    renderWithClient(<UsersPage />);
    await screen.findByText("Bob Smith");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.settings.users.directory.rowActions.edit.replace(
          "{name}",
          "Bob Smith",
        ),
      }),
    );
    const dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("button", { name: enMessages.settings.users.edit.submit }),
    );
    expect(
      await within(dialog).findByText(enMessages.settings.errors.codes.USER_LAST_ADMIN),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(enMessages.settings.users.edit.saveErrorTitle),
    ).toBeInTheDocument();
    await user.click(
      within(dialog).getByRole("button", { name: enMessages.common.close }),
    );
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    mockedUpdateUser.mockRejectedValueOnce(
      makeApiError(403, "PLAN_LIMIT_REACHED", "Plan limit reached"),
    );
    await user.click(
      screen.getByRole("button", {
        name: enMessages.settings.users.directory.rowActions.reactivate.replace(
          "{name}",
          "Bob Smith",
        ),
      }),
    );
    expect(
      await screen.findByText(enMessages.settings.errors.codes.PLAN_LIMIT_REACHED),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.settings.users.directory.actionErrorTitle),
    ).toBeInTheDocument();
    expect(toastError).toHaveBeenCalledWith(
      enMessages.settings.errors.codes.PLAN_LIMIT_REACHED,
    );
    expect(
      screen.getByRole("button", {
        name: enMessages.settings.users.directory.rowActions.reactivate.replace(
          "{name}",
          "Bob Smith",
        ),
      }),
    ).toBeInTheDocument();
  });

  it("deactivates a user after confirmation and keeps the dialog open on errors", async () => {
    const user = userEvent.setup();
    const { invalidateSpy } = renderWithClient(<UsersPage />);
    await screen.findByText("Charlie Day");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.settings.users.directory.rowActions.deactivate.replace(
          "{name}",
          "Charlie Day",
        ),
      }),
    );
    let confirm = await screen.findByRole("alertdialog");
    expect(
      within(confirm).getByText(
        enMessages.settings.users.directory.deactivateTitle.replace(
          "{name}",
          "Charlie Day",
        ),
      ),
    ).toBeInTheDocument();
    await user.click(
      within(confirm).getByRole("button", {
        name: enMessages.settings.users.directory.deactivateConfirm,
      }),
    );
    await waitFor(() => {
      expect(mockedDeactivateUser).toHaveBeenCalledWith("user-3");
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.users.all });
    });
    expect(toastSuccess).toHaveBeenCalledWith(
      enMessages.settings.users.directory.deactivated,
    );
    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });

    mockedDeactivateUser.mockRejectedValueOnce(
      makeApiError(409, "USER_SELF_MODIFICATION", "Self modification"),
    );
    await user.click(
      screen.getByRole("button", {
        name: enMessages.settings.users.directory.rowActions.deactivate.replace(
          "{name}",
          "Charlie Day",
        ),
      }),
    );
    confirm = await screen.findByRole("alertdialog");
    await user.click(
      within(confirm).getByRole("button", {
        name: enMessages.settings.users.directory.deactivateConfirm,
      }),
    );
    const message = enMessages.settings.errors.codes.USER_SELF_MODIFICATION;
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(toastError).toHaveBeenCalledWith(message);
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  });

  it("localizes the users directory in Bengali and Hindi", async () => {
    const bn = renderWithClient(<UsersPage />, "bn");
    expect(
      await screen.findByRole("heading", { level: 1, name: bnMessages.settings.users.title }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Bob Smith")).toBeInTheDocument();
    expect(
      within(getUserRow("Bob Smith", "bn")).getByText(
        bnMessages.settings.users.directory.inactive,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: bnMessages.settings.users.directory.invite }),
    ).toBeInTheDocument();
    bn.unmount();

    renderWithClient(<UsersPage />, "hi");
    expect(
      await screen.findByRole("heading", { level: 1, name: hiMessages.settings.users.title }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Bob Smith")).toBeInTheDocument();
    expect(
      within(getUserRow("Bob Smith", "hi")).getByText(hiMessages.common.roles.hrManager),
    ).toBeInTheDocument();
  });
});

describe("SettingsRolesPage", () => {
  it("denies access without user permissions", () => {
    authState.permissions = [PERMISSIONS.SETTINGS_READ];
    renderWithClient(<SettingsRolesPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: enMessages.settings.roles.accessTitle }),
    ).toBeInTheDocument();
  });

  it("shows the read-only permission reference and switches role tabs", async () => {
    const user = userEvent.setup();
    renderWithClient(<SettingsRolesPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: enMessages.settings.roles.title }),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.settings.roles.readOnlyTitle)).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.settings.roles.readOnlyDescription),
    ).toBeInTheDocument();

    const tabs = screen.getAllByRole("tab");
    expect(tabs).toHaveLength(5);
    expect(screen.getByRole("tab", { name: enMessages.common.roles.platformOwner })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: enMessages.common.roles.companyAdmin })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: enMessages.common.roles.hrManager })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: enMessages.common.roles.departmentManager })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: enMessages.common.roles.employee })).toBeInTheDocument();

    const companyAdminEntries = getRolePermissionEntries("COMPANY_ADMIN");
    expect(
      screen.getByText(
        enMessages.settings.roles.permissionCount.replace(
          "{count}",
          String(companyAdminEntries.length),
        ),
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.settings.roles.yourRole)).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.settings.roles.roleDescriptions.COMPANY_ADMIN),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.settings.roles.groups.organization),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        enMessages.settings.roles.permissionLabel
          .replace("{resource}", enMessages.settings.roles.resources.billing)
          .replace("{action}", enMessages.settings.roles.actions.manage),
      ),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: enMessages.common.roles.employee }));
    expect(
      await screen.findByText(enMessages.settings.roles.roleDescriptions.EMPLOYEE),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        enMessages.settings.roles.permissionCount.replace(
          "{count}",
          String(getRolePermissionEntries("EMPLOYEE").length),
        ),
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        enMessages.settings.roles.permissionLabel
          .replace("{resource}", enMessages.settings.roles.resources.payroll)
          .replace("{action}", enMessages.settings.roles.actions.self),
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(
        enMessages.settings.roles.permissionLabel
          .replace("{resource}", enMessages.settings.roles.resources.billing)
          .replace("{action}", enMessages.settings.roles.actions.manage),
      ),
    ).not.toBeInTheDocument();
  });

  it("localizes the roles reference in Bengali and Hindi", () => {
    const bn = renderWithClient(<SettingsRolesPage />, "bn");
    expect(
      screen.getByRole("heading", { level: 1, name: bnMessages.settings.roles.title }),
    ).toBeInTheDocument();
    expect(screen.getByText(bnMessages.settings.roles.readOnlyTitle)).toBeInTheDocument();
    bn.unmount();

    renderWithClient(<SettingsRolesPage />, "hi");
    expect(
      screen.getByRole("heading", { level: 1, name: hiMessages.settings.roles.title }),
    ).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: hiMessages.common.roles.employee })).toBeInTheDocument();
  });
});
