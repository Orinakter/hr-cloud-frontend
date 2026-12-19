import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render";
import { ForgotPasswordForm } from "@/features/auth/forgot-password-form";
import { ResetPasswordClient } from "@/features/auth/reset-password-client";
import { VerifyEmailClient } from "@/features/auth/verify-email-client";
import {
  forgotPassword,
  resendVerification,
  resetPassword,
  verifyEmail,
} from "@/lib/api/auth";
import { ApiError, NetworkError } from "@/lib/api/errors";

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
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/forgot-password",
}));

vi.mock("@/lib/api/auth", () => ({
  forgotPassword: vi.fn(),
  resetPassword: vi.fn(),
  verifyEmail: vi.fn(),
  resendVerification: vi.fn(),
}));

const mockedForgot = vi.mocked(forgotPassword);
const mockedReset = vi.mocked(resetPassword);
const mockedVerify = vi.mocked(verifyEmail);
const mockedResend = vi.mocked(resendVerification);

interface WrapperProps {
  children: ReactNode;
}

function Wrapper({ children }: WrapperProps) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function renderForgot() {
  return renderWithIntl(
    <Wrapper>
      <ForgotPasswordForm />
    </Wrapper>,
  );
}

function renderReset(token?: string) {
  return renderWithIntl(
    <Wrapper>
      <ResetPasswordClient token={token} />
    </Wrapper>,
  );
}

function renderVerify(token?: string) {
  return renderWithIntl(
    <Wrapper>
      <VerifyEmailClient token={token} />
    </Wrapper>,
  );
}

