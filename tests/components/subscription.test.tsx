import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { configure, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render";
import type { Locale } from "@/i18n/routing";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import { ApiError, NetworkError } from "@/lib/api/errors";
import {
  cancelSubscription,
  changePlan,
  createCheckoutSession,
  createPortalSession,
  getPlans,
  getSubscription,
  resumeSubscription,
} from "@/lib/api/billing";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { formatBytes, formatCents, formatDateOnly, formatNumber } from "@/lib/utils/format";
import type {
  OrganizationSummary,
  PublicPlan,
  PublicUser,
  SubscriptionOverview,
} from "@/types/api";
import { SubscriptionPage } from "@/features/billing/subscription-page";

configure({ asyncUtilTimeout: 5000 });

const redirectMock = vi.hoisted(() => vi.fn());
const toastSuccess = vi.hoisted(() => vi.fn());
const toastError = vi.hoisted(() => vi.fn());

const authState = vi.hoisted(() => ({
  user: null as PublicUser | null,
  organization: null as OrganizationSummary | null,
  permissions: [] as string[],
  isPlatformOwner: false,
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
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), back: vi.fn() }),
  usePathname: () => "/settings/subscription",
}));

vi.mock("@/lib/utils/redirect", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/utils/redirect")>();
  return { ...actual, redirectToExternal: redirectMock };
});

vi.mock("@/lib/auth/auth-context", () => ({
  useAuth: () => ({
    user: authState.user,
    organization: authState.organization,
    permissions: authState.permissions,
    isPlatformOwner: authState.isPlatformOwner,
    can: (permission: string) => authState.permissions.includes(permission),
    logout: vi.fn(),
    updateLocale: vi.fn(),
    reloadSession: vi.fn(),
  }),
}));

