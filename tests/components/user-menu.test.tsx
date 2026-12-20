import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render";
import type { PublicUser } from "@/types/api";

const toastError = vi.hoisted(() => vi.fn());

const authState = vi.hoisted(() => ({
  value: {
    user: null as PublicUser | null,
    isPlatformOwner: false,
    logout: (async () => undefined) as () => Promise<void>,
  },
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
}));

vi.mock("@/lib/auth/auth-context", () => ({
  useAuth: () => authState.value,
}));

vi.mock("sonner", () => ({
  toast: { error: toastError, success: vi.fn() },
}));

import { UserMenu } from "@/components/layout/user-menu";

const baseUser: PublicUser = {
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
};

beforeEach(() => {
  if (!Element.prototype.hasPointerCapture) {
    Element.prototype.hasPointerCapture = () => false;
    Element.prototype.setPointerCapture = () => undefined;
    Element.prototype.releasePointerCapture = () => undefined;
  }
  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = () => undefined;
  }
  toastError.mockReset();
  authState.value = {
    user: baseUser,
    isPlatformOwner: false,
    logout: vi.fn(async () => undefined),
  };
});

describe("UserMenu", () => {
  it("shows account links and signs out through auth context", async () => {
    let resolveLogout: (() => void) | undefined;
    authState.value.logout = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveLogout = resolve;
        }),
    );
    const user = userEvent.setup();
    renderWithIntl(<UserMenu />);

    await user.click(screen.getByRole("button", { name: "Account menu" }));
    expect(await screen.findByRole("menuitem", { name: "My profile" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Subscription & billing" })).toBeInTheDocument();

    await user.click(screen.getByRole("menuitem", { name: "Sign out" }));
    expect(authState.value.logout).toHaveBeenCalledTimes(1);
    const pendingItem = await screen.findByRole("menuitem", { name: "Signing out..." });
    expect(pendingItem).toHaveAttribute("aria-disabled", "true");

    resolveLogout?.();
    await waitFor(() => {
      expect(screen.getByRole("menuitem", { name: "Sign out" })).not.toHaveAttribute(
        "aria-disabled",
        "true",
      );
    });
  });

  it("shows a localized error toast if logout unexpectedly rejects", async () => {
    authState.value.logout = vi.fn().mockRejectedValue(new Error("unexpected"));
    const user = userEvent.setup();
    renderWithIntl(<UserMenu />);

    await user.click(screen.getByRole("button", { name: "Account menu" }));
    await user.click(await screen.findByRole("menuitem", { name: "Sign out" }));

    await waitFor(() => {
      expect(toastError).toHaveBeenCalledWith(
        "Sign out didn't complete cleanly. Please try again.",
      );
    });
  });
});
