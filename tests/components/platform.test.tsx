import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactElement, ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  configure,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render";
import type { Locale } from "@/i18n/routing";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import { ApiError, NetworkError } from "@/lib/api/errors";
import {
  assignOrganizationSubscription,
  createPlatformPlan,
  createPlatformPrice,
  deletePlatformPlan,
  deletePlatformPrice,
  getPlatformPlans,
  getPlatformSubscriptions,
  updatePlatformPlan,
  updatePlatformPrice,
} from "@/lib/api/billing";
import { formatCents, formatDateOnly } from "@/lib/utils/format";
import type {
  PlatformPlan,
  PlatformPlanPrice,
  PlatformSubscription,
  SubscriptionOverview,
} from "@/types/api";
import { PlatformOverview } from "@/features/platform/platform-overview";
import { PlatformTabs } from "@/features/platform/platform-tabs";
import { PlatformPlans } from "@/features/platform/platform-plans";
import { PlatformSubscriptions } from "@/features/platform/platform-subscriptions";
import { PlatformAssignSubscription } from "@/features/platform/platform-assign-subscription";
import { buildAssignSubscriptionHref } from "@/features/platform/platform-config";
import PlatformLayout from "../../src/app/[locale]/(app)/platform/layout";

configure({ asyncUtilTimeout: 5000 });

const toastSuccess = vi.hoisted(() => vi.fn());
const toastError = vi.hoisted(() => vi.fn());
const routerMock = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  back: vi.fn(),
}));
const pathnameState = vi.hoisted(() => ({ value: "/platform" }));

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
  useRouter: () => routerMock,
  usePathname: () => pathnameState.value,
}));

vi.mock("@/lib/auth/auth-guard", () => ({
  AuthGuard: ({
    children,
    requirePlatformOwner,
  }: {
    children: ReactNode;
    requirePlatformOwner?: boolean;
  }) => (
    <div
      data-testid="auth-guard"
      data-platform-owner-guard={requirePlatformOwner ? "true" : "false"}
    >
      {children}
    </div>
  ),
}));