vi.mock("@/lib/api/billing", () => ({
  getPlans: vi.fn(),
  getSubscription: vi.fn(),
  createCheckoutSession: vi.fn(),
  createPortalSession: vi.fn(),
  changePlan: vi.fn(),
  cancelSubscription: vi.fn(),
  resumeSubscription: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

const mockedGetPlans = vi.mocked(getPlans);
const mockedGetSubscription = vi.mocked(getSubscription);
const mockedCreateCheckoutSession = vi.mocked(createCheckoutSession);
const mockedCreatePortalSession = vi.mocked(createPortalSession);
const mockedChangePlan = vi.mocked(changePlan);
const mockedCancelSubscription = vi.mocked(cancelSubscription);
const mockedResumeSubscription = vi.mocked(resumeSubscription);

const currentUser: PublicUser = {
  id: "user-1",
  email: "admin@example.com",
  name: "Ayesha Rahman",
  role: "COMPANY_ADMIN",
  organizationId: "org-1",
  locale: "en",
  avatarUrl: null,
  emailVerified: true,
  isActive: true,
  employeeId: null,
  departmentId: null,
  createdAt: "2025-03-15T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const organization: OrganizationSummary = {
  id: "org-1",
  name: "Northwind Labs",
  slug: "northwind-labs",
};

const ADMIN_PERMISSIONS = [
  PERMISSIONS.SUBSCRIPTION_READ,
  PERMISSIONS.BILLING_MANAGE,
];

const READ_ONLY_PERMISSIONS = [PERMISSIONS.SUBSCRIPTION_READ];

const plansFixture: PublicPlan[] = [
  {
    id: "plan-free",
    code: "FREE",
    name: "Free",
    description: "For small teams getting started.",
    maxEmployees: 5,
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
    description: "For growing organizations.",
    maxEmployees: 50,
    maxStorageMb: 1024,
    maxAdminSeats: 5,
    features: ["core_hr", "payroll", "basic_reports"],
    contactSales: false,
    sortOrder: 2,
    prices: [
      { id: "price-growth-m", billingCycle: "MONTHLY", currency: "USD", amountCents: 4900 },
      { id: "price-growth-y", billingCycle: "YEARLY", currency: "USD", amountCents: 49000 },
      { id: "price-growth-me", billingCycle: "MONTHLY", currency: "EUR", amountCents: 4500 },
      { id: "price-growth-ye", billingCycle: "YEARLY", currency: "EUR", amountCents: 45000 },
    ],
  },
  {
    id: "plan-scale",
    code: "SCALE",
    name: "Scale",
    description: "For scaling companies.",
    maxEmployees: 200,
    maxStorageMb: 5120,
    maxAdminSeats: 10,
    features: ["core_hr", "payroll", "advanced_analytics"],
    contactSales: false,
    sortOrder: 3,
    prices: [
      { id: "price-scale-m", billingCycle: "MONTHLY", currency: "USD", amountCents: 9900 },
      { id: "price-scale-y", billingCycle: "YEARLY", currency: "USD", amountCents: 99000 },
      { id: "price-scale-me", billingCycle: "MONTHLY", currency: "EUR", amountCents: 8900 },
      { id: "price-scale-ye", billingCycle: "YEARLY", currency: "EUR", amountCents: 89000 },
    ],
  },
  {
    id: "plan-enterprise",
    code: "ENTERPRISE",
    name: "Enterprise",
    description: "For large organizations with custom needs.",
    maxEmployees: null,
    maxStorageMb: null,
    maxAdminSeats: null,
    features: ["core_hr", "sso", "priority_support"],
    contactSales: true,
    sortOrder: 4,
    prices: [],
  },
];

function makeOverview(
  overrides: Partial<SubscriptionOverview> = {},
): SubscriptionOverview {
  return {
    organizationId: "org-1",
    plan: {
      id: "plan-growth",
      code: "GROWTH",
      name: "Growth",
      description: "For growing organizations.",
      contactSales: false,
      features: ["core_hr", "payroll", "basic_reports"],
    },
    subscription: {
      id: "sub-1",
      status: "ACTIVE",
      billingCycle: "MONTHLY",
      currency: "USD",
      currentPeriodStart: "2026-01-01T00:00:00.000Z",
      currentPeriodEnd: "2026-02-01T00:00:00.000Z",
      trialEndsAt: null,
      gracePeriodEndsAt: null,
      cancelAtPeriodEnd: false,
      canceledAt: null,
    },
    fallbackToFree: false,
    reason: "ACTIVE_SUBSCRIPTION",
    features: ["core_hr", "payroll", "basic_reports"],
    limits: { maxEmployees: 50, maxStorageMb: 1024, maxAdminSeats: 5 },
    usage: {
      employees: { current: 12, limit: 50, remaining: 38 },
      adminSeats: { current: 2, limit: 5, remaining: 3 },
      storage: {
        usedBytes: 1024 * 1024,
        limitMb: 1024,
        limitBytes: 1024 * 1024 * 1024,
        remainingBytes: 1024 * 1024 * 1023,
      },
    },
    ...overrides,
  };
}

const paidOverview = makeOverview();

const freeOverview = makeOverview({
  plan: {
    id: "plan-free",
    code: "FREE",
    name: "Free",
    description: "For small teams getting started.",
    contactSales: false,
    features: ["core_hr", "attendance"],
  },
  subscription: null,
  fallbackToFree: false,
  reason: "DEFAULT_FREE",
  features: ["core_hr", "attendance"],
  limits: { maxEmployees: 5, maxStorageMb: 100, maxAdminSeats: 1 },
  usage: {
    employees: { current: 2, limit: 5, remaining: 3 },
    adminSeats: { current: 1, limit: 1, remaining: 0 },
    storage: {
      usedBytes: 0,
      limitMb: 100,
      limitBytes: 100 * 1024 * 1024,
      remainingBytes: 100 * 1024 * 1024,
    },
  },
});

const cancelingOverview = makeOverview({
  subscription: {
    ...paidOverview.subscription!,
    cancelAtPeriodEnd: true,
  },
});

const scaleOverview = makeOverview({
  plan: {
    id: "plan-scale",
    code: "SCALE",
    name: "Scale",
    description: "For scaling companies.",
    contactSales: false,
    features: ["core_hr", "payroll", "advanced_analytics"],
  },
  features: ["core_hr", "payroll", "advanced_analytics"],
  limits: { maxEmployees: 200, maxStorageMb: 5120, maxAdminSeats: 10 },
});

const fallbackOverview = makeOverview({
  plan: {
    id: "plan-free",
    code: "FREE",
    name: "Free",
    description: "For small teams getting started.",
    contactSales: false,
    features: ["core_hr", "attendance"],
  },
  subscription: {
    ...paidOverview.subscription!,
    status: "CANCELED",
    cancelAtPeriodEnd: false,
  },
  fallbackToFree: true,
  reason: "FALLBACK_FREE",
  features: ["core_hr", "attendance"],
  limits: { maxEmployees: 5, maxStorageMb: 100, maxAdminSeats: 1 },
});

function renderPage(
  initialFeedback?: "success" | "cancelled" | null,
  locale: Locale = "en",
  seed?: SubscriptionOverview,
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  if (seed) {
    client.setQueryData(queryKeys.subscription, seed);
  }
  return renderWithIntl(
    <QueryClientProvider client={client}>
      <SubscriptionPage initialFeedback={initialFeedback} />
    </QueryClientProvider>,
    undefined,
    locale,
  );
}

function makeApiError(status: number, code: string, message = "Error"): ApiError {
  return new ApiError({ status, code, message });
}

beforeEach(() => {
  vi.clearAllMocks();
  redirectMock.mockReset();
  toastSuccess.mockReset();
  toastError.mockReset();

  mockedGetPlans.mockReset();
  mockedGetSubscription.mockReset();
  mockedCreateCheckoutSession.mockReset();
  mockedCreatePortalSession.mockReset();
  mockedChangePlan.mockReset();
  mockedCancelSubscription.mockReset();
  mockedResumeSubscription.mockReset();

  mockedGetPlans.mockResolvedValue(plansFixture);
  mockedGetSubscription.mockResolvedValue(paidOverview);

  authState.user = currentUser;
  authState.organization = organization;
  authState.permissions = [...ADMIN_PERMISSIONS];
  authState.isPlatformOwner = false;
});

describe("SubscriptionPage access gates", () => {
  it("shows a platform-specific access state for platform owners without querying", () => {
    authState.user = { ...currentUser, role: "PLATFORM_OWNER", organizationId: null };
    authState.organization = null;
    authState.permissions = [PERMISSIONS.PLATFORM_MANAGE];
    authState.isPlatformOwner = true;

    renderPage();

    expect(
      screen.getAllByText(enMessages.subscription.access.platformTitle).length,
    ).toBeGreaterThan(0);
    expect(mockedGetSubscription).not.toHaveBeenCalled();
    expect(mockedGetPlans).not.toHaveBeenCalled();
  });

  it("shows a no-organization state when the user has no workspace", () => {
    authState.user = { ...currentUser, organizationId: null };
    authState.organization = null;

    renderPage();

    expect(
      screen.getAllByText(enMessages.subscription.access.noOrganizationTitle).length,
    ).toBeGreaterThan(0);
    expect(mockedGetSubscription).not.toHaveBeenCalled();
  });

  it("shows a forbidden state without subscription:read", () => {
    authState.permissions = [PERMISSIONS.SETTINGS_READ];

    renderPage();

    expect(
      screen.getAllByText(enMessages.subscription.access.forbiddenTitle).length,
    ).toBeGreaterThan(0);
    expect(mockedGetSubscription).not.toHaveBeenCalled();
  });
});

describe("SubscriptionPage overview and usage", () => {
  it("shows a loading state while subscription details are pending", () => {
    mockedGetSubscription.mockReturnValue(new Promise(() => undefined));

    renderPage();

    expect(screen.getByText(enMessages.subscription.loading)).toBeInTheDocument();
  });

  it("shows an error state and retries loading the subscription", async () => {
    const user = userEvent.setup();
    mockedGetSubscription
      .mockRejectedValueOnce(new NetworkError())
      .mockResolvedValue(paidOverview);

    renderPage();

    expect(
      await screen.findByText(enMessages.subscription.errors.loadTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.subscription.errors.network),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: enMessages.subscription.actions.retry }),
    );

    expect(
      await screen.findByText(enMessages.subscription.overview.title),
    ).toBeInTheDocument();
    expect(mockedGetSubscription).toHaveBeenCalledTimes(2);
  });

  it("renders plan, status, billing period and usage meters from live data", async () => {
    renderPage();

    expect(
      await screen.findByText(enMessages.subscription.overview.title),
    ).toBeInTheDocument();

    expect(screen.getByText(enMessages.subscription.overview.status.ACTIVE)).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.subscription.overview.reasons.ACTIVE_SUBSCRIPTION),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(enMessages.subscription.overview.cycles.MONTHLY).length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText("USD").length).toBeGreaterThan(0);

    const start = formatDateOnly(paidOverview.subscription!.currentPeriodStart, "en");
    const end = formatDateOnly(paidOverview.subscription!.currentPeriodEnd, "en");
    expect(
      screen.getByText(
        enMessages.subscription.overview.periodValue.replace("{start}", start).replace("{end}", end),
      ),
    ).toBeInTheDocument();

    expect(screen.getByText(enMessages.subscription.usage.title)).toBeInTheDocument();
    expect(
      screen.getByText(
        enMessages.subscription.usage.of
          .replace("{current}", formatNumber(12, "en"))
          .replace("{limit}", formatNumber(50, "en")),
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        enMessages.subscription.usage.remaining.replace("{remaining}", formatNumber(38, "en")),
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("24%")).toBeInTheDocument();

    expect(
      screen.getByText(
        enMessages.subscription.usage.of
          .replace("{current}", formatNumber(2, "en"))
          .replace("{limit}", formatNumber(5, "en")),
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        enMessages.subscription.usage.remaining.replace("{remaining}", formatNumber(3, "en")),
      ),
    ).toBeInTheDocument();

    const storage = paidOverview.usage.storage;
    expect(
      screen.getByText(
        enMessages.subscription.usage.of
          .replace("{current}", formatBytes(storage.usedBytes, "en"))
          .replace("{limit}", formatBytes(storage.limitBytes, "en")),
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        enMessages.subscription.usage.remaining.replace(
          "{remaining}",
          formatBytes(storage.remainingBytes, "en"),
        ),
      ),
    ).toBeInTheDocument();
  });

  it("renders unlimited usage and a missing subscription honestly", async () => {
    mockedGetSubscription.mockResolvedValue(
      makeOverview({
        subscription: null,
        plan: { ...paidOverview.plan, code: "ENTERPRISE", contactSales: true },
        usage: {
          employees: { current: 8, limit: null, remaining: null },
          adminSeats: { current: 3, limit: null, remaining: null },
          storage: {
            usedBytes: 2048,
            limitMb: null,
            limitBytes: null,
            remainingBytes: null,
          },
        },
      }),
    );

    renderPage();

    expect(
      await screen.findByText(enMessages.subscription.overview.title),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.subscription.overview.statusNone)).toBeInTheDocument();
    expect(screen.getAllByText(enMessages.subscription.usage.unlimited)).toHaveLength(3);
    expect(
      screen.getByText(
        enMessages.subscription.usage.ofUnlimited.replace(
          "{current}",
          formatNumber(8, "en"),
        ),
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        enMessages.subscription.usage.ofUnlimited.replace(
          "{current}",
          formatBytes(2048, "en"),
        ),
      ),
    ).toBeInTheDocument();
  });
});

