import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render";
import { RegisterForm } from "@/features/auth/register-form";
import { register, startGoogleOAuth } from "@/lib/api/auth";
import { ApiError, NetworkError } from "@/lib/api/errors";
import type { RegisterResult } from "@/types/api";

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
  usePathname: () => "/register",
}));

vi.mock("@/lib/api/auth", () => ({
  register: vi.fn(),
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

const mockedRegister = vi.mocked(register);
const mockedStartGoogleOAuth = vi.mocked(startGoogleOAuth);

const registerResult: RegisterResult = {
  user: {
    id: "user-1",
    email: "alice@example.com",
    name: "Alice Johnson",
    role: "COMPANY_ADMIN",
    organizationId: "org-1",
    locale: "en",
    avatarUrl: null,
    emailVerified: false,
    isActive: true,
    employeeId: null,
    departmentId: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  accessToken: "token",
  expiresInSeconds: 900,
  organization: {
    id: "org-1",
    name: "Acme Corp",
    slug: "acme-corp",
  },
};

function renderRegister(props: Parameters<typeof RegisterForm>[0] = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return renderWithIntl(
    <QueryClientProvider client={client}>
      <RegisterForm {...props} />
    </QueryClientProvider>,
  );
}

async function fillValidForm(
  user: ReturnType<typeof userEvent.setup>,
  queries: ReturnType<typeof renderRegister>,
) {
  await user.type(queries.getByLabelText(/Full name/), "Alice Johnson");
  await user.type(queries.getByLabelText(/Work email/), "  Alice@Example.com ");
  await user.type(queries.getByLabelText(/Organization name/), "Acme Corp");
  await user.type(queries.getByLabelText(/^Password/, { selector: "input" }), "Str0ngPass!");
}

describe("RegisterForm", () => {
  beforeEach(() => {
    routerReplace.mockReset();
    reloadSession.mockClear();
    redirectToExternal.mockReset();
    mockedRegister.mockReset();
    mockedStartGoogleOAuth.mockReset();
  });

  it("validates required fields, password rules and organization length", async () => {
    const user = userEvent.setup();
    const { getByRole, findByText, getByLabelText } = renderRegister();

    await user.click(getByRole("button", { name: "Create account" }));
    expect(await findByText("Name is required")).toBeInTheDocument();
    expect(await findByText("Organization name is required")).toBeInTheDocument();

    await user.type(getByLabelText(/Work email/), "bad-email");
    await user.type(getByLabelText(/Organization name/), "A");
    await user.type(getByLabelText(/^Password/, { selector: "input" }), "short");
    await user.click(getByRole("button", { name: "Create account" }));

    expect(await findByText("Enter a valid email address")).toBeInTheDocument();
    expect(
      await findByText("Organization name must be at least 2 characters"),
    ).toBeInTheDocument();
    expect(await findByText("Password must be at least 8 characters")).toBeInTheDocument();
    expect(mockedRegister).not.toHaveBeenCalled();
  });

  it("shows localized strength meter states as the password improves", async () => {
    const user = userEvent.setup();
    const { getByLabelText, queryByRole, findByRole } = renderRegister();

    expect(queryByRole("progressbar")).not.toBeInTheDocument();
    await user.type(getByLabelText(/^Password/, { selector: "input" }), "abc");
    expect(await findByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");

    await user.type(getByLabelText(/^Password/, { selector: "input" }), "defgh1");
    expect(await findByRole("progressbar")).toHaveAttribute("aria-valuenow", "2");

    await user.type(getByLabelText(/^Password/, { selector: "input" }), "AB");
    expect(await findByRole("progressbar")).toHaveAttribute("aria-valuenow", "3");

    await user.type(getByLabelText(/^Password/, { selector: "input" }), "CD");
    expect(await findByRole("progressbar")).toHaveAttribute("aria-valuenow", "4");
  });

  it("submits the backend payload, reloads the session and routes to onboarding with plan", async () => {
    mockedRegister.mockResolvedValue(registerResult);
    const user = userEvent.setup();
    const queries = renderRegister({ plan: "growth" });

    await fillValidForm(user, queries);
    await user.click(queries.getByRole("button", { name: "Create account" }));

    expect(mockedRegister).toHaveBeenCalledWith({
      name: "Alice Johnson",
      email: "alice@example.com",
      password: "Str0ngPass!",
      organizationName: "Acme Corp",
      locale: "en",
    });
    expect(reloadSession).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => {
      expect(routerReplace).toHaveBeenCalledWith("/onboarding?plan=GROWTH");
    });
  });

  it("routes to onboarding without plan when none is supplied", async () => {
    mockedRegister.mockResolvedValue(registerResult);
    const user = userEvent.setup();
    const queries = renderRegister();

    await fillValidForm(user, queries);
    await user.click(queries.getByRole("button", { name: "Create account" }));

    await vi.waitFor(() => {
      expect(routerReplace).toHaveBeenCalledWith("/onboarding");
    });
  });

  it("shows a localized duplicate-email error with a sign-in action", async () => {
    mockedRegister.mockRejectedValue(
      new ApiError({
        status: 409,
        code: "EMAIL_ALREADY_REGISTERED",
        message: "Email already registered",
      }),
    );
    const user = userEvent.setup();
    const queries = renderRegister();

    await fillValidForm(user, queries);
    await user.click(queries.getByRole("button", { name: "Create account" }));

    expect(
      await queries.findByText(/An account with this email already exists/),
    ).toBeInTheDocument();
    expect(queries.getByRole("link", { name: "Go to sign in" })).toHaveAttribute(
      "href",
      "/login",
    );
    expect(routerReplace).not.toHaveBeenCalled();
  });

  it("maps network failures and unknown errors to localized copy", async () => {
    mockedRegister
      .mockRejectedValueOnce(new NetworkError())
      .mockRejectedValueOnce(new Error("boom"));
    const user = userEvent.setup();
    const queries = renderRegister();

    await fillValidForm(user, queries);
    await user.click(queries.getByRole("button", { name: "Create account" }));
    expect(
      await queries.findByText(
        "We couldn't reach the server. Check your connection and try again.",
      ),
    ).toBeInTheDocument();

    await user.click(queries.getByRole("button", { name: "Create account" }));
    expect(
      await queries.findByText("Something went wrong. Please try again."),
    ).toBeInTheDocument();
  });

  it("passes the organization name to Google OAuth when valid", async () => {
    mockedStartGoogleOAuth.mockResolvedValue({
      authorizationUrl: "https://accounts.google.com/o/oauth2/v2/auth?state=xyz",
      expiresAt: "2026-12-19T12:00:00.000Z",
    });
    const user = userEvent.setup();
    const queries = renderRegister({ plan: "GROWTH" });

    await user.type(queries.getByLabelText(/Organization name/), "Acme Corp");
    await user.click(queries.getByRole("button", { name: "Continue with Google" }));

    await vi.waitFor(() => {
      expect(mockedStartGoogleOAuth).toHaveBeenCalledWith({
        redirect: "/en/onboarding?plan=GROWTH",
        organizationName: "Acme Corp",
      });
    });
    expect(redirectToExternal).toHaveBeenCalledWith(
      "https://accounts.google.com/o/oauth2/v2/auth?state=xyz",
    );
  });
});