vi.mock("@/lib/api/billing", () => ({
  getPlatformPlans: vi.fn(),
  createPlatformPlan: vi.fn(),
  updatePlatformPlan: vi.fn(),
  deletePlatformPlan: vi.fn(),
  createPlatformPrice: vi.fn(),
  updatePlatformPrice: vi.fn(),
  deletePlatformPrice: vi.fn(),
  getPlatformSubscriptions: vi.fn(),
  assignOrganizationSubscription: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

const mockedGetPlatformPlans = vi.mocked(getPlatformPlans);
const mockedCreatePlatformPlan = vi.mocked(createPlatformPlan);
const mockedUpdatePlatformPlan = vi.mocked(updatePlatformPlan);
const mockedDeletePlatformPlan = vi.mocked(deletePlatformPlan);
const mockedCreatePlatformPrice = vi.mocked(createPlatformPrice);
const mockedUpdatePlatformPrice = vi.mocked(updatePlatformPrice);
const mockedDeletePlatformPrice = vi.mocked(deletePlatformPrice);
const mockedGetPlatformSubscriptions = vi.mocked(getPlatformSubscriptions);
const mockedAssignOrganizationSubscription = vi.mocked(
  assignOrganizationSubscription,
);

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function fieldLabel(label: string): RegExp {
  return new RegExp(`^${escapeRegExp(label)}\\*?$`);
}

function replaceTokens(template: string, values: Record<string, string>): string {
  let result = template;
  for (const [key, value] of Object.entries(values)) {
    result = result.replace(`{${key}}`, value);
  }
  return result;
}

function renderWithClient(ui: ReactElement, locale: Locale = "en") {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return {
    client,
    ...renderWithIntl(
      <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
      {},
      locale,
    ),
  };
}

function makePrice(overrides: Partial<PlatformPlanPrice> = {}): PlatformPlanPrice {
  return {
    id: "price-growth-monthly",
    billingCycle: "MONTHLY",
    currency: "USD",
    amountCents: 4900,
    stripePriceId: "price_123",
    isActive: true,
    createdAt: "2026-01-02T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
    ...overrides,
  };
}

function makePlan(overrides: Partial<PlatformPlan> = {}): PlatformPlan {
  return {
    id: "plan-growth",
    code: "GROWTH",
    name: "Growth",
    description: "For growing teams",
    maxEmployees: 50,
    maxStorageMb: null,
    maxAdminSeats: 3,
    features: ["core_hr", "payroll"],
    contactSales: false,
    sortOrder: 2,
    isPublic: true,
    isActive: true,
    subscriptionCount: 4,
    prices: [
      makePrice(),
      makePrice({
        id: "price-growth-yearly",
        billingCycle: "YEARLY",
        amountCents: 49000,
        stripePriceId: null,
      }),
    ],
    createdAt: "2026-01-02T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
    ...overrides,
  };
}

const enterprisePlan: PlatformPlan = {
  id: "plan-enterprise",
  code: "ENTERPRISE",
  name: "Enterprise",
  description: "Custom deployments",
  maxEmployees: null,
  maxStorageMb: 5000,
  maxAdminSeats: null,
  features: ["core_hr", "sso"],
  contactSales: true,
  sortOrder: 3,
  isPublic: false,
  isActive: false,
  subscriptionCount: 1,
  prices: [],
  createdAt: "2026-01-03T00:00:00.000Z",
  updatedAt: "2026-01-03T00:00:00.000Z",
};

function makeSubscription(
  overrides: Partial<PlatformSubscription> = {},
): PlatformSubscription {
  return {
    id: "sub-1",
    organization: {
      id: "org-alpha",
      name: "Alpha Labs",
      slug: "alpha-labs",
    },
    plan: {
      id: "plan-growth",
      code: "GROWTH",
      name: "Growth",
    },
    status: "ACTIVE",
    billingCycle: "MONTHLY",
    currency: "USD",
    stripeCustomerId: null,
    stripeSubscriptionId: null,
    currentPeriodStart: "2026-01-01T00:00:00.000Z",
    currentPeriodEnd: "2026-02-01T00:00:00.000Z",
    trialEndsAt: null,
    gracePeriodEndsAt: null,
    cancelAtPeriodEnd: true,
    canceledAt: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

const subscriptionOverview: SubscriptionOverview = {
  organizationId: "org-alpha",
  plan: {
    id: "plan-growth",
    code: "GROWTH",
    name: "Growth",
    description: "For growing teams",
    contactSales: false,
    features: ["core_hr", "payroll"],
  },
  subscription: {
    id: "sub-1",
    status: "PAST_DUE",
    billingCycle: "YEARLY",
    currency: "USD",
    currentPeriodStart: "2026-01-01T00:00:00.000Z",
    currentPeriodEnd: "2027-01-01T00:00:00.000Z",
    trialEndsAt: null,
    gracePeriodEndsAt: null,
    cancelAtPeriodEnd: true,
    canceledAt: null,
  },
  fallbackToFree: false,
  reason: "ACTIVE_SUBSCRIPTION",
  features: ["core_hr", "payroll"],
  limits: { maxEmployees: 50, maxStorageMb: null, maxAdminSeats: 3 },
  usage: {
    employees: { current: 12, limit: 50, remaining: 38 },
    adminSeats: { current: 2, limit: 3, remaining: 1 },
    storage: {
      usedBytes: 1024,
      limitMb: null,
      limitBytes: null,
      remainingBytes: null,
    },
  },
};

beforeEach(() => {
  vi.clearAllMocks();
  mockedGetPlatformPlans.mockReset();
  mockedCreatePlatformPlan.mockReset();
  mockedUpdatePlatformPlan.mockReset();
  mockedDeletePlatformPlan.mockReset();
  mockedCreatePlatformPrice.mockReset();
  mockedUpdatePlatformPrice.mockReset();
  mockedDeletePlatformPrice.mockReset();
  mockedGetPlatformSubscriptions.mockReset();
  mockedAssignOrganizationSubscription.mockReset();
  toastSuccess.mockReset();
  toastError.mockReset();
  routerMock.push.mockReset();
  routerMock.replace.mockReset();
  routerMock.back.mockReset();
  pathnameState.value = "/platform";
});

describe("platform shell and overview", () => {
  it("renders the overview cards with localized links", () => {
    renderWithIntl(<PlatformOverview />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: enMessages.platform.title,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.platform.description)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: enMessages.platform.overview.plansAction }),
    ).toHaveAttribute("href", "/platform/plans");
    expect(
      screen.getByRole("link", {
        name: enMessages.platform.overview.subscriptionsAction,
      }),
    ).toHaveAttribute("href", "/platform/subscriptions");
    expect(screen.getByText(enMessages.platform.overview.noteTitle)).toBeInTheDocument();
  });

  it("marks the active platform tab and guards the layout for platform owners", () => {
    pathnameState.value = "/platform/subscriptions";
    const tabsView = renderWithIntl(<PlatformTabs />);
    const nav = screen.getByRole("navigation", {
      name: enMessages.platform.nav.label,
    });
    expect(within(nav).getAllByRole("link")).toHaveLength(3);
    expect(
      within(nav).getByRole("link", {
        name: enMessages.platform.nav.subscriptions,
      }),
    ).toHaveAttribute("aria-current", "page");
    expect(
      within(nav).getByRole("link", { name: enMessages.platform.nav.plans }),
    ).not.toHaveAttribute("aria-current");
    tabsView.unmount();

    renderWithIntl(
      <PlatformLayout>
        <p>Protected platform content</p>
      </PlatformLayout>,
    );
    expect(screen.getByTestId("auth-guard")).toHaveAttribute(
      "data-platform-owner-guard",
      "true",
    );
    expect(screen.getByText("Protected platform content")).toBeInTheDocument();
    expect(
      screen.getByRole("navigation", { name: enMessages.platform.nav.label }),
    ).toBeInTheDocument();
  });
});

describe("PlatformPlans", () => {
  it("lists plans sorted by sortOrder with limits, features, and prices", async () => {
    mockedGetPlatformPlans.mockResolvedValue([enterprisePlan, makePlan()]);

    renderWithClient(<PlatformPlans />);

    expect(
      await screen.findByRole("heading", { level: 2, name: "Growth" }),
    ).toBeInTheDocument();
    expect(
      screen
        .getAllByRole("heading", { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual(["Growth", "Enterprise"]);
    expect(mockedGetPlatformPlans).toHaveBeenCalledTimes(1);

    expect(screen.getByText("GROWTH")).toBeInTheDocument();
    expect(screen.getByText("50 employees")).toBeInTheDocument();
    expect(screen.getByText("Unlimited storage")).toBeInTheDocument();
    expect(screen.getByText("3 admin seats")).toBeInTheDocument();
    expect(screen.getByText("Unlimited employees")).toBeInTheDocument();
    expect(screen.getByText("5,000 MB storage")).toBeInTheDocument();
    expect(screen.getByText("Unlimited admin seats")).toBeInTheDocument();
    expect(screen.getAllByText(enMessages.pricingPage.features.core_hr)).toHaveLength(2);
    expect(screen.getByText(enMessages.pricingPage.features.payroll)).toBeInTheDocument();
    expect(screen.getByText(enMessages.pricingPage.features.sso)).toBeInTheDocument();

    expect(screen.getByText("price_123")).toBeInTheDocument();
    expect(screen.getByText(enMessages.platform.plans.stripePriceUnlinked)).toBeInTheDocument();
    expect(
      screen.getByText(formatCents(4900, "USD", "en")),
    ).toBeInTheDocument();
    expect(
      screen.getByText(formatCents(49000, "USD", "en")),
    ).toBeInTheDocument();
  });

  it("shows an error state with retry and an empty state", async () => {
    mockedGetPlatformPlans
      .mockRejectedValueOnce(new NetworkError())
      .mockResolvedValueOnce([makePlan()]);

    const view = renderWithClient(<PlatformPlans />);
    expect(
      await screen.findByText(enMessages.platform.plans.errorTitle),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.platform.errors.network)).toBeInTheDocument();

    await userEvent.setup().click(
      screen.getByRole("button", { name: enMessages.common.retry }),
    );
    expect(
      await screen.findByRole("heading", { level: 2, name: "Growth" }),
    ).toBeInTheDocument();
    expect(mockedGetPlatformPlans).toHaveBeenCalledTimes(2);
    view.unmount();

    mockedGetPlatformPlans.mockResolvedValue([]);
    renderWithClient(<PlatformPlans />);
    expect(
      await screen.findByText(enMessages.platform.plans.emptyTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.platform.plans.emptyDescription),
    ).toBeInTheDocument();
  });

  it("validates and creates a plan with a normalized payload", async () => {
    const user = userEvent.setup();
    const createdPlan = makePlan({
      id: "plan-growth-plus",
      code: "GROWTH_PLUS",
      name: "Growth Plus",
      description: "More capacity",
      maxEmployees: 50,
      maxStorageMb: null,
      maxAdminSeats: 3,
      features: ["core_hr", "payroll"],
      isActive: true,
      isPublic: true,
      contactSales: true,
      sortOrder: 4,
    });
    mockedGetPlatformPlans.mockResolvedValue([makePlan()]);
    mockedCreatePlatformPlan.mockResolvedValue(createdPlan);

    renderWithClient(<PlatformPlans />);
    await screen.findByRole("heading", { level: 2, name: "Growth" });

    await user.click(
      screen.getByRole("button", { name: enMessages.platform.plans.create }),
    );
    const dialog = await screen.findByRole("dialog");
    const form = enMessages.platform.plans.form;

    await user.click(
      within(dialog).getByRole("button", { name: form.submitCreate }),
    );
    expect(
      await within(dialog).findByText(
        enMessages.platform.plans.validation.codeRequired,
      ),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(enMessages.platform.plans.validation.nameRequired),
    ).toBeInTheDocument();
    expect(mockedCreatePlatformPlan).not.toHaveBeenCalled();

    await user.type(
      within(dialog).getByLabelText(fieldLabel(form.codeLabel)),
      "growth_plus",
    );
    await user.type(
      within(dialog).getByLabelText(fieldLabel(form.nameLabel)),
      "  Growth Plus  ",
    );
    await user.type(
      within(dialog).getByLabelText(fieldLabel(form.descriptionLabel)),
      " More capacity ",
    );
    await user.type(
      within(dialog).getByLabelText(fieldLabel(form.maxEmployeesLabel)),
      "50",
    );
    await user.type(
      within(dialog).getByLabelText(fieldLabel(form.maxAdminSeatsLabel)),
      "3",
    );
    await user.clear(
      within(dialog).getByLabelText(fieldLabel(form.sortOrderLabel)),
    );
    await user.type(
      within(dialog).getByLabelText(fieldLabel(form.sortOrderLabel)),
      "4",
    );
    await user.click(
      within(dialog).getByRole("checkbox", {
        name: enMessages.pricingPage.features.core_hr,
      }),
    );
    await user.click(
      within(dialog).getByRole("checkbox", {
        name: enMessages.pricingPage.features.payroll,
      }),
    );
    await user.click(
      within(dialog).getByRole("switch", { name: form.contactSalesLabel }),
    );

    await user.click(
      within(dialog).getByRole("button", { name: form.submitCreate }),
    );

    await waitFor(() => {
      expect(mockedCreatePlatformPlan).toHaveBeenCalledWith({
        code: "GROWTH_PLUS",
        name: "Growth Plus",
        description: "More capacity",
        maxEmployees: 50,
        maxStorageMb: null,
        maxAdminSeats: 3,
        features: ["core_hr", "payroll"],
        isActive: true,
        isPublic: true,
        contactSales: true,
        sortOrder: 4,
      });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.platform.plans.createdPlan);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    await waitFor(() => {
      expect(mockedGetPlatformPlans).toHaveBeenCalledTimes(2);
    });
  });

  it("edits a plan without resending its immutable code", async () => {
    const user = userEvent.setup();
    const growth = makePlan();
    mockedGetPlatformPlans.mockResolvedValue([growth]);
    mockedUpdatePlatformPlan.mockResolvedValue({
      ...growth,
      name: "Growth Updated",
      isActive: false,
      isPublic: false,
    });

    renderWithClient(<PlatformPlans />);
    await screen.findByRole("heading", { level: 2, name: "Growth" });
    await user.click(
      screen.getByRole("button", {
        name: replaceTokens(enMessages.platform.plans.rowActions.editPlan, {
          name: "Growth",
        }),
      }),
    );
    const dialog = await screen.findByRole("dialog");
    const form = enMessages.platform.plans.form;
    const codeInput = within(dialog).getByLabelText(fieldLabel(form.codeLabel));
    expect(codeInput).toHaveValue("GROWTH");
    expect(codeInput).toHaveAttribute("readonly");

    const nameInput = within(dialog).getByLabelText(fieldLabel(form.nameLabel));
    await user.clear(nameInput);
    await user.type(nameInput, "Growth Updated");
    await user.click(
      within(dialog).getByRole("switch", { name: form.activeLabel }),
    );
    await user.click(
      within(dialog).getByRole("switch", { name: form.publicLabel }),
    );
    await user.click(
      within(dialog).getByRole("button", { name: form.submitEdit }),
    );

    await waitFor(() => {
      expect(mockedUpdatePlatformPlan).toHaveBeenCalledWith("plan-growth", {
        name: "Growth Updated",
        description: "For growing teams",
        maxEmployees: 50,
        maxStorageMb: null,
        maxAdminSeats: 3,
        features: ["core_hr", "payroll"],
        isActive: false,
        isPublic: false,
        contactSales: false,
        sortOrder: 2,
      });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.platform.plans.updatedPlan);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("deletes a plan after confirmation and refreshes plans", async () => {
    const user = userEvent.setup();
    mockedGetPlatformPlans.mockResolvedValue([makePlan()]);
    mockedDeletePlatformPlan.mockResolvedValue({ deleted: true });

    renderWithClient(<PlatformPlans />);
    await screen.findByRole("heading", { level: 2, name: "Growth" });
    await user.click(
      screen.getByRole("button", {
        name: replaceTokens(enMessages.platform.plans.rowActions.deletePlan, {
          name: "Growth",
        }),
      }),
    );
    const confirm = await screen.findByRole("alertdialog");
    expect(
      within(confirm).getByText(
        replaceTokens(enMessages.platform.plans.deletePlanTitle, {
          name: "Growth",
        }),
      ),
    ).toBeInTheDocument();
    expect(
      within(confirm).getByText(enMessages.platform.plans.deletePlanDescription),
    ).toBeInTheDocument();

    await user.click(
      within(confirm).getByRole("button", {
        name: enMessages.platform.plans.deleteConfirm,
      }),
    );

    await waitFor(() => {
      expect(mockedDeletePlatformPlan).toHaveBeenCalledWith("plan-growth");
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.platform.plans.deletedPlan);
    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });
    await waitFor(() => {
      expect(mockedGetPlatformPlans).toHaveBeenCalledTimes(2);
    });
  });

  it("keeps the delete plan dialog open and surfaces PLAN_IN_USE", async () => {
    const user = userEvent.setup();
    mockedGetPlatformPlans.mockResolvedValue([makePlan()]);
    mockedDeletePlatformPlan.mockRejectedValue(
      new ApiError({
        status: 409,
        code: "PLAN_IN_USE",
        message: "Plan has subscriptions",
      }),
    );

    renderWithClient(<PlatformPlans />);
    await screen.findByRole("heading", { level: 2, name: "Growth" });
    await user.click(
      screen.getByRole("button", {
        name: replaceTokens(enMessages.platform.plans.rowActions.deletePlan, {
          name: "Growth",
        }),
      }),
    );
    const confirm = await screen.findByRole("alertdialog");
    await user.click(
      within(confirm).getByRole("button", {
        name: enMessages.platform.plans.deleteConfirm,
      }),
    );

    const message = enMessages.platform.errors.codes.PLAN_IN_USE;
    await waitFor(() => {
      expect(toastError).toHaveBeenCalledWith(message);
    });
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByText(enMessages.platform.errors.actionTitle)).toBeInTheDocument();
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("validates, selects, and creates a price for a plan", async () => {
    const user = userEvent.setup();
    mockedGetPlatformPlans.mockResolvedValue([makePlan()]);
    mockedCreatePlatformPrice.mockResolvedValue(
      makePrice({ id: "price-new", billingCycle: "YEARLY", currency: "EUR", amountCents: 1250 }),
    );

    renderWithClient(<PlatformPlans />);
    await screen.findByRole("heading", { level: 2, name: "Growth" });
    await user.click(
      screen.getByRole("button", {
        name: replaceTokens(enMessages.platform.plans.rowActions.addPrice, {
          name: "Growth",
        }),
      }),
    );
    const dialog = await screen.findByRole("dialog");
    const priceForm = enMessages.platform.plans.priceForm;

    await user.click(
      within(dialog).getByRole("combobox", { name: priceForm.cycleLabel }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.platform.plans.cycles.YEARLY,
      }),
    );

    const currencyInput = within(dialog).getByLabelText(
      fieldLabel(priceForm.currencyLabel),
    );
    await user.clear(currencyInput);
    await user.type(currencyInput, "eur");

    const amountInput = within(dialog).getByLabelText(
      fieldLabel(priceForm.amountLabel),
    );
    await user.type(amountInput, "1000000.01");
    await user.type(
      within(dialog).getByLabelText(fieldLabel(priceForm.stripePriceIdLabel)),
      "price_new",
    );
    await user.click(
      within(dialog).getByRole("button", { name: priceForm.submitCreate }),
    );
    expect(
      await within(dialog).findByText(
        enMessages.platform.plans.priceValidation.amountInvalid,
      ),
    ).toBeInTheDocument();
    expect(mockedCreatePlatformPrice).not.toHaveBeenCalled();

    await user.clear(amountInput);
    await user.type(amountInput, "12.50");
    await user.click(
      within(dialog).getByRole("button", { name: priceForm.submitCreate }),
    );

    await waitFor(() => {
      expect(mockedCreatePlatformPrice).toHaveBeenCalledWith("plan-growth", {
        billingCycle: "YEARLY",
        currency: "EUR",
        amountCents: 1250,
        stripePriceId: "price_new",
        isActive: true,
      });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.platform.plans.createdPrice);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    await waitFor(() => {
      expect(mockedGetPlatformPlans).toHaveBeenCalledTimes(2);
    });
  });

  it("edits a price and clears its Stripe price ID", async () => {
    const user = userEvent.setup();
    mockedGetPlatformPlans.mockResolvedValue([makePlan()]);
    mockedUpdatePlatformPrice.mockResolvedValue(
      makePrice({ amountCents: 5900, stripePriceId: null, isActive: false }),
    );

    renderWithClient(<PlatformPlans />);
    await screen.findByRole("heading", { level: 2, name: "Growth" });
    await user.click(
      screen.getByRole("button", {
        name: replaceTokens(enMessages.platform.plans.rowActions.editPrice, {
          cycle: enMessages.platform.plans.cycles.MONTHLY,
          currency: "USD",
          name: "Growth",
        }),
      }),
    );
    const dialog = await screen.findByRole("dialog");
    const priceForm = enMessages.platform.plans.priceForm;
    const currencyInput = within(dialog).getByLabelText(
      fieldLabel(priceForm.currencyLabel),
    );
    expect(currencyInput).toHaveValue("USD");
    expect(currencyInput).toHaveAttribute("readonly");

    const amountInput = within(dialog).getByLabelText(
      fieldLabel(priceForm.amountLabel),
    );
    expect(amountInput).toHaveValue("49.00");
    await user.clear(amountInput);
    await user.type(amountInput, "59.00");

    const stripeInput = within(dialog).getByLabelText(
      fieldLabel(priceForm.stripePriceIdLabel),
    );
    expect(stripeInput).toHaveValue("price_123");
    await user.clear(stripeInput);
    await user.click(
      within(dialog).getByRole("switch", { name: priceForm.activeLabel }),
    );
    await user.click(
      within(dialog).getByRole("button", { name: priceForm.submitEdit }),
    );

    await waitFor(() => {
      expect(mockedUpdatePlatformPrice).toHaveBeenCalledWith(
        "price-growth-monthly",
        {
          amountCents: 5900,
          stripePriceId: null,
          isActive: false,
        },
      );
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.platform.plans.updatedPrice);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("deletes a price after confirmation", async () => {
    const user = userEvent.setup();
    mockedGetPlatformPlans.mockResolvedValue([makePlan()]);
    mockedDeletePlatformPrice.mockResolvedValue({ deleted: true });

    renderWithClient(<PlatformPlans />);
    await screen.findByRole("heading", { level: 2, name: "Growth" });
    await user.click(
      screen.getByRole("button", {
        name: replaceTokens(enMessages.platform.plans.rowActions.deletePrice, {
          cycle: enMessages.platform.plans.cycles.MONTHLY,
          currency: "USD",
          name: "Growth",
        }),
      }),
    );
    const confirm = await screen.findByRole("alertdialog");
    expect(
      within(confirm).getByText(
        replaceTokens(enMessages.platform.plans.deletePriceTitle, {
          cycle: enMessages.platform.plans.cycles.MONTHLY,
          currency: "USD",
        }),
      ),
    ).toBeInTheDocument();
    await user.click(
      within(confirm).getByRole("button", {
        name: enMessages.platform.plans.deleteConfirm,
      }),
    );

    await waitFor(() => {
      expect(mockedDeletePlatformPrice).toHaveBeenCalledWith(
        "price-growth-monthly",
      );
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.platform.plans.deletedPrice);
    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });
    await waitFor(() => {
      expect(mockedGetPlatformPlans).toHaveBeenCalledTimes(2);
    });
  });
});

describe("PlatformSubscriptions", () => {
  it("lists subscriptions with localized details and prefill links", async () => {
    const subscription = makeSubscription();
    mockedGetPlatformSubscriptions.mockResolvedValue({
      data: [subscription],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });

    renderWithClient(<PlatformSubscriptions />);

    expect(await screen.findByText("Alpha Labs")).toBeInTheDocument();
    expect(screen.getByText("alpha-labs")).toBeInTheDocument();
    expect(screen.getByText("org-alpha")).toBeInTheDocument();
    expect(screen.getByText("Growth")).toBeInTheDocument();
    expect(screen.getByText("GROWTH")).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.platform.subscriptions.statuses.ACTIVE),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.platform.subscriptions.cycles.MONTHLY),
    ).toBeInTheDocument();

    const start = formatDateOnly(subscription.currentPeriodStart, "en");
    const end = formatDateOnly(subscription.currentPeriodEnd, "en");
    expect(
      screen.getByText(
        replaceTokens(enMessages.platform.subscriptions.periodRange, {
          start: start ?? "",
          end: end ?? "",
        }),
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.platform.subscriptions.cancelsAtPeriodEnd),
    ).toBeInTheDocument();

    const manageLink = screen.getByRole("link", {
      name: replaceTokens(enMessages.platform.subscriptions.manageAria, {
        organization: "Alpha Labs",
      }),
    });
    expect(manageLink).toHaveAttribute(
      "href",
      buildAssignSubscriptionHref("org-alpha", subscription),
    );
    expect(mockedGetPlatformSubscriptions).toHaveBeenCalledWith({
      page: 1,
      limit: 20,
    });
  });

  it("filters by status and debounced plan code, paginates, and clears filters", async () => {
    const user = userEvent.setup();
    mockedGetPlatformSubscriptions.mockImplementation(async (query) => ({
      data: [makeSubscription()],
      meta: {
        page: query?.page ?? 1,
        limit: 20,
        total: 45,
        totalPages: 3,
      },
    }));

    renderWithClient(<PlatformSubscriptions />);
    await screen.findByText("Alpha Labs");
    expect(mockedGetPlatformSubscriptions).toHaveBeenLastCalledWith({
      page: 1,
      limit: 20,
    });

    await user.click(
      screen.getByRole("combobox", {
        name: enMessages.platform.subscriptions.statusLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.platform.subscriptions.statuses.ACTIVE,
      }),
    );
    await waitFor(() => {
      expect(mockedGetPlatformSubscriptions).toHaveBeenLastCalledWith({
        page: 1,
        limit: 20,
        status: "ACTIVE",
      });
    });

    await user.type(
      screen.getByLabelText(
        fieldLabel(enMessages.platform.subscriptions.planCodeLabel),
      ),
      "growth",
    );
    await waitFor(
      () => {
        expect(mockedGetPlatformSubscriptions).toHaveBeenLastCalledWith({
          page: 1,
          limit: 20,
          status: "ACTIVE",
          planCode: "GROWTH",
        });
      },
      { timeout: 4000 },
    );

    const nextButton = screen.getByRole("button", {
      name: enMessages.common.pagination.nextPage,
    });
    await waitFor(() => {
      expect(nextButton).toBeEnabled();
    });
    await user.click(nextButton);
    await waitFor(() => {
      expect(mockedGetPlatformSubscriptions).toHaveBeenLastCalledWith({
        page: 2,
        limit: 20,
        status: "ACTIVE",
        planCode: "GROWTH",
      });
    });

    await user.click(
      screen.getByRole("button", {
        name: enMessages.platform.subscriptions.clearFilters,
      }),
    );
    expect(
      screen.getByLabelText(
        fieldLabel(enMessages.platform.subscriptions.planCodeLabel),
      ),
    ).toHaveValue("");
    expect(
      screen.getByRole("combobox", {
        name: enMessages.platform.subscriptions.statusLabel,
      }),
    ).toHaveTextContent(enMessages.platform.subscriptions.statusAll);
    await waitFor(() => {
      expect(
        screen.getByRole("button", {
          name: replaceTokens(enMessages.common.pagination.goToPage, {
            page: "1",
          }),
        }),
      ).toHaveAttribute("aria-current", "page");
    });
  });

  it("validates manual organization IDs and routes to assignment", async () => {
    const user = userEvent.setup();
    mockedGetPlatformSubscriptions.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
    });

    renderWithClient(<PlatformSubscriptions />);
    expect(
      await screen.findByText(enMessages.platform.subscriptions.emptyTitle),
    ).toBeInTheDocument();

    const input = screen.getByLabelText(
      fieldLabel(enMessages.platform.subscriptions.manualLabel),
    );
    await user.type(input, "bad id!");
    await user.click(
      screen.getByRole("button", {
        name: enMessages.platform.subscriptions.manualSubmit,
      }),
    );
    expect(
      await screen.findByText(
        enMessages.platform.subscriptions.manualValidation,
      ),
    ).toBeInTheDocument();
    expect(routerMock.push).not.toHaveBeenCalled();

    await user.clear(input);
    await user.type(input, " org-123 ");
    await user.click(
      screen.getByRole("button", {
        name: enMessages.platform.subscriptions.manualSubmit,
      }),
    );
    expect(routerMock.push).toHaveBeenCalledWith(
      "/platform/organizations/org-123/subscription",
    );
  });

  it("surfaces load errors and retries", async () => {
    const user = userEvent.setup();
    mockedGetPlatformSubscriptions
      .mockRejectedValueOnce(new NetworkError())
      .mockResolvedValueOnce({
        data: [makeSubscription()],
        meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
      });

    renderWithClient(<PlatformSubscriptions />);
    expect(
      await screen.findByText(enMessages.platform.subscriptions.errorTitle),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.platform.errors.network)).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: enMessages.common.retry }),
    );
    expect(await screen.findByText("Alpha Labs")).toBeInTheDocument();
    expect(mockedGetPlatformSubscriptions).toHaveBeenCalledTimes(2);
  });
});

describe("PlatformAssignSubscription", () => {
  it("shows an empty state when no plans exist", async () => {
    mockedGetPlatformPlans.mockResolvedValue([]);
    renderWithClient(<PlatformAssignSubscription organizationId="org-alpha" />);

    expect(
      await screen.findByText(enMessages.platform.assign.noPlansTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.platform.assign.noPlansDescription),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: enMessages.platform.assign.createPlan }),
    ).toHaveAttribute("href", "/platform/plans");
    expect(
      screen.getByText(
        replaceTokens(enMessages.platform.assign.description, {
          organizationId: "org-alpha",
        }),
      ),
    ).toBeInTheDocument();
  });

  it("loads plans with retry support", async () => {
    const user = userEvent.setup();
    mockedGetPlatformPlans
      .mockRejectedValueOnce(new NetworkError())
      .mockResolvedValueOnce([makePlan()]);

    renderWithClient(<PlatformAssignSubscription organizationId="org-alpha" />);
    expect(
      await screen.findByText(enMessages.platform.plans.errorTitle),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.platform.errors.network)).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: enMessages.common.retry }),
    );
    expect(
      await screen.findByRole("combobox", {
        name: enMessages.platform.assign.planLabel,
      }),
    ).toBeInTheDocument();
    expect(mockedGetPlatformPlans).toHaveBeenCalledTimes(2);
  });

  it("prefills assignment values, sends explicit nulls, and renders the result", async () => {
    const user = userEvent.setup();
    mockedGetPlatformPlans.mockResolvedValue([makePlan()]);
    mockedAssignOrganizationSubscription.mockResolvedValue(subscriptionOverview);

    renderWithClient(
      <PlatformAssignSubscription
        organizationId="org-alpha"
        prefill={{
          planCode: "GROWTH",
          status: "PAST_DUE",
          billingCycle: "NONE",
          currentPeriodStart: "2026-01-01",
          currentPeriodEnd: "",
          trialEndsAt: "",
          gracePeriodEndsAt: "",
          cancelAtPeriodEnd: true,
        }}
      />,
    );

    const planCombo = await screen.findByRole("combobox", {
      name: enMessages.platform.assign.planLabel,
    });
    expect(planCombo).toHaveTextContent("Growth (GROWTH)");
    expect(
      screen.getByRole("combobox", {
        name: enMessages.platform.assign.statusLabel,
      }),
    ).toHaveTextContent(
      enMessages.platform.subscriptions.statuses.PAST_DUE,
    );
    expect(
      screen.getByRole("combobox", {
        name: enMessages.platform.assign.cycleLabel,
      }),
    ).toHaveTextContent(enMessages.platform.assign.cycleNone);
    expect(
      screen.getByLabelText(
        fieldLabel(enMessages.platform.assign.currentPeriodStartLabel),
      ),
    ).toHaveValue("2026-01-01");
    expect(
      screen.getByLabelText(
        fieldLabel(enMessages.platform.assign.currentPeriodEndLabel),
      ),
    ).toHaveValue("");
    expect(
      screen.getByRole("switch", {
        name: enMessages.platform.assign.cancelAtPeriodEndLabel,
      }),
    ).toHaveAttribute("aria-checked", "true");

    await user.click(
      screen.getByRole("button", { name: enMessages.platform.assign.submit }),
    );

    await waitFor(() => {
      expect(mockedAssignOrganizationSubscription).toHaveBeenCalledWith(
        "org-alpha",
        {
          planCode: "GROWTH",
          status: "PAST_DUE",
          billingCycle: null,
          currentPeriodStart: "2026-01-01T00:00:00.000Z",
          currentPeriodEnd: null,
          trialEndsAt: null,
          gracePeriodEndsAt: null,
          cancelAtPeriodEnd: true,
        },
      );
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.platform.assign.assigned);
    expect(
      await screen.findByRole("heading", {
        name: enMessages.platform.assign.resultTitle,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.platform.assign.resultDescription),
    ).toBeInTheDocument();
    expect(screen.getByText("org-alpha")).toBeInTheDocument();
    expect(screen.getByText("Growth (GROWTH)")).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.platform.subscriptions.statuses.PAST_DUE),
    ).toBeInTheDocument();
    expect(screen.getByText("USD")).toBeInTheDocument();
    expect(
      screen.getByText(
        replaceTokens(enMessages.platform.subscriptions.periodRange, {
          start: formatDateOnly("2026-01-01T00:00:00.000Z", "en") ?? "",
          end: formatDateOnly("2027-01-01T00:00:00.000Z", "en") ?? "",
        }),
      ),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(mockedGetPlatformPlans).toHaveBeenCalledTimes(2);
    });

    await user.click(
      screen.getByRole("button", { name: enMessages.platform.assign.assignAnother }),
    );
    expect(
      await screen.findByRole("combobox", {
        name: enMessages.platform.assign.planLabel,
      }),
    ).toHaveTextContent("Growth (GROWTH)");
  });

  it("validates plan and date order before assigning, clearing blank dates", async () => {
    const user = userEvent.setup();
    mockedGetPlatformPlans.mockResolvedValue([makePlan()]);
    mockedAssignOrganizationSubscription.mockResolvedValue({
      ...subscriptionOverview,
      organizationId: "org-beta",
      subscription: {
        ...subscriptionOverview.subscription!,
        status: "ACTIVE",
        billingCycle: "YEARLY",
        currentPeriodStart: null,
        currentPeriodEnd: "2026-03-10T00:00:00.000Z",
        cancelAtPeriodEnd: false,
      },
    });

    renderWithClient(<PlatformAssignSubscription organizationId="org-beta" />);
    const planCombo = await screen.findByRole("combobox", {
      name: enMessages.platform.assign.planLabel,
    });

    await user.click(
      screen.getByRole("button", { name: enMessages.platform.assign.submit }),
    );
    expect(
      await screen.findByText(enMessages.platform.assign.validation.planRequired),
    ).toBeInTheDocument();
    expect(mockedAssignOrganizationSubscription).not.toHaveBeenCalled();

    await user.click(planCombo);
    await user.click(
      await screen.findByRole("option", { name: "Growth (GROWTH)" }),
    );

    const startInput = screen.getByLabelText(
      fieldLabel(enMessages.platform.assign.currentPeriodStartLabel),
    );
    const endInput = screen.getByLabelText(
      fieldLabel(enMessages.platform.assign.currentPeriodEndLabel),
    );
    fireEvent.change(startInput, { target: { value: "2026-02-10" } });
    fireEvent.change(endInput, { target: { value: "2026-02-09" } });
    await user.click(
      screen.getByRole("button", { name: enMessages.platform.assign.submit }),
    );
    expect(
      await screen.findByText(enMessages.platform.assign.validation.periodOrder),
    ).toBeInTheDocument();
    expect(mockedAssignOrganizationSubscription).not.toHaveBeenCalled();

    fireEvent.change(startInput, { target: { value: "" } });
    fireEvent.change(endInput, { target: { value: "2026-03-10" } });
    await user.click(
      screen.getByRole("combobox", {
        name: enMessages.platform.assign.cycleLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.platform.subscriptions.cycles.YEARLY,
      }),
    );
    await user.click(
      screen.getByRole("button", { name: enMessages.platform.assign.submit }),
    );

    await waitFor(() => {
      expect(mockedAssignOrganizationSubscription).toHaveBeenCalledWith(
        "org-beta",
        {
          planCode: "GROWTH",
          status: "ACTIVE",
          billingCycle: "YEARLY",
          currentPeriodStart: null,
          currentPeriodEnd: "2026-03-10T00:00:00.000Z",
          trialEndsAt: null,
          gracePeriodEndsAt: null,
          cancelAtPeriodEnd: false,
        },
      );
    });
  });

  it("surfaces API errors inline without losing the form", async () => {
    const user = userEvent.setup();
    mockedGetPlatformPlans.mockResolvedValue([makePlan()]);
    mockedAssignOrganizationSubscription.mockRejectedValue(
      new ApiError({
        status: 404,
        code: "ORGANIZATION_NOT_FOUND",
        message: "Organization not found",
      }),
    );

    renderWithClient(
      <PlatformAssignSubscription
        organizationId="org-missing"
        prefill={{ planCode: "GROWTH" }}
      />,
    );
    await screen.findByRole("combobox", {
      name: enMessages.platform.assign.planLabel,
    });
    await user.click(
      screen.getByRole("button", { name: enMessages.platform.assign.submit }),
    );

    expect(
      await screen.findByText(enMessages.platform.assign.saveErrorTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.platform.errors.codes.ORGANIZATION_NOT_FOUND),
    ).toBeInTheDocument();
    expect(toastError).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: enMessages.platform.assign.submit }),
    ).toBeInTheDocument();
  });
});

describe("platform localization", () => {
  it("renders plans in Bengali", async () => {
    mockedGetPlatformPlans.mockResolvedValue([makePlan()]);
    renderWithClient(<PlatformPlans />, "bn");

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: bnMessages.platform.plans.title,
      }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { level: 2, name: "Growth" }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(bnMessages.platform.plans.cycles.MONTHLY).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(bnMessages.pricingPage.features.payroll).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(bnMessages.platform.plans.active).length,
    ).toBeGreaterThan(0);
  });

  it("renders subscriptions in Hindi", async () => {
    mockedGetPlatformSubscriptions.mockResolvedValue({
      data: [makeSubscription()],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
    renderWithClient(<PlatformSubscriptions />, "hi");

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: hiMessages.platform.subscriptions.title,
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Alpha Labs")).toBeInTheDocument();
    expect(
      screen.getAllByText(hiMessages.platform.subscriptions.statuses.ACTIVE)
        .length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(hiMessages.platform.subscriptions.cycles.MONTHLY)
        .length,
    ).toBeGreaterThan(0);
    expect(
      screen.getByText(hiMessages.platform.subscriptions.cancelsAtPeriodEnd),
    ).toBeInTheDocument();
  });
});