describe("SubscriptionPage plan management", () => {
  it("shows read-only notices and disables billing actions without billing:manage", async () => {
    authState.permissions = [...READ_ONLY_PERMISSIONS];

    renderPage();

    const growthCard = await screen.findByRole("article", { name: "Growth" });
    expect(
      within(growthCard).getByRole("button", {
        name: enMessages.subscription.plans.actions.current,
      }),
    ).toBeDisabled();

    expect(
      screen.getByText(enMessages.subscription.overview.readOnly),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.subscription.plans.readOnly)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: enMessages.subscription.overview.actions.portal }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: enMessages.subscription.overview.actions.cancel }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: enMessages.subscription.overview.actions.resume }),
    ).not.toBeInTheDocument();

    const scaleCard = screen.getByRole("article", { name: "Scale" });
    expect(
      within(scaleCard).getByRole("button", {
        name: enMessages.subscription.plans.actions.managerOnly,
      }),
    ).toBeDisabled();
  });

  it("starts checkout for a paid plan with the selected price currency and redirects", async () => {
    const user = userEvent.setup();
    mockedGetSubscription.mockResolvedValue(freeOverview);
    mockedCreateCheckoutSession.mockResolvedValue({
      sessionId: "cs_test_1",
      url: "https://checkout.stripe.com/c/pay/cs_test_1",
    });

    renderPage();

    const growthCard = await screen.findByRole("article", { name: "Growth" });
    const freeCard = screen.getByRole("article", { name: "Free" });
    expect(
      within(freeCard).getByRole("button", {
        name: enMessages.subscription.plans.actions.current,
      }),
    ).toBeDisabled();

    const enterpriseCard = screen.getByRole("article", { name: "Enterprise" });
    expect(
      within(enterpriseCard).getByRole("link", {
        name: enMessages.subscription.plans.actions.contactSales,
      }),
    ).toHaveAttribute("href", "/contact");

    await user.click(
      within(growthCard).getByRole("button", {
        name: enMessages.subscription.plans.actions.checkout.replace("{plan}", "Growth"),
      }),
    );

    await waitFor(() =>
      expect(mockedCreateCheckoutSession).toHaveBeenCalledWith({
        planCode: "GROWTH",
        billingCycle: "MONTHLY",
        currency: "USD",
      }),
    );
    expect(redirectMock).toHaveBeenCalledWith("https://checkout.stripe.com/c/pay/cs_test_1");
  });

  it("switches billing cycle and currency before checkout", async () => {
    const user = userEvent.setup();
    mockedGetSubscription.mockResolvedValue(freeOverview);
    mockedCreateCheckoutSession.mockResolvedValue({
      sessionId: "cs_test_2",
      url: "https://checkout.stripe.com/c/pay/cs_test_2",
    });

    renderPage();

    const growthCard = await screen.findByRole("article", { name: "Growth" });
    expect(
      within(growthCard).getByText(
        formatCents(4900, "USD", "en", { maximumFractionDigits: 2 }),
      ),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: enMessages.subscription.plans.yearly }),
    );
    expect(
      within(growthCard).getByText(
        formatCents(49000, "USD", "en", { maximumFractionDigits: 2 }),
      ),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("combobox", { name: enMessages.subscription.plans.currencyLabel }),
    );
    await user.click(screen.getByRole("option", { name: "EUR" }));

    expect(
      within(growthCard).getByText(
        formatCents(45000, "EUR", "en", { maximumFractionDigits: 2 }),
      ),
    ).toBeInTheDocument();

    await user.click(
      within(growthCard).getByRole("button", {
        name: enMessages.subscription.plans.actions.checkout.replace("{plan}", "Growth"),
      }),
    );

    await waitFor(() =>
      expect(mockedCreateCheckoutSession).toHaveBeenCalledWith({
        planCode: "GROWTH",
        billingCycle: "YEARLY",
        currency: "EUR",
      }),
    );
  });

  it("blocks checkout when the backend returns an unsafe redirect URL", async () => {
    const user = userEvent.setup();
    mockedGetSubscription.mockResolvedValue(freeOverview);
    mockedCreateCheckoutSession.mockResolvedValue({
      sessionId: "cs_test_bad",
      url: "http://checkout.stripe.com/c/pay/cs_test_bad",
    });

    renderPage();

    const growthCard = await screen.findByRole("article", { name: "Growth" });
    await user.click(
      within(growthCard).getByRole("button", {
        name: enMessages.subscription.plans.actions.checkout.replace("{plan}", "Growth"),
      }),
    );

    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(
        enMessages.subscription.errors.invalidRedirect,
      ),
    );
    expect(redirectMock).not.toHaveBeenCalled();
    expect(
      screen.getByText(enMessages.subscription.errors.invalidRedirect),
    ).toBeInTheDocument();
  });

  it("changes plans after confirmation and updates the cached subscription", async () => {
    const user = userEvent.setup();
    mockedChangePlan.mockResolvedValue(scaleOverview);

    renderPage();

    const scaleCard = await screen.findByRole("article", { name: "Scale" });
    await user.click(
      within(scaleCard).getByRole("button", {
        name: enMessages.subscription.plans.actions.change.replace("{plan}", "Scale"),
      }),
    );

    const dialog = await screen.findByRole("alertdialog");
    expect(
      within(dialog).getByText(
        enMessages.subscription.plans.changeDialog.title.replace("{plan}", "Scale"),
      ),
    ).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.subscription.plans.changeDialog.confirm,
      }),
    );

    await waitFor(() =>
      expect(mockedChangePlan).toHaveBeenCalledWith({
        planCode: "SCALE",
        billingCycle: "MONTHLY",
        currency: "USD",
      }),
    );
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.subscription.toasts.planChanged);
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());

    const updatedScaleCard = await screen.findByRole("article", { name: "Scale" });
    expect(
      within(updatedScaleCard).getByRole("button", {
        name: enMessages.subscription.plans.actions.current,
      }),
    ).toBeDisabled();
  });

  it("keeps the change-plan dialog open and surfaces API errors", async () => {
    const user = userEvent.setup();
    const error = makeApiError(409, "SUBSCRIPTION_NOT_ACTIVE");
    mockedChangePlan.mockRejectedValue(error);

    renderPage();

    const scaleCard = await screen.findByRole("article", { name: "Scale" });
    await user.click(
      within(scaleCard).getByRole("button", {
        name: enMessages.subscription.plans.actions.change.replace("{plan}", "Scale"),
      }),
    );
    const dialog = await screen.findByRole("alertdialog");
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.subscription.plans.changeDialog.confirm,
      }),
    );

    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(
        enMessages.subscription.errors.codes.SUBSCRIPTION_NOT_ACTIVE,
      ),
    );
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.subscription.errors.actionTitle),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(enMessages.subscription.errors.codes.SUBSCRIPTION_NOT_ACTIVE).length,
    ).toBeGreaterThan(0);
  });

  it("cancels immediately from the cancel dialog and refreshes the overview", async () => {
    const user = userEvent.setup();
    mockedCancelSubscription.mockResolvedValue(fallbackOverview);

    renderPage();

    expect(
      await screen.findByText(enMessages.subscription.overview.title),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: enMessages.subscription.overview.actions.cancel }),
    );

    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText(enMessages.subscription.cancelDialog.descriptionScheduled),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("button", { name: enMessages.subscription.cancelDialog.confirmScheduled }),
    ).toBeInTheDocument();

    const checkbox = within(dialog).getByRole("checkbox", {
      name: enMessages.subscription.cancelDialog.immediateLabel,
    });
    await user.click(checkbox);
    expect(
      within(dialog).getByText(enMessages.subscription.cancelDialog.descriptionImmediate),
    ).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole("button", { name: enMessages.subscription.cancelDialog.confirmImmediate }),
    );

    await waitFor(() => expect(mockedCancelSubscription).toHaveBeenCalledWith({ immediate: true }));
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.subscription.toasts.canceled);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(
      await screen.findByText(enMessages.subscription.overview.fallbackNoticeTitle),
    ).toBeInTheDocument();
  });

  it("shows a scheduled cancellation warning and resumes the subscription", async () => {
    const user = userEvent.setup();
    mockedGetSubscription.mockResolvedValue(cancelingOverview);
    mockedResumeSubscription.mockResolvedValue(paidOverview);

    renderPage();

    expect(
      await screen.findByText(enMessages.subscription.overview.cancelScheduledTitle),
    ).toBeInTheDocument();
    const date = formatDateOnly(cancelingOverview.subscription!.currentPeriodEnd, "en");
    expect(
      screen.getByText(
        enMessages.subscription.overview.cancelScheduledDescription.replace("{date}", date),
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: enMessages.subscription.overview.actions.cancel }),
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: enMessages.subscription.overview.actions.resume }),
    );

    await waitFor(() => expect(mockedResumeSubscription).toHaveBeenCalledTimes(1));
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.subscription.toasts.resumed);
    await waitFor(() =>
      expect(
        screen.queryByText(enMessages.subscription.overview.cancelScheduledTitle),
      ).not.toBeInTheDocument(),
    );
  });

  it("opens the billing portal and redirects to its URL", async () => {
    const user = userEvent.setup();
    mockedCreatePortalSession.mockResolvedValue({
      url: "https://billing.stripe.com/p/session_1",
    });

    renderPage();

    await screen.findByText(enMessages.subscription.overview.title);
    await user.click(
      screen.getByRole("button", { name: enMessages.subscription.overview.actions.portal }),
    );

    await waitFor(() => expect(mockedCreatePortalSession).toHaveBeenCalledTimes(1));
    expect(redirectMock).toHaveBeenCalledWith("https://billing.stripe.com/p/session_1");
  });

  it("maps portal errors such as a missing billing customer", async () => {
    const user = userEvent.setup();
    mockedCreatePortalSession.mockRejectedValue(
      makeApiError(409, "BILLING_CUSTOMER_NOT_FOUND"),
    );

    renderPage();

    await screen.findByText(enMessages.subscription.overview.title);
    await user.click(
      screen.getByRole("button", { name: enMessages.subscription.overview.actions.portal }),
    );

    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(
        enMessages.subscription.errors.codes.BILLING_CUSTOMER_NOT_FOUND,
      ),
    );
    expect(redirectMock).not.toHaveBeenCalled();
    expect(
      screen.getByText(enMessages.subscription.errors.codes.BILLING_CUSTOMER_NOT_FOUND),
    ).toBeInTheDocument();
  });
});

