import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render";
import { NetworkError } from "@/lib/api/errors";

const navigation = vi.hoisted(() => ({
  router: { replace: vi.fn(), push: vi.fn() },
  pathname: "/onboarding",
}));

const authState = vi.hoisted(() => ({
  value: {
    isAuthenticated: false,
    isLoading: false,
    error: null as unknown,
    refetchMe: vi.fn(async () => undefined),
    isPlatformOwner: false,
  },
}));

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => navigation.router,
  usePathname: () => navigation.pathname,
}));

vi.mock("@/lib/auth/auth-context", () => ({
  useAuth: () => authState.value,
}));

import { AuthGuard } from "@/lib/auth/auth-guard";

beforeEach(() => {
  navigation.router.replace.mockReset();
  navigation.router.push.mockReset();
  navigation.pathname = "/onboarding";
  authState.value = {
    isAuthenticated: false,
    isLoading: false,
    error: null,
    refetchMe: vi.fn(async () => undefined),
    isPlatformOwner: false,
  };
  window.history.replaceState({}, "", "/en/onboarding");
});

describe("AuthGuard", () => {
  it("shows a loading state while the session is loading", () => {
    authState.value = { ...authState.value, isLoading: true };
    renderWithIntl(
      <AuthGuard>
        <p>Protected content</p>
      </AuthGuard>,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Loading...");
    expect(document.getElementById("main-content")).toBeInTheDocument();
    expect(screen.queryByText("Protected content")).not.toBeInTheDocument();
    expect(navigation.router.replace).not.toHaveBeenCalled();
  });

  it("redirects unauthenticated users to login and preserves path, query and hash in next", async () => {
    navigation.pathname = "/onboarding";
    window.history.replaceState({}, "", "/en/onboarding?plan=GROWTH#plans");

    renderWithIntl(
      <AuthGuard>
        <p>Protected content</p>
      </AuthGuard>,
    );

    const expectedNext = "/en/onboarding?plan=GROWTH#plans";
    await waitFor(() => {
      expect(navigation.router.replace).toHaveBeenCalledWith(
        `/login?next=${encodeURIComponent(expectedNext)}`,
      );
    });
    expect(screen.queryByText("Protected content")).not.toBeInTheDocument();
  });

  it("renders children for authenticated users without redirecting", () => {
    authState.value = { ...authState.value, isAuthenticated: true };
    renderWithIntl(
      <AuthGuard>
        <p>Protected content</p>
      </AuthGuard>,
    );

    expect(screen.getByText("Protected content")).toBeInTheDocument();
    expect(navigation.router.replace).not.toHaveBeenCalled();
  });

  it("shows a retryable error state when session loading fails", async () => {
    const refetchMe = vi.fn(async () => undefined);
    authState.value = {
      ...authState.value,
      error: new NetworkError(),
      refetchMe,
    };
    const user = userEvent.setup();

    renderWithIntl(
      <AuthGuard>
        <p>Protected content</p>
      </AuthGuard>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong");
    expect(document.getElementById("main-content")).toBeInTheDocument();
    expect(screen.getByText("Network request failed. Check your connection and try again.")).toBeInTheDocument();
    expect(navigation.router.replace).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(refetchMe).toHaveBeenCalledTimes(1);
  });

  it("blocks authenticated non-owner users from platform-owner routes", async () => {
    authState.value = { ...authState.value, isAuthenticated: true };
    const user = userEvent.setup();

    renderWithIntl(
      <AuthGuard requirePlatformOwner>
        <p>Platform secret</p>
      </AuthGuard>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Access denied");
    expect(screen.queryByText("Platform secret")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Back to home" }));
    expect(navigation.router.push).toHaveBeenCalledWith("/dashboard");
    expect(navigation.router.replace).not.toHaveBeenCalled();
  });

  it("renders platform-owner routes for platform owners", () => {
    authState.value = {
      ...authState.value,
      isAuthenticated: true,
      isPlatformOwner: true,
    };

    renderWithIntl(
      <AuthGuard requirePlatformOwner>
        <p>Platform secret</p>
      </AuthGuard>,
    );

    expect(screen.getByText("Platform secret")).toBeInTheDocument();
    expect(screen.queryByText("Access denied")).not.toBeInTheDocument();
  });
});
