import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { configure, fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render";
import { OrganizationOverview } from "@/features/organization/organization-overview";
import type { Locale } from "@/i18n/routing";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import {
  getOrganization,
  getOrganizationSettings,
  updateOrganization,
  updateOrganizationSettings,
} from "@/lib/api/organization";
import { getDepartments } from "@/lib/api/departments";
import { ApiError, NetworkError } from "@/lib/api/errors";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import type {
  Department,
  Organization,
  OrganizationSettings,
  SubscriptionOverview,
} from "@/types/api";

configure({ asyncUtilTimeout: 5000 });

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
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), back: vi.fn() }),
}));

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

vi.mock("@/lib/api/organization", () => ({
  getOrganization: vi.fn(),
  updateOrganization: vi.fn(),
  getOrganizationSettings: vi.fn(),
  updateOrganizationSettings: vi.fn(),
}));

vi.mock("@/lib/api/departments", () => ({
  getDepartments: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: vi.fn() },
}));

const mockedGetOrganization = vi.mocked(getOrganization);
const mockedUpdateOrganization = vi.mocked(updateOrganization);
const mockedGetOrganizationSettings = vi.mocked(getOrganizationSettings);
const mockedUpdateOrganizationSettings = vi.mocked(updateOrganizationSettings);
const mockedGetDepartments = vi.mocked(getDepartments);

const ALL_PERMISSIONS = [
  PERMISSIONS.ORG_READ,
  PERMISSIONS.ORG_UPDATE,
  PERMISSIONS.SETTINGS_READ,
  PERMISSIONS.SETTINGS_UPDATE,
  PERMISSIONS.DEPARTMENT_READ,
];

const settingsFixture: OrganizationSettings = {
  currency: "USD",
  timezone: "UTC",
  locale: "en",
  dateFormat: "YYYY-MM-DD",
  weekStartDay: 1,
  fiscalYearStartMonth: 1,
  workingDays: [1, 2, 3, 4, 5],
};

const organizationFixture: Organization = {
  id: "org-1",
  name: "Acme Corp",
  slug: "acme-corp",
  email: "people@acme.com",
  phone: "+1 555 0100",
  website: "https://acme.com",
  address: "123 Main Street",
  createdAt: "2024-01-10T10:00:00.000Z",
  updatedAt: "2026-01-10T10:00:00.000Z",
  settings: settingsFixture,
  subscription: {
    id: "sub-1",
    status: "ACTIVE",
    billingCycle: "MONTHLY",
    currentPeriodEnd: "2026-12-31T00:00:00.000Z",
    cancelAtPeriodEnd: false,
    plan: { id: "plan-growth", code: "GROWTH", name: "Growth" },
  },
};

const departmentsFixture: Department[] = [
  {
    id: "dep-1",
    name: "Engineering",
    description: null,
    managerId: "emp-1",
    manager: {
      id: "emp-1",
      firstName: "Ayesha",
      lastName: "Rahman",
      employeeCode: "EMP-001",
    },
    employeeCount: 12,
    createdAt: "2024-01-01T00:00:00.000Z",
    updatedAt: "2024-01-01T00:00:00.000Z",
  },
  {
    id: "dep-2",
    name: "People Operations",
    description: null,
    managerId: null,
    manager: null,
    employeeCount: 4,
    createdAt: "2024-01-01T00:00:00.000Z",
    updatedAt: "2024-01-01T00:00:00.000Z",
  },
  {
    id: "dep-3",
    name: "Finance",
    description: null,
    managerId: null,
    manager: null,
    employeeCount: 0,
    createdAt: "2024-01-01T00:00:00.000Z",
    updatedAt: "2024-01-01T00:00:00.000Z",
  },
];

function makeOverview(features: SubscriptionOverview["features"]): SubscriptionOverview {
  return {
    organizationId: "org-1",
    plan: {
      id: "plan-free",
      code: "FREE",
      name: "Free",
      description: "Free plan",
      contactSales: false,
      features,
    },
    subscription: null,
    fallbackToFree: false,
    reason: "DEFAULT_FREE",
    features,
    limits: { maxEmployees: 10, maxStorageMb: 1024, maxAdminSeats: 2 },
    usage: {
      employees: { current: 2, limit: 10, remaining: 8 },
      adminSeats: { current: 1, limit: 2, remaining: 1 },
      storage: {
        usedBytes: 0,
        limitMb: 1024,
        limitBytes: 1_073_741_824,
        remainingBytes: 1_073_741_824,
      },
    },
  };
}

