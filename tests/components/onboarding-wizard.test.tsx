import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render";
import { OnboardingWizard } from "@/features/onboarding/onboarding-wizard";
import {
  getOrganization,
  updateOrganization,
  updateOrganizationSettings,
} from "@/lib/api/organization";
import { createCheckoutSession, getPlans } from "@/lib/api/billing";
import { ApiError, NetworkError } from "@/lib/api/errors";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { redirectToExternal } from "@/lib/utils/redirect";
import type { Organization, PublicPlan, SubscriptionOverview } from "@/types/api";

const authState = vi.hoisted(() => ({ permissions: [] as string[] }));
const subscriptionState = vi.hoisted(() => ({
  overview: null as SubscriptionOverview | null,
  isLoading: false,
}));
const toastSuccess = vi.hoisted(() => vi.fn());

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

vi.mock("@/lib/api/organization", () => ({
  getOrganization: vi.fn(),
  updateOrganization: vi.fn(),
  updateOrganizationSettings: vi.fn(),
}));

vi.mock("@/lib/api/billing", () => ({
  getPlans: vi.fn(),
  createCheckoutSession: vi.fn(),
}));

vi.mock("@/lib/utils/redirect", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/utils/redirect")>();
  return { ...actual, redirectToExternal: vi.fn() };
});

vi.mock("@/lib/auth/auth-context", () => ({
  useAuth: () => ({
    can: (permission: string) => authState.permissions.includes(permission),
  }),
}));

