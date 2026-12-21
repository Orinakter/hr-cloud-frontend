import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { configure, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render";
import { DesignationsDirectory } from "@/features/designations/designations-directory";
import type { Locale } from "@/i18n/routing";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import {
  createDesignation,
  deleteDesignation,
  getDesignations,
  updateDesignation,
} from "@/lib/api/departments";
import { ApiError, NetworkError } from "@/lib/api/errors";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import type { Designation, SubscriptionOverview } from "@/types/api";

configure({ asyncUtilTimeout: 5000 });

const authState = vi.hoisted(() => ({ permissions: [] as string[] }));
const subscriptionState = vi.hoisted(() => ({
  overview: null as SubscriptionOverview | null,
  isLoading: false,
}));
const toastSuccess = vi.hoisted(() => vi.fn());
const toastError = vi.hoisted(() => vi.fn());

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

vi.mock("@/lib/api/departments", () => ({
  getDesignations: vi.fn(),
  createDesignation: vi.fn(),
  updateDesignation: vi.fn(),
  deleteDesignation: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

const mockedGetDesignations = vi.mocked(getDesignations);
const mockedCreateDesignation = vi.mocked(createDesignation);
const mockedUpdateDesignation = vi.mocked(updateDesignation);
const mockedDeleteDesignation = vi.mocked(deleteDesignation);

const ALL_PERMISSIONS = [
  PERMISSIONS.DESIGNATION_READ,
  PERMISSIONS.DESIGNATION_MANAGE,
];

const designationsFixture: Designation[] = [
  {
    id: "des-1",
    title: "Senior Software Engineer",
    description: "Leads product engineering",
    level: "Senior",
    employeeCount: 5,
    createdAt: "2024-01-01T00:00:00.000Z",
    updatedAt: "2026-01-10T10:00:00.000Z",
  },
  {
    id: "des-2",
    title: "HR Specialist",
    description: null,
    level: null,
    employeeCount: 2,
    createdAt: "2024-02-01T00:00:00.000Z",
    updatedAt: "2026-01-11T10:00:00.000Z",
  },
  {
    id: "des-3",
    title: "Finance Analyst",
    description: "Budget analysis and reporting",
    level: "Mid",
    employeeCount: 0,
    createdAt: "2024-03-01T00:00:00.000Z",
    updatedAt: "2026-01-12T10:00:00.000Z",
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
  mockedGetDesignations.mockReset();
  mockedCreateDesignation.mockReset();
  mockedUpdateDesignation.mockReset();
  mockedDeleteDesignation.mockReset();
  authState.permissions = [...ALL_PERMISSIONS];
  subscriptionState.overview = makeOverview(["core_hr"]);
  subscriptionState.isLoading = false;
  mockedGetDesignations.mockResolvedValue({
    data: designationsFixture,
    meta: { page: 1, limit: 10, total: 3, totalPages: 1 },
  });
});

describe("DesignationsDirectory", () => {
  it("renders live designations with levels, headcount and fallbacks", async () => {
    renderWithClient(<DesignationsDirectory />);

    expect(
      screen.getByRole("heading", { level: 1, name: enMessages.designations.header.title }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Senior Software Engineer")).toBeInTheDocument();
    expect(screen.getByText("Leads product engineering")).toBeInTheDocument();
    expect(screen.getByText("Senior")).toBeInTheDocument();
    expect(screen.getByText("Mid")).toBeInTheDocument();
    expect(screen.getByText("HR Specialist")).toBeInTheDocument();
    expect(screen.getByText(enMessages.designations.directory.noDescription)).toBeInTheDocument();
    expect(screen.getByText(enMessages.designations.directory.noLevel)).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: enMessages.designations.directory.rowActions.edit.replace(
          "{name}",
          "Senior Software Engineer",
        ),
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: enMessages.designations.directory.rowActions.delete.replace(
          "{name}",
          "Senior Software Engineer",
        ),
      }),
    ).toBeInTheDocument();

    expect(mockedGetDesignations).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      sortBy: "title",
      sortOrder: "asc",
    });
  });

  it("searches with debounce and resets to the first page", async () => {
    mockedGetDesignations.mockResolvedValue({
      data: designationsFixture.slice(0, 2),
      meta: { page: 1, limit: 10, total: 15, totalPages: 2 },
    });
    renderWithClient(<DesignationsDirectory />);
    await screen.findByText("Senior Software Engineer");

    fireEvent.click(screen.getByRole("button", { name: enMessages.common.pagination.nextPage }));
    await waitFor(() => {
      expect(mockedGetDesignations).toHaveBeenLastCalledWith({
        page: 2,
        limit: 10,
        sortBy: "title",
        sortOrder: "asc",
      });
    });

    fireEvent.change(
      screen.getByRole("searchbox", { name: enMessages.designations.directory.searchLabel }),
      { target: { value: "  Eng  " } },
    );
    await waitFor(() => {
      expect(mockedGetDesignations).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        search: "Eng",
        sortBy: "title",
        sortOrder: "asc",
      });
    });
  });

  it("shows the no-matches state and clears filters", async () => {
    mockedGetDesignations.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });
    const user = userEvent.setup();
    renderWithClient(<DesignationsDirectory />);
    await screen.findByText(enMessages.designations.directory.emptyTitle);

    const search = screen.getByRole("searchbox", {
      name: enMessages.designations.directory.searchLabel,
    });
    fireEvent.change(search, { target: { value: "Legal" } });
    expect(
      await screen.findByText(enMessages.designations.directory.noMatchesTitle),
    ).toBeInTheDocument();

    await user.click(
      screen.getAllByRole("button", {
        name: enMessages.designations.directory.clearFilters,
      })[0]!,
    );
    expect(search).toHaveValue("");
    expect(
      await screen.findByText(enMessages.designations.directory.emptyTitle),
    ).toBeInTheDocument();
  });

  it("sorts and paginates through designation pages", async () => {
    mockedGetDesignations.mockResolvedValue({
      data: designationsFixture.slice(0, 2),
      meta: { page: 1, limit: 10, total: 25, totalPages: 3 },
    });
    const user = userEvent.setup();
    renderWithClient(<DesignationsDirectory />);
    await screen.findByText("Senior Software Engineer");
    expect(
      screen.getByText(
        enMessages.common.pagination.showing
          .replace("{from}", "1")
          .replace("{to}", "10")
          .replace("{total}", "25"),
      ),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", {
        name: enMessages.common.pagination.goToPage.replace("{page}", "3"),
      }),
    );
    await waitFor(() => {
      expect(mockedGetDesignations).toHaveBeenLastCalledWith({
        page: 3,
        limit: 10,
        sortBy: "title",
        sortOrder: "asc",
      });
    });

    mockedGetDesignations.mockResolvedValue({
      data: designationsFixture,
      meta: { page: 1, limit: 10, total: 3, totalPages: 1 },
    });
    await user.click(
      screen.getByRole("combobox", { name: enMessages.designations.directory.sortByLabel }),
    );
    const sortOption = await screen.findByRole("option", {
      name: enMessages.designations.directory.sort.createdAt,
    });
    await user.click(sortOption);
    await waitFor(() => {
      expect(mockedGetDesignations).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        sortBy: "createdAt",
        sortOrder: "asc",
      });
    });

    await user.click(
      screen.getByRole("combobox", { name: enMessages.designations.directory.sortOrderLabel }),
    );
    const orderOption = await screen.findByRole("option", {
      name: enMessages.designations.directory.order.descending,
    });
    await user.click(orderOption);
    await waitFor(() => {
      expect(mockedGetDesignations).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });
  });

  it("blocks access without designation:read permission", () => {
    authState.permissions = [];
    renderWithClient(<DesignationsDirectory />);
    expect(
      screen.getByRole("heading", { level: 1, name: enMessages.designations.access.title }),
    ).toBeInTheDocument();
    expect(mockedGetDesignations).not.toHaveBeenCalled();
  });

  it("shows the upgrade state when the plan lacks core_hr", () => {
    subscriptionState.overview = makeOverview([]);
    renderWithClient(<DesignationsDirectory />);
    expect(
      screen.getByRole("heading", { name: enMessages.designations.access.featureTitle }),
    ).toBeInTheDocument();
    expect(mockedGetDesignations).not.toHaveBeenCalled();
    const links = screen.getAllByRole("link", {
      name: enMessages.designations.access.featureAction,
    });
    expect(links.some((link) => link.getAttribute("href") === "/settings/subscription")).toBe(
      true,
    );
  });

  it("maps API forbidden and feature errors to access and upgrade states", async () => {
    mockedGetDesignations.mockRejectedValueOnce(
      new ApiError({ status: 403, code: "FORBIDDEN", message: "Forbidden" }),
    );
    const first = renderWithClient(<DesignationsDirectory />);
    expect(
      await screen.findByRole("heading", { level: 1, name: enMessages.designations.access.title }),
    ).toBeInTheDocument();
    first.unmount();

    mockedGetDesignations.mockRejectedValueOnce(
      new ApiError({
        status: 403,
        code: "FEATURE_NOT_AVAILABLE",
        message: "Feature not available",
      }),
    );
    renderWithClient(<DesignationsDirectory />);
    expect(
      await screen.findByRole("heading", {
        name: enMessages.designations.access.featureTitle,
      }),
    ).toBeInTheDocument();
  });

  it("hides create, edit and delete controls without designation:manage", async () => {
    authState.permissions = [PERMISSIONS.DESIGNATION_READ];
    renderWithClient(<DesignationsDirectory />);
    await screen.findByText("Senior Software Engineer");
    expect(
      screen.queryByRole("button", { name: enMessages.designations.directory.add }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: enMessages.designations.directory.rowActions.edit.replace(
          "{name}",
          "Senior Software Engineer",
        ),
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: enMessages.designations.directory.rowActions.delete.replace(
          "{name}",
          "Senior Software Engineer",
        ),
      }),
    ).not.toBeInTheDocument();
  });

  it("shows load errors with localized messages and retries", async () => {
    mockedGetDesignations.mockRejectedValueOnce(new NetworkError());
    renderWithClient(<DesignationsDirectory />);

    expect(
      await screen.findByText(enMessages.designations.directory.errorTitle),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.designations.errors.network)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: enMessages.common.retry }));
    expect(await screen.findByText("Senior Software Engineer")).toBeInTheDocument();
  });

  it("shows the empty state when no designations exist", async () => {
    mockedGetDesignations.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });
    renderWithClient(<DesignationsDirectory />);
    expect(
      await screen.findByText(enMessages.designations.directory.emptyTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.designations.directory.emptyDescription),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: enMessages.designations.directory.add }).length,
    ).toBeGreaterThan(0);
  });

  it("validates, creates a designation and invalidates queries", async () => {
    const user = userEvent.setup();
    const created: Designation = {
      id: "des-4",
      title: "Product Manager",
      description: "Owns roadmap",
      level: "Lead",
      employeeCount: 0,
      createdAt: "2026-02-01T00:00:00.000Z",
      updatedAt: "2026-02-01T00:00:00.000Z",
    };
    mockedCreateDesignation.mockResolvedValue(created);
    const { invalidateSpy } = renderWithClient(<DesignationsDirectory />);
    await screen.findByText("Senior Software Engineer");

    await user.click(
      screen.getByRole("button", { name: enMessages.designations.directory.add }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", {
        name: enMessages.designations.form.createTitle,
      }),
    ).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.designations.form.submitCreate,
      }),
    );
    expect(
      await within(dialog).findByText(enMessages.designations.validation.titleRequired),
    ).toBeInTheDocument();
    expect(mockedCreateDesignation).not.toHaveBeenCalled();

    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.designations.form.titleLabel)),
      { target: { value: "  Product Manager  " } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.designations.form.levelLabel)),
      { target: { value: "  Lead  " } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.designations.form.descriptionLabel)),
      { target: { value: "Owns roadmap" } },
    );
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.designations.form.submitCreate,
      }),
    );

    await waitFor(() => {
      expect(mockedCreateDesignation).toHaveBeenCalledWith({
        title: "Product Manager",
        level: "Lead",
        description: "Owns roadmap",
      });
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.designations.all });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.employees.all });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.designations.form.created);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("surfaces designation title conflicts inside the form", async () => {
    const user = userEvent.setup();
    mockedCreateDesignation.mockRejectedValue(
      new ApiError({
        status: 409,
        code: "DESIGNATION_TITLE_TAKEN",
        message: "Designation title already exists",
      }),
    );
    renderWithClient(<DesignationsDirectory />);
    await screen.findByText("Senior Software Engineer");

    await user.click(
      screen.getByRole("button", { name: enMessages.designations.directory.add }),
    );
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.designations.form.titleLabel)),
      { target: { value: "HR Specialist" } },
    );
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.designations.form.submitCreate,
      }),
    );

    expect(
      await within(dialog).findByText(enMessages.designations.form.saveErrorTitle),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(enMessages.designations.errors.codes.DESIGNATION_TITLE_TAKEN),
    ).toBeInTheDocument();
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("edits a designation with prefilled values", async () => {
    const user = userEvent.setup();
    const updated: Designation = {
      ...designationsFixture[1]!,
      title: "People Partner",
      level: "Senior",
      description: "Partners with teams",
      updatedAt: "2026-02-02T00:00:00.000Z",
    };
    mockedUpdateDesignation.mockResolvedValue(updated);
    const { invalidateSpy } = renderWithClient(<DesignationsDirectory />);
    await screen.findByText("HR Specialist");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.designations.directory.rowActions.edit.replace(
          "{name}",
          "HR Specialist",
        ),
      }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: enMessages.designations.form.editTitle }),
    ).toBeInTheDocument();
    const titleInput = within(dialog).getByLabelText(
      new RegExp(enMessages.designations.form.titleLabel),
    );
    const levelInput = within(dialog).getByLabelText(
      new RegExp(enMessages.designations.form.levelLabel),
    );
    const descriptionInput = within(dialog).getByLabelText(
      new RegExp(enMessages.designations.form.descriptionLabel),
    );
    expect(titleInput).toHaveValue("HR Specialist");
    expect(levelInput).toHaveValue("");
    expect(descriptionInput).toHaveValue("");

    fireEvent.change(titleInput, { target: { value: "People Partner" } });
    fireEvent.change(levelInput, { target: { value: "  Senior  " } });
    fireEvent.change(descriptionInput, { target: { value: "  Partners with teams  " } });
    await user.click(
      within(dialog).getByRole("button", { name: enMessages.designations.form.submitEdit }),
    );

    await waitFor(() => {
      expect(mockedUpdateDesignation).toHaveBeenCalledWith("des-2", {
        title: "People Partner",
        level: "Senior",
        description: "Partners with teams",
      });
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.designations.all });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.employees.all });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.designations.form.updated);
  });

  it("confirms and deletes a designation", async () => {
    const user = userEvent.setup();
    mockedDeleteDesignation.mockResolvedValue({ deleted: true });
    const { invalidateSpy } = renderWithClient(<DesignationsDirectory />);
    await screen.findByText("Finance Analyst");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.designations.directory.rowActions.delete.replace(
          "{name}",
          "Finance Analyst",
        ),
      }),
    );
    const confirm = await screen.findByRole("alertdialog");
    expect(
      within(confirm).getByText(
        enMessages.designations.delete.title.replace("{name}", "Finance Analyst"),
      ),
    ).toBeInTheDocument();

    await user.click(
      within(confirm).getByRole("button", { name: enMessages.designations.delete.confirm }),
    );

    await waitFor(() => {
      expect(mockedDeleteDesignation).toHaveBeenCalledWith("des-3");
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.designations.all });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.employees.all });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.designations.delete.deleted);
  });

  it("keeps the confirm dialog open and localizes designation-in-use conflicts", async () => {
    const user = userEvent.setup();
    mockedDeleteDesignation.mockRejectedValue(
      new ApiError({
        status: 409,
        code: "DESIGNATION_IN_USE",
        message: "Designation has employees",
        errors: { employeeCount: 5 },
      }),
    );
    renderWithClient(<DesignationsDirectory />);
    await screen.findByText("Senior Software Engineer");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.designations.directory.rowActions.delete.replace(
          "{name}",
          "Senior Software Engineer",
        ),
      }),
    );
    const confirm = await screen.findByRole("alertdialog");
    await user.click(
      within(confirm).getByRole("button", { name: enMessages.designations.delete.confirm }),
    );

    const message = enMessages.designations.errors.designationInUse.replace("{count}", "5");
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.designations.delete.conflictTitle),
    ).toBeInTheDocument();
    expect(toastError).toHaveBeenCalledWith(message);
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("localizes the directory in Bengali and Hindi", async () => {
    const { unmount } = renderWithClient(<DesignationsDirectory />, "bn");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: bnMessages.designations.header.title,
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Senior Software Engineer")).toBeInTheDocument();
    expect(screen.getByText(bnMessages.designations.directory.noLevel)).toBeInTheDocument();
    unmount();

    renderWithClient(<DesignationsDirectory />, "hi");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: hiMessages.designations.header.title,
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Senior Software Engineer")).toBeInTheDocument();
    expect(screen.getByText(hiMessages.designations.directory.noLevel)).toBeInTheDocument();
  });
});
