import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render";
import { LoginForm } from "@/features/auth/login-form";
import { login, startGoogleOAuth } from "@/lib/api/auth";
import { ApiError, NetworkError } from "@/lib/api/errors";
import type { LoginResult } from "@/types/api";

const routerReplace = vi.fn();
const reloadSession = vi.fn(async () => undefined);
const redirectToExternal = vi.hoisted(() => vi.fn());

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
  useRouter: () => ({ replace: routerReplace, push: vi.fn() }),
  usePathname: () => "/login",
}));

vi.mock("@/lib/api/auth", () => ({
  login: vi.fn(),
  startGoogleOAuth: vi.fn(),
}));

vi.mock("@/lib/auth/auth-context", () => ({
  useAuth: () => ({
    isAuthenticated: false,
    reloadSession,
  }),
}));

vi.mock("@/features/auth/auth-utils", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/features/auth/auth-utils")>();
  return { ...actual, redirectToExternal };
});

const mockedLogin = vi.mocked(login);
const mockedStartGoogleOAuth = vi.mocked(startGoogleOAuth);

const loginResult: LoginResult = {
  user: {
    id: "user-1",
    email: "alice@example.com",
    name: "Alice Johnson",
    role: "COMPANY_ADMIN",
    organizationId: "org-1",
    locale: "en",
    avatarUrl: null,
    emailVerified: true,
    isActive: true,
    employeeId: null,
    departmentId: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  accessToken: "token",
  expiresInSeconds: 900,
};

function renderLogin(props: Parameters<typeof LoginForm>[0] = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return renderWithIntl(
    <QueryClientProvider client={client}>
      <LoginForm {...props} />
    </QueryClientProvider>,
  );
}

describe("LoginForm", () => {
  beforeEach(() => {
    routerReplace.mockReset();
    reloadSession.mockClear();
    redirectToExternal.mockReset();
    mockedLogin.mockReset();
    mockedStartGoogleOAuth.mockReset();
  });

  it("validates required fields and email format with localized messages", async () => {
    const user = userEvent.setup();
    const { getByRole, getByText, findByText, getByLabelText } = renderLogin();

    await user.click(getByRole("button", { name: "Sign in" }));
    expect(await findByText("Email is required")).toBeInTheDocument();
    expect(getByText("Password is required")).toBeInTheDocument();

    await user.type(getByLabelText(/Work email/), "not-an-email");
    await user.type(getByLabelText(/^Password/), "secret");
    await user.click(getByRole("button", { name: "Sign in" }));
    expect(await findByText("Enter a valid email address")).toBeInTheDocument();
    expect(mockedLogin).not.toHaveBeenCalled();
  });

  it("toggles password visibility", async () => {
    const user = userEvent.setup();
    const { getByLabelText, getByRole } = renderLogin();
    const password = getByLabelText(/^Password/);
    expect(password).toHaveAttribute("type", "password");

    await user.click(getByRole("button", { name: "Show password" }));
    expect(password).toHaveAttribute("type", "text");
    expect(getByRole("button", { name: "Hide password" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await user.click(getByRole("button", { name: "Hide password" }));
    expect(password).toHaveAttribute("type", "password");
  });

  it("submits normalized credentials, reloads the session and redirects to next", async () => {
    mockedLogin.mockResolvedValue(loginResult);
    const user = userEvent.setup();
    const { getByLabelText, getByRole } = renderLogin({ next: "/en/employees?page=2" });

    await user.type(getByLabelText(/Work email/), "  Alice@Example.com ");
    await user.type(getByLabelText(/^Password/), "Str0ngPass!");
    await user.click(getByRole("button", { name: "Sign in" }));

    expect(mockedLogin).toHaveBeenCalledWith({
      email: "alice@example.com",
      password: "Str0ngPass!",
    });
    expect(reloadSession).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => {
      expect(routerReplace).toHaveBeenCalledWith("/employees?page=2");
    });
  });

  it("ignores unsafe next values and falls back to the dashboard", async () => {
    mockedLogin.mockResolvedValue(loginResult);
    const user = userEvent.setup();
    const { getByLabelText, getByRole } = renderLogin({ next: "https://evil.example.com" });

    await user.type(getByLabelText(/Work email/), "alice@example.com");
    await user.type(getByLabelText(/^Password/), "Str0ngPass!");
    await user.click(getByRole("button", { name: "Sign in" }));

    await vi.waitFor(() => {
      expect(routerReplace).toHaveBeenCalledWith("/dashboard");
    });
  });

  it("shows localized invalid-credentials errors and stays on the page", async () => {
    mockedLogin.mockRejectedValue(
      new ApiError({
        status: 401,
        code: "AUTH_INVALID_CREDENTIALS",
        message: "Invalid email or password",
      }),
    );
    const user = userEvent.setup();
    const { getByLabelText, getByRole, findByText } = renderLogin();

    await user.type(getByLabelText(/Work email/), "alice@example.com");
    await user.type(getByLabelText(/^Password/), "wrong");
    await user.click(getByRole("button", { name: "Sign in" }));

    expect(
      await findByText("Incorrect email or password. Please try again."),
    ).toBeInTheDocument();
    expect(getByRole("alert")).toHaveTextContent("We couldn't sign you in");
    expect(routerReplace).not.toHaveBeenCalled();
  });

  it("shows localized locked-account and network errors", async () => {
    mockedLogin
      .mockRejectedValueOnce(
        new ApiError({
          status: 423,
          code: "AUTH_ACCOUNT_LOCKED",
          message: "Account locked",
        }),
      )
      .mockRejectedValueOnce(new NetworkError());
    const user = userEvent.setup();
    const { getByLabelText, getByRole, findByText } = renderLogin();

    await user.type(getByLabelText(/Work email/), "alice@example.com");
    await user.type(getByLabelText(/^Password/), "wrong");
    await user.click(getByRole("button", { name: "Sign in" }));
    expect(await findByText(/This account is temporarily locked/)).toBeInTheDocument();

    await user.click(getByRole("button", { name: "Sign in" }));
    expect(
      await findByText("We couldn't reach the server. Check your connection and try again."),
    ).toBeInTheDocument();
  });

  it("shows the OAuth error passed via query parameters", () => {
    const { getByText } = renderLogin({
      oauth: "error",
      oauthCode: "GOOGLE_ACCOUNT_CONFLICT",
    });
    expect(getByText("Google sign-in failed")).toBeInTheDocument();
    expect(
      getByText(
        "This email is already linked to another Google account. Sign in with your password instead.",
      ),
    ).toBeInTheDocument();
  });

  it("starts Google OAuth with the localized redirect target and redirects", async () => {
    mockedStartGoogleOAuth.mockResolvedValue({
      authorizationUrl: "https://accounts.google.com/o/oauth2/v2/auth?state=abc",
      expiresAt: "2026-12-19T12:00:00.000Z",
    });
    const user = userEvent.setup();
    const { getByRole } = renderLogin({ next: "/en/pricing" });

    await user.click(getByRole("button", { name: "Continue with Google" }));
    await vi.waitFor(() => {
      expect(mockedStartGoogleOAuth).toHaveBeenCalledWith({
        redirect: "/en/pricing",
        organizationName: undefined,
      });
    });
    expect(redirectToExternal).toHaveBeenCalledWith(
      "https://accounts.google.com/o/oauth2/v2/auth?state=abc",
    );
  });

  it("shows a localized error when Google OAuth cannot start", async () => {
    mockedStartGoogleOAuth.mockRejectedValue(
      new ApiError({
        status: 503,
        code: "GOOGLE_OAUTH_NOT_CONFIGURED",
        message: "Google OAuth is not configured",
      }),
    );
    const user = userEvent.setup();
    const { getByRole, findByText } = renderLogin();

    await user.click(getByRole("button", { name: "Continue with Google" }));
    expect(
      await findByText(
        "Google sign-in is not available right now. Use email and password instead.",
      ),
    ).toBeInTheDocument();
    expect(redirectToExternal).not.toHaveBeenCalled();
  });
});