describe("SubscriptionPage checkout return feedback", () => {
  it("shows cancelled feedback without altering the subscription", async () => {
    renderPage("cancelled");

    expect(
      await screen.findByText(enMessages.subscription.feedback.cancelledTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.subscription.feedback.cancelledDescription),
    ).toBeInTheDocument();
    expect(mockedGetSubscription).toHaveBeenCalledTimes(1);
  });

  it("refetches the server state and confirms an active paid subscription", async () => {
    mockedGetSubscription.mockResolvedValue(paidOverview);

    // Simulate fresh cached state from the shared subscription provider.
    renderPage("success", "en", freeOverview);

    expect(
      await screen.findByText(enMessages.subscription.feedback.successConfirmedTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.subscription.feedback.successConfirmedDescription),
    ).toBeInTheDocument();
    await waitFor(() => expect(mockedGetSubscription).toHaveBeenCalled());
  });

  it("keeps success pending until the server reports a paid plan, with manual refresh", async () => {
    const user = userEvent.setup();
    mockedGetSubscription.mockResolvedValue(freeOverview);

    renderPage("success", "en", freeOverview);

    expect(
      await screen.findByText(enMessages.subscription.feedback.successPendingTitle),
    ).toBeInTheDocument();
    await waitFor(() => expect(mockedGetSubscription).toHaveBeenCalled());

    mockedGetSubscription.mockResolvedValue(paidOverview);
    await user.click(
      screen.getByRole("button", { name: enMessages.subscription.actions.refreshStatus }),
    );

    expect(
      await screen.findByText(enMessages.subscription.feedback.successConfirmedTitle),
    ).toBeInTheDocument();
    await waitFor(() => expect(mockedGetSubscription.mock.calls.length).toBeGreaterThanOrEqual(2));
  });
});

describe("SubscriptionPage localization", () => {
  it.each([
    ["bn", bnMessages],
    ["hi", hiMessages],
  ] as const)("renders localized %s labels and messages", async (locale, messages) => {
    renderPage(null, locale);

    expect(
      await screen.findByRole("heading", { level: 1, name: messages.subscription.title }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(messages.subscription.overview.title),
    ).toBeInTheDocument();
    expect(
      screen.getByText(messages.subscription.overview.status.ACTIVE),
    ).toBeInTheDocument();
    expect(
      screen.getByText(messages.subscription.overview.statusLabel),
    ).toBeInTheDocument();
    expect(
      screen.getByText(messages.subscription.usage.title),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: messages.subscription.overview.actions.portal }),
    ).toBeInTheDocument();
  });
});