describe("ForgotPasswordForm", () => {
  beforeEach(() => {
    mockedForgot.mockReset();
    mockedResend.mockReset();
    mockedReset.mockReset();
    mockedVerify.mockReset();
  });

  it("validates email and submits a normalized email", async () => {
    mockedForgot.mockResolvedValue({ sent: true });
    const user = userEvent.setup();
    const { getByRole, getByLabelText, findByText, findByRole } = renderForgot();

    await user.click(getByRole("button", { name: "Send reset link" }));
    expect(await findByText("Email is required")).toBeInTheDocument();

    await user.type(getByLabelText(/Work email/), "bad");
    await user.click(getByRole("button", { name: "Send reset link" }));
    expect(await findByText("Enter a valid email address")).toBeInTheDocument();
    expect(mockedForgot).not.toHaveBeenCalled();

    await user.clear(getByLabelText(/Work email/));
    await user.type(getByLabelText(/Work email/), "  Alice@Example.com ");
    await user.click(getByRole("button", { name: "Send reset link" }));

    expect(mockedForgot).toHaveBeenCalledWith("alice@example.com");
    expect(await findByRole("status")).toHaveTextContent("Check your inbox");
    expect(
      await findByText(/we've sent a password reset link/),
    ).toBeInTheDocument();
    expect(getByRole("link", { name: /Back to sign in/ })).toHaveAttribute("href", "/login");

    await user.click(getByRole("button", { name: "Use a different email" }));
    expect(await findByRole("heading", { name: "Forgot your password?" })).toBeInTheDocument();
  });

  it("shows localized network and API errors", async () => {
    mockedForgot
      .mockRejectedValueOnce(new NetworkError())
      .mockRejectedValueOnce(
        new ApiError({ status: 429, code: "RATE_LIMITED", message: "Too many requests" }),
      );
    const user = userEvent.setup();
    const { getByRole, getByLabelText, findByText } = renderForgot();

    await user.type(getByLabelText(/Work email/), "alice@example.com");
    await user.click(getByRole("button", { name: "Send reset link" }));
    expect(
      await findByText("We couldn't reach the server. Check your connection and try again."),
    ).toBeInTheDocument();

    await user.click(getByRole("button", { name: "Send reset link" }));
    expect(
      await findByText("Too many requests. Please wait a moment and try again."),
    ).toBeInTheDocument();
  });
});

describe("ResetPasswordClient", () => {
  beforeEach(() => {
    mockedForgot.mockReset();
    mockedResend.mockReset();
    mockedReset.mockReset();
    mockedVerify.mockReset();
  });

  it("shows missing and malformed token states with a request-new link", () => {
    const missing = renderReset(undefined);
    expect(missing.getByText("No reset token found")).toBeInTheDocument();
    expect(missing.getByRole("link", { name: "Request a new link" })).toHaveAttribute(
      "href",
      "/forgot-password",
    );

    const malformed = renderReset("short");
    expect(malformed.getByText("This reset link is invalid")).toBeInTheDocument();
  });

  it("validates password rules and confirmation matching", async () => {
    const user = userEvent.setup();
    const { getByLabelText, getByRole, findByText } = renderReset("a".repeat(24));

    await user.type(getByLabelText(/^New password/, { selector: "input" }), "abcdefgh");
    await user.type(
      getByLabelText(/^Confirm new password/, { selector: "input" }),
      "abcdefgi",
    );
    await user.click(getByRole("button", { name: "Reset password" }));
    expect(await findByText("Passwords do not match")).toBeInTheDocument();
    expect(await findByText("Password must include at least one number")).toBeInTheDocument();
    expect(mockedReset).not.toHaveBeenCalled();
  });

  it("submits the token and new password then shows the success state", async () => {
    mockedReset.mockResolvedValue({ reset: true });
    const user = userEvent.setup();
    const token = "reset-token-1234567890";
    const { getByLabelText, getByRole, findByText, findByRole } = renderReset(token);

    await user.type(getByLabelText(/^New password/, { selector: "input" }), "Str0ngPass!");
    await user.type(
      getByLabelText(/^Confirm new password/, { selector: "input" }),
      "Str0ngPass!",
    );
    await user.click(getByRole("button", { name: "Reset password" }));

    expect(mockedReset).toHaveBeenCalledWith(token, "Str0ngPass!");
    expect(await findByRole("status")).toHaveTextContent("Password updated");
    expect(getByRole("link", { name: /Back to sign in/ })).toHaveAttribute("href", "/login");
    expect(await findByText(/new password/)).toBeInTheDocument();
  });

  it("switches to the invalid-link state when the backend rejects the token", async () => {
    mockedReset.mockRejectedValue(
      new ApiError({
        status: 400,
        code: "PASSWORD_RESET_TOKEN_INVALID",
        message: "Password reset token is invalid or expired",
      }),
    );
    const user = userEvent.setup();
    const { getByLabelText, getByRole, findByText } = renderReset("reset-token-1234567890");

    await user.type(getByLabelText(/^New password/, { selector: "input" }), "Str0ngPass!");
    await user.type(
      getByLabelText(/^Confirm new password/, { selector: "input" }),
      "Str0ngPass!",
    );
    await user.click(getByRole("button", { name: "Reset password" }));

    expect(await findByText("This reset link is invalid")).toBeInTheDocument();
    expect(getByRole("link", { name: "Request a new link" })).toHaveAttribute(
      "href",
      "/forgot-password",
    );
  });

  it("shows a localized network error and stays on the form", async () => {
    mockedReset.mockRejectedValue(new NetworkError());
    const user = userEvent.setup();
    const { getByLabelText, getByRole, findByText } = renderReset("reset-token-1234567890");

    await user.type(getByLabelText(/^New password/, { selector: "input" }), "Str0ngPass!");
    await user.type(
      getByLabelText(/^Confirm new password/, { selector: "input" }),
      "Str0ngPass!",
    );
    await user.click(getByRole("button", { name: "Reset password" }));

    expect(
      await findByText("We couldn't reach the server. Check your connection and try again."),
    ).toBeInTheDocument();
    expect(getByRole("heading", { name: "Set a new password" })).toBeInTheDocument();
  });
});

describe("VerifyEmailClient", () => {
  beforeEach(() => {
    mockedForgot.mockReset();
    mockedResend.mockReset();
    mockedReset.mockReset();
    mockedVerify.mockReset();
  });

  it("renders the missing-token notice and resend flow when no token is present", async () => {
    mockedResend.mockResolvedValue({ sent: true });
    const user = userEvent.setup();
    const { getByText, getByLabelText, getByRole, findByText, findByRole } = renderVerify();

    expect(getByText("Verification link required")).toBeInTheDocument();
    expect(mockedVerify).not.toHaveBeenCalled();

    await user.type(getByLabelText(/Work email/), "  Alice@Example.com ");
    await user.click(getByRole("button", { name: "Send verification email" }));

    expect(mockedResend).toHaveBeenCalledWith("alice@example.com");
    expect(await findByRole("heading", { name: "Resend verification email" })).toBeInTheDocument();
    expect(await findByText("Verification email sent")).toBeInTheDocument();
    expect(getByText(/a new verification email is on its way/)).toBeInTheDocument();
  });

  it("shows a localized resend error", async () => {
    mockedResend.mockRejectedValue(new NetworkError());
    const user = userEvent.setup();
    const { getByLabelText, getByRole, findByText, getByText } = renderVerify();

    await user.type(getByLabelText(/Work email/), "alice@example.com");
    await user.click(getByRole("button", { name: "Send verification email" }));
    expect(
      await findByText("We couldn't reach the server. Check your connection and try again."),
    ).toBeInTheDocument();
    expect(getByText("We couldn't send the verification email")).toBeInTheDocument();
  });

  it("auto-verifies a valid token exactly once and shows the success state", async () => {
    mockedVerify.mockResolvedValue({ verified: true });
    const { findByRole, getByText, getByRole } = renderVerify("verify-token-1234567890");

    expect(getByText("Verifying your email...")).toBeInTheDocument();
    expect(await findByRole("status")).toHaveTextContent("Email verified");
    expect(mockedVerify).toHaveBeenCalledTimes(1);
    expect(mockedVerify).toHaveBeenCalledWith("verify-token-1234567890");
    expect(getByRole("link", { name: /Back to sign in/ })).toHaveAttribute("href", "/login");
  });

  it("shows the invalid-link state with the resend form when the token is rejected", async () => {
    mockedVerify.mockRejectedValue(
      new ApiError({
        status: 400,
        code: "EMAIL_VERIFICATION_TOKEN_INVALID",
        message: "Verification token is invalid or expired",
      }),
    );
    const { findByText, findByRole, getByRole } = renderVerify("verify-token-1234567890");

    expect(await findByText("This verification link is invalid")).toBeInTheDocument();
    expect(getByRole("button", { name: "Send verification email" })).toBeInTheDocument();
    expect(await findByRole("heading", { name: "Resend verification email" })).toBeInTheDocument();
  });

  it("shows a retryable localized error for network failures", async () => {
    mockedVerify.mockRejectedValueOnce(new NetworkError()).mockResolvedValueOnce({ verified: true });
    const user = userEvent.setup();
    const { findByText, findByRole, getByRole } = renderVerify(
      "verify-token-1234567890",
    );

    expect(
      await findByText("We couldn't reach the server. Check your connection and try again."),
    ).toBeInTheDocument();
    expect(getByRole("heading", { name: "We couldn't verify your email" })).toBeInTheDocument();

    await user.click(getByRole("button", { name: "Try again" }));
    expect(await findByRole("status")).toHaveTextContent("Email verified");
    expect(mockedVerify).toHaveBeenCalledTimes(2);
  });
});