function renderWithClient(ui: ReactNode, locale: Locale = "en") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const invalidateSpy = vi.spyOn(client, "invalidateQueries");
  const view = renderWithIntl(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
    undefined,
    locale,
  );
  return { ...view, client, invalidateSpy };
}

beforeEach(() => {
  vi.clearAllMocks();
  mockedGetOrganization.mockReset();
  mockedGetOrganizationSettings.mockReset();
  mockedUpdateOrganization.mockReset();
  mockedUpdateOrganizationSettings.mockReset();
  mockedGetDepartments.mockReset();
  authState.permissions = [...ALL_PERMISSIONS];
  subscriptionState.overview = makeOverview(["core_hr"]);
  subscriptionState.isLoading = false;
  mockedGetOrganization.mockResolvedValue(organizationFixture);
  mockedGetOrganizationSettings.mockResolvedValue(settingsFixture);
  mockedUpdateOrganization.mockResolvedValue(organizationFixture);
  mockedUpdateOrganizationSettings.mockResolvedValue(settingsFixture);
  mockedGetDepartments.mockResolvedValue({
    data: departmentsFixture,
    meta: { page: 1, limit: 100, total: 3, totalPages: 1 },
  });
});

describe("OrganizationOverview", () => {
  it("renders live organization profile, settings and department headcount", async () => {
    renderWithClient(<OrganizationOverview />);

    expect(
      screen.getByRole("heading", { level: 1, name: enMessages.organization.header.title }),
    ).toBeInTheDocument();
    expect(await screen.findByDisplayValue("Acme Corp")).toBeInTheDocument();
    expect(screen.getByDisplayValue("people@acme.com")).toBeInTheDocument();
    expect(screen.getByDisplayValue("https://acme.com")).toBeInTheDocument();
    expect(screen.getByText("acme-corp")).toBeInTheDocument();
    expect(screen.getByText("Growth")).toBeInTheDocument();

    expect(
      await screen.findByLabelText(enMessages.organization.settings.timezoneLabel),
    ).toHaveValue("UTC");
    expect(screen.getByText(enMessages.organization.settings.title)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Monday" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Sunday" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(screen.getByText("Preview: 2026-12-31")).toBeInTheDocument();

    expect(
      await screen.findByRole("heading", {
        name: enMessages.organization.headcount.title,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", {
        name: enMessages.organization.headcount.chart.summary
          .replace("{departments}", "3")
          .replace("{employees}", "16"),
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.organization.headcount.list.title)).toBeInTheDocument();
    expect(screen.getByText(/Ayesha Rahman/)).toBeInTheDocument();
    expect(
      screen.getAllByText(new RegExp(enMessages.organization.headcount.list.noManager)).length,
    ).toBeGreaterThan(0);
    const engineeringProgress = screen.getByRole("progressbar", { name: /Engineering/ });
    expect(engineeringProgress).toHaveAttribute("aria-valuenow", "75");
    const peopleProgress = screen.getByRole("progressbar", { name: /People Operations/ });
    expect(peopleProgress).toHaveAttribute("aria-valuenow", "25");
    expect(screen.getByRole("progressbar", { name: /Finance/ })).toHaveAttribute(
      "aria-valuenow",
      "0",
    );

    expect(mockedGetOrganization).toHaveBeenCalledTimes(1);
    expect(mockedGetOrganizationSettings).toHaveBeenCalledTimes(1);
    expect(mockedGetDepartments).toHaveBeenCalledWith({
      page: 1,
      limit: 100,
      sortBy: "name",
      sortOrder: "asc",
    });
  });

  it("shows a loading status while organization details load", () => {
    mockedGetOrganization.mockReturnValueOnce(new Promise(() => undefined));
    renderWithClient(<OrganizationOverview />);
    expect(screen.getByText(enMessages.organization.loading)).toBeInTheDocument();
  });

  it("loads and paginates departments for headcount totals", async () => {
    mockedGetDepartments
      .mockResolvedValueOnce({
        data: departmentsFixture.slice(0, 2),
        meta: { page: 1, limit: 100, total: 3, totalPages: 2 },
      })
      .mockResolvedValueOnce({
        data: departmentsFixture.slice(2),
        meta: { page: 2, limit: 100, total: 3, totalPages: 2 },
      });
    renderWithClient(<OrganizationOverview />);
    expect(await screen.findByRole("progressbar", { name: /Finance/ })).toBeInTheDocument();
    expect(mockedGetDepartments).toHaveBeenCalledTimes(2);
    expect(mockedGetDepartments).toHaveBeenLastCalledWith({
      page: 2,
      limit: 100,
      sortBy: "name",
      sortOrder: "asc",
    });
  });

  it("blocks the page without org:read permission", () => {
    authState.permissions = [];
    renderWithClient(<OrganizationOverview />);
    expect(
      screen.getByRole("heading", { level: 1, name: enMessages.organization.access.title }),
    ).toBeInTheDocument();
    expect(mockedGetOrganization).not.toHaveBeenCalled();
    expect(mockedGetOrganizationSettings).not.toHaveBeenCalled();
    expect(mockedGetDepartments).not.toHaveBeenCalled();
  });

  it("renders read-only profile and settings without update permissions", async () => {
    authState.permissions = [
      PERMISSIONS.ORG_READ,
      PERMISSIONS.SETTINGS_READ,
      PERMISSIONS.DEPARTMENT_READ,
    ];
    renderWithClient(<OrganizationOverview />);

    const nameInput = await screen.findByLabelText(
      new RegExp(enMessages.organization.profile.nameLabel),
    );
    expect(nameInput).toBeDisabled();
    expect(screen.getByLabelText(enMessages.organization.profile.emailLabel)).toBeDisabled();
    expect(screen.getByText(enMessages.organization.profile.readOnly)).toBeInTheDocument();
    expect(screen.getByText(enMessages.organization.settings.readOnly)).toBeInTheDocument();
    expect(
      screen.getByRole("combobox", { name: enMessages.organization.settings.currencyLabel }),
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: "Monday" })).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: enMessages.organization.profile.submit }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: enMessages.organization.settings.submit }),
    ).not.toBeInTheDocument();
    expect(await screen.findByRole("progressbar", { name: /Engineering/ })).toBeInTheDocument();
  });

  it("gates settings and department headcount by permission", async () => {
    authState.permissions = [PERMISSIONS.ORG_READ];
    renderWithClient(<OrganizationOverview />);
    expect(await screen.findByDisplayValue("Acme Corp")).toBeInTheDocument();
    expect(screen.getByText(enMessages.organization.settings.noAccessTitle)).toBeInTheDocument();
    expect(screen.getByText(enMessages.organization.headcount.noAccessTitle)).toBeInTheDocument();
    expect(mockedGetOrganizationSettings).not.toHaveBeenCalled();
    expect(mockedGetDepartments).not.toHaveBeenCalled();
  });

  it("locks department headcount when the plan lacks core_hr", async () => {
    subscriptionState.overview = makeOverview([]);
    renderWithClient(<OrganizationOverview />);
    expect(
      await screen.findByRole("heading", { name: enMessages.organization.headcount.lockedTitle }),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.organization.headcount.lockedDescription)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: enMessages.organization.headcount.lockedAction }),
    ).toHaveAttribute("href", "/settings/subscription");
    expect(mockedGetDepartments).not.toHaveBeenCalled();
  });

  it("treats unknown plan features as backend-authorized and maps FEATURE_NOT_AVAILABLE to the locked state", async () => {
    subscriptionState.overview = null;
    mockedGetDepartments.mockRejectedValueOnce(
      new ApiError({
        status: 403,
        code: "FEATURE_NOT_AVAILABLE",
        message: "Feature not available",
      }),
    );
    renderWithClient(<OrganizationOverview />);
    expect(
      await screen.findByRole("heading", { name: enMessages.organization.headcount.lockedTitle }),
    ).toBeInTheDocument();
  });

  it("shows organization load errors with localized messages and retries", async () => {
    mockedGetOrganization.mockRejectedValueOnce(new NetworkError());
    renderWithClient(<OrganizationOverview />);
    expect(
      await screen.findByText(enMessages.organization.loadErrorTitle),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.organization.errors.network)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: enMessages.common.retry }));
    expect(await screen.findByDisplayValue("Acme Corp")).toBeInTheDocument();
  });

  it("shows settings load errors and retries", async () => {
    mockedGetOrganizationSettings.mockRejectedValueOnce(
      new ApiError({
        status: 404,
        code: "ORGANIZATION_NOT_FOUND",
        message: "Organization not found",
      }),
    );
    renderWithClient(<OrganizationOverview />);
    expect(await screen.findByDisplayValue("Acme Corp")).toBeInTheDocument();
    expect(
      await screen.findByText(enMessages.organization.settings.errorLoadTitle),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(enMessages.organization.errors.codes.ORGANIZATION_NOT_FOUND).length,
    ).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: enMessages.common.retry }));
    expect(
      await screen.findByLabelText(enMessages.organization.settings.timezoneLabel),
    ).toBeInTheDocument();
  });

  it("shows department headcount errors and retries", async () => {
    mockedGetDepartments.mockRejectedValueOnce(new NetworkError());
    renderWithClient(<OrganizationOverview />);
    expect(await screen.findByText(enMessages.organization.headcount.errorTitle)).toBeInTheDocument();
    expect(screen.getByText(enMessages.organization.errors.network)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: enMessages.common.retry }));
    expect(await screen.findByRole("progressbar", { name: /Engineering/ })).toBeInTheDocument();
  });

  it("renders the empty department state when no departments exist", async () => {
    mockedGetDepartments.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 100, total: 0, totalPages: 0 },
    });
    renderWithClient(<OrganizationOverview />);
    expect(await screen.findByText(enMessages.organization.headcount.chart.emptyTitle)).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.organization.headcount.chart.emptyDescription),
    ).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });

  it("validates and saves the organization profile", async () => {
    const user = userEvent.setup();
    const updated = { ...organizationFixture, name: "Acme Labs", updatedAt: "2026-02-01T00:00:00.000Z" };
    mockedUpdateOrganization.mockResolvedValue(updated);
    const { invalidateSpy } = renderWithClient(<OrganizationOverview />);

    const name = await screen.findByLabelText(
      new RegExp(enMessages.organization.profile.nameLabel),
    );
    await user.clear(name);
    await user.click(
      screen.getByRole("button", { name: enMessages.organization.profile.submit }),
    );
    expect(await screen.findByText(enMessages.organization.validation.nameRequired)).toBeInTheDocument();
    expect(mockedUpdateOrganization).not.toHaveBeenCalled();

    await user.type(name, "  Acme Labs  ");
    const website = screen.getByLabelText(enMessages.organization.profile.websiteLabel);
    await user.clear(website);
    await user.type(website, "not-a-url");
    await user.click(
      screen.getByRole("button", { name: enMessages.organization.profile.submit }),
    );
    expect(
      await screen.findByText(enMessages.organization.validation.websiteInvalid),
    ).toBeInTheDocument();
    expect(mockedUpdateOrganization).not.toHaveBeenCalled();

    await user.clear(website);
    await user.type(website, " https://acme.test ");
    const email = screen.getByLabelText(enMessages.organization.profile.emailLabel);
    await user.clear(email);
    await user.type(email, " team@acme.test ");
    await user.click(
      screen.getByRole("button", { name: enMessages.organization.profile.submit }),
    );

    await waitFor(() => {
      expect(mockedUpdateOrganization).toHaveBeenCalledWith({
        name: "Acme Labs",
        email: "team@acme.test",
        phone: "+1 555 0100",
        website: "https://acme.test",
        address: "123 Main Street",
      });
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.organization.detail });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.auth.me });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.organization.profile.saved);
  }, 20_000);

  it("surfaces profile save errors inside the card", async () => {
    const user = userEvent.setup();
    mockedUpdateOrganization.mockRejectedValueOnce(
      new ApiError({
        status: 400,
        code: "VALIDATION_ERROR",
        message: "Invalid organization payload",
      }),
    );
    renderWithClient(<OrganizationOverview />);
    await screen.findByDisplayValue("Acme Corp");
    await user.click(
      screen.getByRole("button", { name: enMessages.organization.profile.submit }),
    );

    expect(await screen.findByText(enMessages.organization.profile.errorTitle)).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.organization.errors.codes.VALIDATION_ERROR),
    ).toBeInTheDocument();
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("validates and saves organization work settings", async () => {
    const user = userEvent.setup();
    const updatedSettings = { ...settingsFixture, timezone: "Asia/Dhaka", workingDays: [1, 4] };
    mockedUpdateOrganizationSettings.mockResolvedValue(updatedSettings);
    const { invalidateSpy } = renderWithClient(<OrganizationOverview />);

    const timezone = await screen.findByLabelText(enMessages.organization.settings.timezoneLabel);
    await user.clear(timezone);
    await user.type(timezone, "Mars/Olympus");
    for (const day of ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]) {
      await user.click(screen.getByRole("button", { name: day }));
    }
    await user.click(
      screen.getByRole("button", { name: enMessages.organization.settings.submit }),
    );
    expect(
      await screen.findByText(enMessages.organization.validation.timezoneInvalid),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.organization.validation.workingDaysRequired),
    ).toBeInTheDocument();
    expect(mockedUpdateOrganizationSettings).not.toHaveBeenCalled();

    await user.clear(timezone);
    await user.type(timezone, "Asia/Dhaka");
    await user.click(screen.getByRole("button", { name: "Monday" }));
    await user.click(screen.getByRole("button", { name: "Thursday" }));
    await user.click(
      screen.getByRole("button", { name: enMessages.organization.settings.submit }),
    );

    await waitFor(() => {
      expect(mockedUpdateOrganizationSettings).toHaveBeenCalledWith({
        currency: "USD",
        timezone: "Asia/Dhaka",
        locale: "en",
        dateFormat: "YYYY-MM-DD",
        weekStartDay: 1,
        fiscalYearStartMonth: 1,
        workingDays: [1, 4],
      });
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.organization.settings });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.organization.detail });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.organization.settings.saved);
  }, 20_000);

  it("surfaces settings save errors inside the card", async () => {
    const user = userEvent.setup();
    mockedUpdateOrganizationSettings.mockRejectedValueOnce(
      new ApiError({
        status: 403,
        code: "FORBIDDEN",
        message: "Forbidden",
      }),
    );
    renderWithClient(<OrganizationOverview />);
    await screen.findByLabelText(enMessages.organization.settings.timezoneLabel);
    await user.click(
      screen.getByRole("button", { name: enMessages.organization.settings.submit }),
    );

    expect(await screen.findByText(enMessages.organization.settings.errorTitle)).toBeInTheDocument();
    expect(screen.getByText(enMessages.organization.errors.codes.FORBIDDEN)).toBeInTheDocument();
  }, 20_000);

  it("renders localized overview in Bengali and Hindi", async () => {
    const bnView = renderWithClient(<OrganizationOverview />, "bn");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: bnMessages.organization.header.title,
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText(bnMessages.organization.settings.title)).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: bnMessages.organization.headcount.title }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(bnMessages.organization.headcount.stats.departments).length).toBeGreaterThan(0);
    expect(await screen.findByRole("progressbar", { name: /Engineering/ })).toHaveAttribute(
      "aria-valuenow",
      "75",
    );
    bnView.unmount();

    renderWithClient(<OrganizationOverview />, "hi");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: hiMessages.organization.header.title,
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText(hiMessages.organization.settings.title)).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: hiMessages.organization.headcount.title }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(hiMessages.organization.headcount.stats.departments).length).toBeGreaterThan(0);
    expect(await screen.findByRole("progressbar", { name: /Engineering/ })).toHaveAttribute(
      "aria-valuenow",
      "75",
    );
  });
});
