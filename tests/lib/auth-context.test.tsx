import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { act, render, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AUTH_UNAUTHORIZED_EVENT } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import type { MeData, PublicUser, Role } from "@/types/api";

const routerReplace = vi.hoisted(() => vi.fn());
const routerPush = vi.hoisted(() => vi.fn());
const authApi = vi.hoisted(() => ({
  getMe: vi.fn(),
  logout: vi.fn(),
  updateLocale: vi.fn(),
}));

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ replace: routerReplace, push: routerPush }),
}));

vi.mock("@/lib/api/auth", () => authApi);

import { AuthProvider, useAuth } from "@/lib/auth/auth-context";

function makeUser(overrides: Partial<PublicUser> = {}): PublicUser {
  return {
    id: "u1",
    email: "admin@example.com",
    name: "Ayesha Rahman",
    role: "COMPANY_ADMIN",
    organizationId: "org1",
    locale: "en",
    avatarUrl: null,
    emailVerified: true,
    isActive: true,
    employeeId: null,
    departmentId: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function makeMe(options: { role?: Role; permissions?: string[] } = {}): MeData {
  return {
    user: makeUser({ role: options.role ?? "COMPANY_ADMIN" }),
    permissions: options.permissions ?? [PERMISSIONS.ORG_READ, PERMISSIONS.EMPLOYEE_READ],
    organization: { id: "org1", name: "Acme Ltd", slug: "acme" },
  };
}

function createClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}

function setup() {
  const client = createClient();
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>
        <AuthProvider>{children}</AuthProvider>
      </QueryClientProvider>
    );
  }
  const view = renderHook(() => useAuth(), { wrapper: Wrapper });
  return { client, ...view };
}

beforeEach(() => {
  routerReplace.mockReset();
  routerPush.mockReset();
  authApi.getMe.mockReset();
  authApi.logout.mockReset();
  authApi.updateLocale.mockReset();
  window.localStorage.clear();
});

