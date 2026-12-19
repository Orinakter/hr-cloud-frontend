import { describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/dashboard",
}));

import { useAuth } from "@/lib/auth/auth-context";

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
});