vi.mock("@/lib/subscription/subscription-context", () => ({
  useSubscription: () => ({
    overview: subscriptionState.overview,
    features: subscriptionState.overview?.features ?? [],
    hasFeature: (feature: string) =>
      subscriptionState.overview?.features.some((value) => value === feature) ?? false,
    isLoading: subscriptionState.isLoading,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: vi.fn() },
}));

const mockedGetOrganization = vi.mocked(getOrganization);
const mockedUpdateOrganization = vi.mocked(updateOrganization);
const mockedUpdateOrganizationSettings = vi.mocked(updateOrganizationSettings);
const mockedGetPlans = vi.mocked(getPlans);
const mockedCreateCheckoutSession = vi.mocked(createCheckoutSession);
const mockedRedirectToExternal = vi.mocked(redirectToExternal);

const settingsFixture = {
  currency: "USD",
  timezone: "Asia/Dhaka",
  locale: "en",
  dateFormat: "YYYY-MM-DD",
  weekStartDay: 1,
  fiscalYearStartMonth: 1,
  workingDays: [1, 2, 3, 4, 5],
} satisfies Organization["settings"] & object;

const organizationFixture: Organization = {
  id: "org-1",
  name: "Acme Corp",
  slug: "acme-corp",
  email: "hello@acme.test",
  phone: "+1 555 0100",
  website: "https://acme.test",
  address: "123 Main Street",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  settings: settingsFixture,
  subscription: null,
};

const freeOverview: SubscriptionOverview = {
  organizationId: "org-1",
  plan: {
    id: "plan-free",
    code: "FREE",
    name: "Free",
    description: "For teams getting started.",
    contactSales: false,
    features: ["core_hr"],
  },
  subscription: null,
  fallbackToFree: false,
  reason: "DEFAULT_FREE",
  features: ["core_hr"],
  limits: { maxEmployees: 10, maxStorageMb: 100, maxAdminSeats: 1 },
  usage: {
    employees: { current: 0, limit: 10, remaining: 10 },
    adminSeats: { current: 1, limit: 1, remaining: 0 },
    storage: {
      usedBytes: 0,
      limitMb: 100,
      limitBytes: 104_857_600,
      remainingBytes: 104_857_600,
    },
  },
};

const plansFixture: PublicPlan[] = [
  {
    id: "plan-free",
    code: "FREE",
    name: "Free",
    description: "Core HR for small teams.",
    maxEmployees: 10,
    maxStorageMb: 100,
    maxAdminSeats: 1,
    features: ["core_hr", "attendance"],
    contactSales: false,
    sortOrder: 1,
    prices: [
      { id: "price-free-m", billingCycle: "MONTHLY", currency: "USD", amountCents: 0 },
      { id: "price-free-y", billingCycle: "YEARLY", currency: "USD", amountCents: 0 },
    ],
  },
  {
    id: "plan-growth",
    code: "GROWTH",
    name: "Growth",
    description: "Payroll and performance for growing teams.",
    maxEmployees: null,
    maxStorageMb: 20_480,
    maxAdminSeats: null,
    features: ["core_hr", "payroll"],
    contactSales: false,
    sortOrder: 3,
    prices: [
      { id: "price-growth-m", billingCycle: "MONTHLY", currency: "USD", amountCents: 4900 },
      { id: "price-growth-y", billingCycle: "YEARLY", currency: "USD", amountCents: 49_000 },
    ],
  },
  {
    id: "plan-enterprise",
    code: "ENTERPRISE",
    name: "Enterprise",
    description: "Custom deployment and support.",
    maxEmployees: null,
    maxStorageMb: null,
    maxAdminSeats: null,
    features: ["core_hr", "sso"],
    contactSales: true,
    sortOrder: 4,
    prices: [],
  },
];

function renderWizard(props: Parameters<typeof OnboardingWizard>[0] = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return renderWithIntl(
    <QueryClientProvider client={client}>
      <OnboardingWizard {...props} />
    </QueryClientProvider>,
  );
}

describe("OnboardingWizard", () => {
  beforeEach(() => {
    authState.permissions = [
      PERMISSIONS.ORG_READ,
      PERMISSIONS.ORG_UPDATE,
      PERMISSIONS.SETTINGS_READ,
      PERMISSIONS.SETTINGS_UPDATE,
      PERMISSIONS.BILLING_MANAGE,
      PERMISSIONS.SUBSCRIPTION_READ,
      PERMISSIONS.EMPLOYEE_READ,
      PERMISSIONS.USER_MANAGE,
    ];
    subscriptionState.overview = freeOverview;
    subscriptionState.isLoading = false;
    window.localStorage.clear();
    mockedGetOrganization.mockReset();
    mockedUpdateOrganization.mockReset();
    mockedUpdateOrganizationSettings.mockReset();
    mockedGetPlans.mockReset();
    mockedCreateCheckoutSession.mockReset();
    mockedRedirectToExternal.mockReset();
    toastSuccess.mockReset();
    mockedGetPlans.mockResolvedValue(plansFixture);
  });

  it("shows a loading state while the organization is loading", () => {
    mockedGetOrganization.mockReturnValue(new Promise(() => undefined));
    renderWizard();
    expect(screen.getByRole("status")).toHaveTextContent("Loading your workspace...");
  });

  it("shows the access state when the user lacks organization read permission", () => {
    authState.permissions = [];
    renderWizard();
    expect(screen.getByRole("link", { name: "Go to dashboard" })).toHaveAttribute(
      "href",
      "/dashboard",
    );
    expect(mockedGetOrganization).not.toHaveBeenCalled();
  });

  it("shows the access state for forbidden organization responses", async () => {
    mockedGetOrganization.mockRejectedValue(
      new ApiError({ status: 403, code: "FORBIDDEN", message: "Forbidden" }),
    );
    renderWizard();
    expect(
      await screen.findByRole("link", { name: "Go to dashboard" }),
    ).toBeInTheDocument();
  });

  it("shows a localized error and retries organization loading", async () => {
    mockedGetOrganization.mockRejectedValueOnce(new NetworkError());
    const user = userEvent.setup();
    renderWizard();
    expect(await screen.findByText("We couldn't load your workspace")).toBeInTheDocument();
    expect(
      screen.getByText("We couldn't reach the server. Check your connection and try again."),
    ).toBeInTheDocument();

    mockedGetOrganization.mockResolvedValueOnce(organizationFixture);
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("heading", { name: "Organization profile" }),
    ).toBeInTheDocument();
  });

  it("prefills, validates and saves the organization profile", async () => {
    mockedGetOrganization.mockResolvedValue(organizationFixture);
    mockedUpdateOrganization.mockResolvedValue(organizationFixture);
    const user = userEvent.setup();
    renderWizard();

    const name = await screen.findByLabelText(/Organization name/);
    expect(name).toHaveValue("Acme Corp");
    expect(screen.getByLabelText("Contact email")).toHaveValue("hello@acme.test");
    expect(screen.getByLabelText("Phone")).toHaveValue("+1 555 0100");
    expect(screen.getByLabelText("Website")).toHaveValue("https://acme.test");
    expect(screen.getByLabelText("Address")).toHaveValue("123 Main Street");

    await user.clear(name);
    await user.type(name, "A");
    const email = screen.getByLabelText("Contact email");
    await user.clear(email);
    await user.type(email, "not-an-email");
    const website = screen.getByLabelText("Website");
    await user.clear(website);
    await user.type(website, "ftp://acme.test");
    await user.click(screen.getByRole("button", { name: "Save and continue" }));

    expect(
      await screen.findByText("Organization name must be at least 2 characters"),
    ).toBeInTheDocument();
    expect(await screen.findByText("Enter a valid email address")).toBeInTheDocument();
    expect(
      await screen.findByText("Enter a valid URL starting with http:// or https://"),
    ).toBeInTheDocument();
    expect(mockedUpdateOrganization).not.toHaveBeenCalled();

    await user.clear(name);
    await user.type(name, "  Acme Labs  ");
    await user.clear(email);
    await user.type(email, "  team@acme.test  ");
    await user.clear(website);
    await user.type(website, "https://acme.test/");
    await user.clear(screen.getByLabelText("Phone"));
    await user.clear(screen.getByLabelText("Address"));

    mockedUpdateOrganization.mockRejectedValueOnce(
      new ApiError({ status: 400, code: "VALIDATION_ERROR", message: "Invalid payload" }),
    );
    await user.click(screen.getByRole("button", { name: "Save and continue" }));
    expect(await screen.findByText("Please review the highlighted fields and try again.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Save and continue" }));
    await waitFor(() =>
      expect(mockedUpdateOrganization).toHaveBeenLastCalledWith({
        name: "Acme Labs",
        email: "team@acme.test",
        phone: null,
        website: "https://acme.test/",
        address: null,
      }),
    );
    expect(toastSuccess).toHaveBeenCalledWith("Organization profile saved");
    expect(
      await screen.findByRole("heading", { name: "Localization & work week" }),
    ).toBeInTheDocument();
  }, 20_000);

  it("validates and saves localization and work settings", async () => {
    mockedGetOrganization.mockResolvedValue(organizationFixture);
    mockedUpdateOrganizationSettings.mockResolvedValue(settingsFixture);
    const user = userEvent.setup();
    renderWizard({ initialStep: "settings" });

    const timezone = await screen.findByLabelText("Time zone");
    expect(timezone).toHaveValue("Asia/Dhaka");
    expect(screen.getByRole("button", { name: "Monday" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Sunday" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(screen.getByText("Preview: 2026-12-31")).toBeInTheDocument();

    await user.clear(timezone);
    await user.type(timezone, "Mars/Olympus");
    await user.click(screen.getByRole("button", { name: "Save and continue" }));
    expect(
      await screen.findByText("Enter a valid IANA time zone, such as Asia/Dhaka"),
    ).toBeInTheDocument();
    expect(mockedUpdateOrganizationSettings).not.toHaveBeenCalled();

    await user.clear(timezone);
    await user.type(timezone, "Asia/Dhaka");
    for (const day of ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]) {
      await user.click(screen.getByRole("button", { name: day }));
    }
    await user.click(screen.getByRole("button", { name: "Save and continue" }));
    expect(await screen.findByText("Select at least one working day")).toBeInTheDocument();
    expect(mockedUpdateOrganizationSettings).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Sunday" }));
    await user.click(screen.getByRole("button", { name: "Monday" }));
    await user.click(screen.getByRole("button", { name: "Save and continue" }));

    await waitFor(() =>
      expect(mockedUpdateOrganizationSettings).toHaveBeenCalledWith({
        currency: "USD",
        timezone: "Asia/Dhaka",
        locale: "en",
        dateFormat: "YYYY-MM-DD",
        weekStartDay: 1,
        fiscalYearStartMonth: 1,
        workingDays: [0, 1],
      }),
    );
    expect(toastSuccess).toHaveBeenCalledWith("Work settings saved");
    expect(
      await screen.findByRole("heading", { name: "Choose a plan" }),
    ).toBeInTheDocument();
  }, 20_000);

  it("shows plan loading, error/retry and empty states", async () => {
    mockedGetOrganization.mockResolvedValue(organizationFixture);
    mockedGetPlans.mockReturnValueOnce(new Promise(() => undefined));
    const user = userEvent.setup();
    const view = renderWizard({ initialStep: "plan" });

    expect(
      await screen.findByRole("status", { name: "Loading plans..." }),
    ).toBeInTheDocument();

    view.unmount();

    mockedGetPlans.mockRejectedValueOnce(
      new ApiError({ status: 500, code: "INTERNAL_ERROR", message: "Boom" }),
    );
    const errorView = renderWizard({ initialStep: "plan" });
    expect(await screen.findByText("We couldn't load plans")).toBeInTheDocument();
    expect(
      screen.getByText("Subscription plans are unavailable right now. Please try again."),
    ).toBeInTheDocument();

    mockedGetPlans.mockResolvedValueOnce(plansFixture);
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Growth")).toBeInTheDocument();
    errorView.unmount();

    mockedGetPlans.mockResolvedValueOnce([]);
    renderWizard({ initialStep: "plan" });
    expect(await screen.findByText("No plans are available")).toBeInTheDocument();
  }, 15_000);

  it("completes with the free plan, persists completion and restarts setup", async () => {
    mockedGetOrganization.mockResolvedValue(organizationFixture);
    const user = userEvent.setup();
    const view = renderWizard({ initialStep: "plan" });

    expect(await screen.findByRole("radio", { name: "Select Free" })).toBeChecked();
    const freeButton = await screen.findByRole("button", { name: "Continue with Free" });
    await waitFor(() => expect(freeButton).toBeEnabled());
    await user.click(freeButton);

    expect(
      await screen.findByRole("heading", { name: "You're all set" }),
    ).toBeInTheDocument();
    expect(mockedCreateCheckoutSession).not.toHaveBeenCalled();
    expect(window.localStorage.getItem("hrcloud:onboarding:v1:org-1")).toContain(
      '"completed":true',
    );
    expect(screen.getByRole("link", { name: /Add your employees/ })).toHaveAttribute(
      "href",
      "/employees",
    );
    expect(screen.getByRole("link", { name: /Invite your team/ })).toHaveAttribute(
      "href",
      "/settings/users",
    );
    expect(
      screen.getByRole("link", { name: /Manage subscription & billing/ }),
    ).toHaveAttribute("href", "/settings/subscription");
    expect(screen.getByText("USD · Asia/Dhaka · 5 working days")).toBeInTheDocument();

    view.unmount();

    renderWizard();
    expect(
      await screen.findByRole("heading", { name: "You're all set" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Run setup again" }));
    expect(
      await screen.findByRole("heading", { name: "Organization profile" }),
    ).toBeInTheDocument();
    expect(window.localStorage.getItem("hrcloud:onboarding:v1:org-1")).toBeNull();
  }, 15_000);

  it("preselects a plan from registration and starts yearly checkout for paid plans", async () => {
    mockedGetOrganization.mockResolvedValue(organizationFixture);
    mockedCreateCheckoutSession.mockResolvedValue({
      sessionId: "cs_test_1",
      url: "https://checkout.stripe.test/session/cs_test_1",
    });
    const user = userEvent.setup();
    renderWizard({ initialPlanCode: "GROWTH", initialStep: "plan" });

    const growthRadio = await screen.findByRole("radio", { name: "Select Growth" });
    await waitFor(() => expect(growthRadio).toBeChecked());
    expect(screen.getByRole("radio", { name: "Select Free" })).not.toBeChecked();
    expect(
      screen.getByRole("radio", { name: "Select Enterprise" }),
    ).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Yearly" }));
    const checkoutButton = screen.getByRole("button", { name: "Continue to checkout" });
    await waitFor(() => expect(checkoutButton).toBeEnabled());
    await user.click(checkoutButton);

    await waitFor(() =>
      expect(mockedCreateCheckoutSession).toHaveBeenCalledWith({
        planCode: "GROWTH",
        billingCycle: "YEARLY",
        currency: "USD",
      }),
    );
    expect(mockedRedirectToExternal).toHaveBeenCalledWith(
      "https://checkout.stripe.test/session/cs_test_1",
    );
  }, 15_000);

  it("localizes checkout errors and stays on the plan step", async () => {
    mockedGetOrganization.mockResolvedValue(organizationFixture);
    mockedCreateCheckoutSession.mockRejectedValue(
      new ApiError({
        status: 503,
        code: "STRIPE_NOT_CONFIGURED",
        message: "Stripe is not configured",
      }),
    );
    const user = userEvent.setup();
    renderWizard({ initialStep: "plan" });

    const growthRadio = await screen.findByRole("radio", { name: "Select Growth" });
    await user.click(growthRadio);
    const checkoutButton = screen.getByRole("button", { name: "Continue to checkout" });
    await waitFor(() => expect(checkoutButton).toBeEnabled());
    await user.click(checkoutButton);

    expect(
      await screen.findByText(
        "Online payments aren't configured yet. Please contact support to activate your plan.",
      ),
    ).toBeInTheDocument();
    expect(mockedRedirectToExternal).not.toHaveBeenCalled();
    expect(
      screen.getByRole("heading", { name: "Choose a plan" }),
    ).toBeInTheDocument();
  }, 15_000);

  it("renders read-only steps and blocks checkout without update or billing permissions", async () => {
    authState.permissions = [
      PERMISSIONS.ORG_READ,
      PERMISSIONS.SETTINGS_READ,
      PERMISSIONS.SUBSCRIPTION_READ,
    ];
    mockedGetOrganization.mockResolvedValue(organizationFixture);
    const user = userEvent.setup();
    renderWizard();

    const name = await screen.findByLabelText(/Organization name/);
    expect(name).toBeDisabled();
    expect(
      screen.getByText(
        "You don't have permission to edit the organization profile. Ask a company administrator to update these details.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Save and continue" }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(
      await screen.findByRole("heading", { name: "Localization & work week" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "You don't have permission to change organization settings. Ask a company administrator to make changes.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Time zone")).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(
      await screen.findByRole("heading", { name: "Choose a plan" }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Growth")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Only company administrators can start a subscription. You can review the available plans below.",
      ),
    ).toBeInTheDocument();

    const growthRadio = screen.getByRole("radio", { name: "Select Growth" });
    await user.click(growthRadio);
    expect(screen.getByRole("button", { name: "Continue to checkout" })).toBeDisabled();
    expect(mockedCreateCheckoutSession).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Decide later" }));
    expect(
      await screen.findByRole("heading", { name: "You're all set" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Add your employees/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Invite your team/ })).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Review organization settings/ }),
    ).toHaveAttribute("href", "/organization");
    expect(
      screen.getByRole("link", { name: /Manage subscription & billing/ }),
    ).toHaveAttribute("href", "/settings/subscription");
  }, 15_000);
});
