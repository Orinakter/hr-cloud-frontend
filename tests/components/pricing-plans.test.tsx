import { describe, expect, it, vi, beforeEach } from "vitest";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render";
import { PricingPlans } from "@/features/marketing/pricing-plans";
import { getPlans } from "@/lib/api/billing";
import { ApiError } from "@/lib/api/errors";
import type { PublicPlan } from "@/types/api";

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

vi.mock("@/lib/api/billing", () => ({
  getPlans: vi.fn(),
}));

const mockedGetPlans = vi.mocked(getPlans);

const plansFixture: PublicPlan[] = [
  {
    id: "plan-free",
    code: "FREE",
    name: "Free",
    description: "For small teams getting started.",
    maxEmployees: 10,
    maxStorageMb: 100,
    maxAdminSeats: 1,
    features: ["core_hr", "attendance"],
    contactSales: false,
    sortOrder: 1,
    prices: [
      { id: "p1", billingCycle: "MONTHLY", currency: "USD", amountCents: 0 },
      { id: "p2", billingCycle: "YEARLY", currency: "USD", amountCents: 0 },
    ],
  },
  {
    id: "plan-growth",
    code: "GROWTH",
    name: "Growth",
    description: "Payroll and performance for growing teams.",
    maxEmployees: null,
    maxStorageMb: 20480,
    maxAdminSeats: null,
    features: ["core_hr", "payroll"],
    contactSales: false,
    sortOrder: 3,
    prices: [
      { id: "p3", billingCycle: "MONTHLY", currency: "USD", amountCents: 4900 },
      { id: "p4", billingCycle: "YEARLY", currency: "USD", amountCents: 49000 },
    ],
  },
];

function renderPricing() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return renderWithIntl(
    <QueryClientProvider client={client}>
      <PricingPlans />
    </QueryClientProvider>,
  );
}

describe("PricingPlans", () => {
  beforeEach(() => {
    mockedGetPlans.mockReset();
  });

  it("shows a loading state while plans are pending", () => {
    mockedGetPlans.mockReturnValue(new Promise(() => undefined));
    const { getByText } = renderPricing();
    expect(getByText("Loading plans...")).toBeInTheDocument();
  });

  it("renders live plans with prices, limits and feature labels", async () => {
    mockedGetPlans.mockResolvedValue(plansFixture);
    const { findByText, getByRole, getByText } = renderPricing();

    expect(await findByText("Growth")).toBeInTheDocument();
    expect(getByText("Free")).toBeInTheDocument();
    expect(getByText("$49.00")).toBeInTheDocument();
    expect(getByText("Unlimited employees")).toBeInTheDocument();
    expect(getByText("Most popular")).toBeInTheDocument();
    expect(getByRole("link", { name: /Start free/ })).toHaveAttribute("href", "/register");
    expect(getByRole("link", { name: /Get started/ })).toHaveAttribute(
      "href",
      "/register?plan=GROWTH",
    );
  });

  it("switches between monthly and yearly pricing", async () => {
    mockedGetPlans.mockResolvedValue(plansFixture);
    const user = userEvent.setup();
    const { findByText, getByRole } = renderPricing();

    expect(await findByText("$49.00")).toBeInTheDocument();
    await user.click(getByRole("button", { name: "Yearly" }));
    expect(await findByText("$490.00")).toBeInTheDocument();
    expect(getByRole("button", { name: "Yearly" })).toHaveAttribute("aria-pressed", "true");
  });

  it("shows contact sales for plans without public prices", async () => {
    mockedGetPlans.mockResolvedValue([
      {
        ...plansFixture[1],
        id: "plan-enterprise",
        code: "ENTERPRISE",
        name: "Enterprise",
        contactSales: true,
        sortOrder: 5,
        prices: [],
        maxEmployees: null,
        maxStorageMb: null,
        maxAdminSeats: null,
      },
    ]);
    const { findByText, getByRole } = renderPricing();
    expect(await findByText("Enterprise")).toBeInTheDocument();
    expect(getByRole("link", { name: /Contact sales/ })).toHaveAttribute("href", "/contact");
  });

  it("renders an error state and retries", async () => {
    mockedGetPlans.mockRejectedValueOnce(new ApiError({ status: 500, code: "INTERNAL", message: "boom" }));
    const user = userEvent.setup();
    const { findByText, getByRole } = renderPricing();

    expect(await findByText("Couldn't load pricing plans")).toBeInTheDocument();
    mockedGetPlans.mockResolvedValueOnce(plansFixture);
    await user.click(getByRole("button", { name: "Try again" }));
    expect(await findByText("Growth")).toBeInTheDocument();
  });

  it("renders an empty state when no plans are published", async () => {
    mockedGetPlans.mockResolvedValue([]);
    const { findByText } = renderPricing();
    expect(await findByText("No plans are available right now")).toBeInTheDocument();
  });
});