describe("auth context", () => {
  it("throws when used outside AuthProvider", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    function Probe() {
      useAuth();
      return null;
    }
    const client = new QueryClient();
    expect(() =>
      render(
        <QueryClientProvider client={client}>
          <Probe />
        </QueryClientProvider>,
      ),
    ).toThrow("useAuth must be used within AuthProvider");
  });

  it("loads the session, exposes permissions and detects platform owners", async () => {
    authApi.getMe.mockResolvedValue(
      makeMe({ role: "PLATFORM_OWNER", permissions: [PERMISSIONS.PLATFORM_MANAGE] }),
    );
    const { result } = setup();

    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isAuthenticated).toBe(true));

    expect(result.current.user?.email).toBe("admin@example.com");
    expect(result.current.organization?.slug).toBe("acme");
    expect(result.current.isPlatformOwner).toBe(true);
    expect(result.current.can(PERMISSIONS.PLATFORM_MANAGE)).toBe(true);
    expect(result.current.can(PERMISSIONS.ORG_READ)).toBe(false);
    expect(result.current.isLoading).toBe(false);
    expect(window.localStorage.length).toBe(0);
  });

  it("requires a platform role and permission to treat a user as platform owner", async () => {
    authApi.getMe.mockResolvedValue(
      makeMe({ role: "COMPANY_ADMIN", permissions: [PERMISSIONS.PLATFORM_MANAGE] }),
    );
    const { result, unmount } = setup();
    await waitFor(() => expect(result.current.isAuthenticated).toBe(true));
    expect(result.current.isPlatformOwner).toBe(false);
    unmount();

    authApi.getMe.mockResolvedValue(makeMe({ role: "PLATFORM_OWNER", permissions: [] }));
    const second = setup();
    await waitFor(() => expect(second.result.current.isAuthenticated).toBe(true));
    expect(second.result.current.isPlatformOwner).toBe(false);
  });

  it("hides 401 session errors and can reload the session after sign-in", async () => {
    authApi.getMe
      .mockRejectedValueOnce(
        new ApiError({ status: 401, code: "AUTH_REQUIRED", message: "Authentication required" }),
      )
      .mockResolvedValueOnce(makeMe());
    const { result } = setup();

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.error).toBeNull();

    await act(async () => {
      await result.current.reloadSession();
    });

    await waitFor(() => expect(result.current.isAuthenticated).toBe(true));
    expect(authApi.getMe).toHaveBeenCalledTimes(2);
  });

  it("clears cached data and signs out when the API emits unauthorized", async () => {
    authApi.getMe.mockResolvedValue(makeMe());
    const { client, result } = setup();
    await waitFor(() => expect(result.current.isAuthenticated).toBe(true));

    client.setQueryData(["subscription"], { plan: "FREE" });
    client.setQueryData(queryKeys.employees.list({ page: 1 }), [{ id: "emp1" }]);
    client.setQueryData(queryKeys.users.list({ page: 1 }), [{ id: "user1" }]);

    act(() => {
      window.dispatchEvent(new CustomEvent(AUTH_UNAUTHORIZED_EVENT));
    });

    await waitFor(() => expect(result.current.isAuthenticated).toBe(false));
    expect(result.current.user).toBeNull();
    expect(result.current.isLoading).toBe(false);
    expect(client.getQueryData(["subscription"])).toBeUndefined();
    expect(client.getQueryData(queryKeys.employees.list({ page: 1 }))).toBeUndefined();
    expect(client.getQueryData(queryKeys.users.list({ page: 1 }))).toBeUndefined();
    expect(authApi.getMe).toHaveBeenCalledTimes(1);
  });

  it("clears the query cache, signs out locally and redirects on logout", async () => {
    authApi.getMe.mockResolvedValue(makeMe());
    authApi.logout.mockResolvedValue({ loggedOut: true });
    const { client, result } = setup();
    await waitFor(() => expect(result.current.isAuthenticated).toBe(true));

    client.setQueryData(["subscription"], { plan: "FREE" });
    client.setQueryData(queryKeys.employees.list({}), [{ id: "emp1" }]);
    const clearSpy = vi.spyOn(client, "clear");

    await act(async () => {
      await result.current.logout(true);
    });

    expect(authApi.logout).toHaveBeenCalledWith(true);
    expect(clearSpy).toHaveBeenCalled();
    expect(client.getQueryData(["subscription"])).toBeUndefined();
    expect(client.getQueryData(queryKeys.employees.list({}))).toBeUndefined();
    expect(result.current.isAuthenticated).toBe(false);
    expect(routerReplace).toHaveBeenCalledWith("/login");
  });

  it("still clears local state and redirects when the logout request fails", async () => {
    authApi.getMe.mockResolvedValue(makeMe());
    authApi.logout.mockRejectedValue(new Error("offline"));
    const { client, result } = setup();
    await waitFor(() => expect(result.current.isAuthenticated).toBe(true));

    client.setQueryData(["subscription"], { plan: "FREE" });
    await act(async () => {
      await expect(result.current.logout()).resolves.toBeUndefined();
    });

    expect(client.getQueryData(["subscription"])).toBeUndefined();
    expect(result.current.isAuthenticated).toBe(false);
    expect(routerReplace).toHaveBeenCalledWith("/login");
  });

  it("patches the user locale and refreshes the session", async () => {
    const me = makeMe();
    authApi.getMe.mockResolvedValue(me);
    authApi.updateLocale.mockResolvedValue({ ...me.user, locale: "bn" });
    const { result } = setup();
    await waitFor(() => expect(result.current.isAuthenticated).toBe(true));

    await act(async () => {
      await result.current.updateLocale("bn");
    });

    expect(authApi.updateLocale).toHaveBeenCalledWith("bn");
    await waitFor(() => expect(authApi.getMe).toHaveBeenCalledTimes(2));
  });
});
