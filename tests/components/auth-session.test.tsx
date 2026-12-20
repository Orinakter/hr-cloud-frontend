import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render";
import { apiGet } from "@/lib/api/client";
import { AuthProvider } from "@/lib/auth/auth-context";
import { AuthGuard } from "@/lib/auth/auth-guard";
import { PERMISSIONS } from "@/lib/auth/permissions";
import type { MeData } from "@/types/api";

const navigation = vi.hoisted(() => ({
  router: { replace: vi.fn(), push: vi.fn() },
  pathname: "/dashboard",
}));

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => navigation.router,
  usePathname: () => navigation.pathname,
}));

function successResponse<T>(data: T): Response {
  return new Response(
    JSON.stringify({ success: true, statusCode: 200, message: "OK", code: "OK", data }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}

function errorResponse(status: number, code: string, message: string): Response {
  return new Response(
    JSON.stringify({ success: false, statusCode: status, code, message }),
    { status, headers: { "Content-Type": "application/json" } },
  );
}

const adminMe: MeData = {
  user: {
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
  },
  permissions: [PERMISSIONS.ORG_READ, PERMISSIONS.EMPLOYEE_READ],
  organization: { id: "org1", name: "Acme Ltd", slug: "acme" },
};

function renderProtected(client: QueryClient, content: ReactNode) {
  return renderWithIntl(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <AuthGuard>{content}</AuthGuard>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  navigation.router.replace.mockReset();
  navigation.router.push.mockReset();
  navigation.pathname = "/dashboard";
  window.history.replaceState({}, "", "/en/dashboard");
  window.localStorage.clear();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("session integration (AuthProvider + AuthGuard + API client)", () => {
  it("redirects to login with next when session refresh fails on a protected page", async () => {
    navigation.pathname = "/dashboard";
    window.history.replaceState({}, "", "/en/dashboard?tab=active");
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/auth/me")) {
        return errorResponse(401, "AUTH_REQUIRED", "Authentication is required");
      }
      if (url.includes("/auth/refresh")) {
        return errorResponse(401, "AUTH_REFRESH_INVALID", "Refresh token invalid");
      }
      return errorResponse(404, "NOT_FOUND", "Not found");
    });
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });

    renderProtected(client, <p>Protected content</p>);

    const expectedNext = "/en/dashboard?tab=active";
    await waitFor(() => {
      expect(navigation.router.replace).toHaveBeenCalledWith(
        `/login?next=${encodeURIComponent(expectedNext)}`,
      );
    });
    expect(screen.queryByText("Protected content")).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[0]?.[0])).toMatch(/\/auth\/me$/);
    expect(String(fetchMock.mock.calls[1]?.[0])).toMatch(/\/auth\/refresh$/);
    expect(window.localStorage.length).toBe(0);
  });

  it("clears cached data and redirects when a protected API call fails after refresh", async () => {
    navigation.pathname = "/onboarding";
    window.history.replaceState({}, "", "/en/onboarding?step=plan");
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/auth/me")) {
        return successResponse(adminMe);
      }
      if (url.includes("/employees")) {
        return errorResponse(401, "AUTH_TOKEN_EXPIRED", "Access token expired");
      }
      if (url.includes("/auth/refresh")) {
        return errorResponse(401, "AUTH_REFRESH_INVALID", "Refresh token invalid");
      }
      return errorResponse(404, "NOT_FOUND", "Not found");
    });
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    client.setQueryData(["subscription"], { plan: "FREE" });

    function ProtectedPage() {
      const [failed, setFailed] = useState(false);
      return (
        <div>
          <p>Protected content</p>
          <button
            type="button"
            onClick={() => {
              void apiGet("/employees").catch(() => setFailed(true));
            }}
          >
            Load data
          </button>
          {failed ? <p>Request failed</p> : null}
        </div>
      );
    }

    const user = userEvent.setup();
    renderProtected(client, <ProtectedPage />);

    expect(await screen.findByText("Protected content")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Load data" }));

    const expectedNext = "/en/onboarding?step=plan";
    await waitFor(() => {
      expect(navigation.router.replace).toHaveBeenCalledWith(
        `/login?next=${encodeURIComponent(expectedNext)}`,
      );
    });
    expect(client.getQueryData(["subscription"])).toBeUndefined();
    expect(
      fetchMock.mock.calls.some(([input]) => String(input).includes("/auth/refresh")),
    ).toBe(true);
    expect(window.localStorage.length).toBe(0);
  });
});
