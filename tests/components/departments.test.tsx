import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { configure, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render";
import { DepartmentsDirectory } from "@/features/departments/departments-directory";
import { DEPARTMENT_MANAGER_OPTIONS_QUERY } from "@/features/departments/department-config";
import type { Locale } from "@/i18n/routing";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import {
  createDepartment,
  deleteDepartment,
  getDepartments,
  updateDepartment,
} from "@/lib/api/departments";
import { getEmployees } from "@/lib/api/employees";
import { ApiError, NetworkError } from "@/lib/api/errors";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import type {
  Department,
  Employee,
  SubscriptionOverview,
} from "@/types/api";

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
  getDepartments: vi.fn(),
  createDepartment: vi.fn(),
  updateDepartment: vi.fn(),
  deleteDepartment: vi.fn(),
}));

vi.mock("@/lib/api/employees", () => ({
  getEmployees: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

const mockedGetDepartments = vi.mocked(getDepartments);
const mockedCreateDepartment = vi.mocked(createDepartment);
const mockedUpdateDepartment = vi.mocked(updateDepartment);
const mockedDeleteDepartment = vi.mocked(deleteDepartment);
const mockedGetEmployees = vi.mocked(getEmployees);

const ALL_PERMISSIONS = [
  PERMISSIONS.DEPARTMENT_READ,
  PERMISSIONS.DEPARTMENT_MANAGE,
  PERMISSIONS.EMPLOYEE_READ,
];

const departmentsFixture: Department[] = [
  {
    id: "dep-1",
    name: "Engineering",
    description: "Builds the product",
    managerId: "emp-1",
    manager: {
      id: "emp-1",
      firstName: "Ayesha",
      lastName: "Rahman",
      employeeCode: "EMP-001",
    },
    employeeCount: 12,
    createdAt: "2024-01-01T00:00:00.000Z",
    updatedAt: "2026-01-10T10:00:00.000Z",
  },
  {
    id: "dep-2",
    name: "People Operations",
    description: null,
    managerId: null,
    manager: null,
    employeeCount: 4,
    createdAt: "2024-02-01T00:00:00.000Z",
    updatedAt: "2026-01-11T10:00:00.000Z",
  },
  {
    id: "dep-3",
    name: "Finance",
    description: "Budgeting and reporting",
    managerId: null,
    manager: null,
    employeeCount: 0,
    createdAt: "2024-03-01T00:00:00.000Z",
    updatedAt: "2026-01-12T10:00:00.000Z",
  },
];

function makeEmployee(overrides: Partial<Employee> = {}): Employee {
  return {
    id: "emp-1",
    employeeCode: "EMP-001",
    firstName: "Ayesha",
    lastName: "Rahman",
    fullName: "Ayesha Rahman",
    email: "ayesha@example.com",
    phone: null,
    dateOfBirth: null,
    gender: null,
    dateOfJoining: "2024-01-15",
    dateOfLeaving: null,
    employmentStatus: "ACTIVE",
    employmentType: "FULL_TIME",
    departmentId: "dep-1",
    department: { id: "dep-1", name: "Engineering" },
    designationId: null,
    designation: null,
    managerId: null,
    manager: null,
    shiftId: null,
    shift: null,
    userId: null,
    user: null,
    address: null,
    city: null,
    state: null,
    country: null,
    postalCode: null,
    emergencyContactName: null,
    emergencyContactPhone: null,
    createdAt: "2024-01-15T00:00:00.000Z",
    updatedAt: "2026-01-15T00:00:00.000Z",
    deletedAt: null,
    ...overrides,
  };
}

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
  mockedGetDepartments.mockReset();
  mockedCreateDepartment.mockReset();
  mockedUpdateDepartment.mockReset();
  mockedDeleteDepartment.mockReset();
  mockedGetEmployees.mockReset();
  authState.permissions = [...ALL_PERMISSIONS];
  subscriptionState.overview = makeOverview(["core_hr"]);
  subscriptionState.isLoading = false;
  mockedGetDepartments.mockResolvedValue({
    data: departmentsFixture,
    meta: { page: 1, limit: 10, total: 3, totalPages: 1 },
  });
  mockedGetEmployees.mockResolvedValue({
    data: [
      makeEmployee(),
      makeEmployee({
        id: "emp-2",
        employeeCode: "EMP-002",
        firstName: "Rahim",
        lastName: "Uddin",
        fullName: "Rahim Uddin",
        email: null,
      }),
    ],
    meta: { page: 1, limit: 100, total: 2, totalPages: 1 },
  });
});

describe("DepartmentsDirectory", () => {
  it("renders live departments with managers, headcount and fallbacks", async () => {
    renderWithClient(<DepartmentsDirectory />);

    expect(
      screen.getByRole("heading", { level: 1, name: enMessages.departments.header.title }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Engineering")).toBeInTheDocument();
    expect(screen.getByText("Builds the product")).toBeInTheDocument();
    expect(screen.getByText("Ayesha Rahman")).toBeInTheDocument();
    expect(screen.getByText("EMP-001")).toBeInTheDocument();
    expect(screen.getByText("People Operations")).toBeInTheDocument();
    expect(screen.getAllByText(enMessages.departments.directory.noDescription)).toHaveLength(1);
    expect(screen.getAllByText(enMessages.departments.directory.noManager).length).toBeGreaterThan(0);
    expect(screen.getByText("Finance")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: enMessages.departments.directory.rowActions.edit.replace("{name}", "Engineering") })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: enMessages.departments.directory.rowActions.delete.replace("{name}", "Engineering") })).toBeInTheDocument();

    expect(mockedGetDepartments).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      sortBy: "name",
      sortOrder: "asc",
    });
  });

  it("searches with debounce and resets to the first page", async () => {
    mockedGetDepartments.mockResolvedValue({
      data: departmentsFixture.slice(0, 2),
      meta: { page: 1, limit: 10, total: 15, totalPages: 2 },
    });
    renderWithClient(<DepartmentsDirectory />);
    await screen.findByText("Engineering");

    fireEvent.click(screen.getByRole("button", { name: enMessages.common.pagination.nextPage }));
    await waitFor(() => {
      expect(mockedGetDepartments).toHaveBeenLastCalledWith({
        page: 2,
        limit: 10,
        sortBy: "name",
        sortOrder: "asc",
      });
    });

    fireEvent.change(
      screen.getByRole("searchbox", { name: enMessages.departments.directory.searchLabel }),
      { target: { value: "  Eng  " } },
    );
    await waitFor(() => {
      expect(mockedGetDepartments).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        search: "Eng",
        sortBy: "name",
        sortOrder: "asc",
      });
    });
  });

  it("shows the no-matches state and clears filters", async () => {
    mockedGetDepartments.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });
    const user = userEvent.setup();
    renderWithClient(<DepartmentsDirectory />);
    await screen.findByText(enMessages.departments.directory.emptyTitle);

    const search = screen.getByRole("searchbox", {
      name: enMessages.departments.directory.searchLabel,
    });
    fireEvent.change(search, { target: { value: "Marketing" } });
    expect(
      await screen.findByText(enMessages.departments.directory.noMatchesTitle),
    ).toBeInTheDocument();

    await user.click(
      screen.getAllByRole("button", { name: enMessages.departments.directory.clearFilters })[0]!,
    );
    expect(search).toHaveValue("");
    expect(
      await screen.findByText(enMessages.departments.directory.emptyTitle),
    ).toBeInTheDocument();
  });

  it("sorts and paginates through department pages", async () => {
    mockedGetDepartments.mockResolvedValue({
      data: departmentsFixture.slice(0, 2),
      meta: { page: 1, limit: 10, total: 25, totalPages: 3 },
    });
    const user = userEvent.setup();
    renderWithClient(<DepartmentsDirectory />);
    await screen.findByText("Engineering");
    expect(screen.getByText(enMessages.common.pagination.showing.replace("{from}", "1").replace("{to}", "10").replace("{total}", "25"))).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", {
        name: enMessages.common.pagination.goToPage.replace("{page}", "3"),
      }),
    );
    await waitFor(() => {
      expect(mockedGetDepartments).toHaveBeenLastCalledWith({
        page: 3,
        limit: 10,
        sortBy: "name",
        sortOrder: "asc",
      });
    });

    mockedGetDepartments.mockResolvedValue({
      data: departmentsFixture,
      meta: { page: 1, limit: 10, total: 3, totalPages: 1 },
    });
    await user.click(
      screen.getByRole("combobox", { name: enMessages.departments.directory.sortByLabel }),
    );
    const sortOption = await screen.findByRole("option", {
      name: enMessages.departments.directory.sort.updatedAt,
    });
    await user.click(sortOption);
    await waitFor(() => {
      expect(mockedGetDepartments).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        sortBy: "updatedAt",
        sortOrder: "asc",
      });
    });

    await user.click(
      screen.getByRole("combobox", { name: enMessages.departments.directory.sortOrderLabel }),
    );
    const orderOption = await screen.findByRole("option", {
      name: enMessages.departments.directory.order.descending,
    });
    await user.click(orderOption);
    await waitFor(() => {
      expect(mockedGetDepartments).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        sortBy: "updatedAt",
        sortOrder: "desc",
      });
    });
  });

  it("blocks access without department:read permission", () => {
    authState.permissions = [];
    renderWithClient(<DepartmentsDirectory />);
    expect(
      screen.getByRole("heading", { level: 1, name: enMessages.departments.access.title }),
    ).toBeInTheDocument();
    expect(mockedGetDepartments).not.toHaveBeenCalled();
  });

  it("shows the upgrade state when the plan lacks core_hr", () => {
    subscriptionState.overview = makeOverview([]);
    renderWithClient(<DepartmentsDirectory />);
    expect(
      screen.getByRole("heading", { name: enMessages.departments.access.featureTitle }),
    ).toBeInTheDocument();
    expect(mockedGetDepartments).not.toHaveBeenCalled();
    const links = screen.getAllByRole("link", {
      name: enMessages.departments.access.featureAction,
    });
    expect(links.some((link) => link.getAttribute("href") === "/settings/subscription")).toBe(
      true,
    );
  });

  it("hides create, edit and delete controls without department:manage", async () => {
    authState.permissions = [PERMISSIONS.DEPARTMENT_READ];
    renderWithClient(<DepartmentsDirectory />);
    await screen.findByText("Engineering");
    expect(
      screen.queryByRole("button", { name: enMessages.departments.directory.add }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: enMessages.departments.directory.rowActions.edit.replace("{name}", "Engineering"),
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: enMessages.departments.directory.rowActions.delete.replace("{name}", "Engineering"),
      }),
    ).not.toBeInTheDocument();
  });

  it("shows load errors with localized messages and retries", async () => {
    mockedGetDepartments.mockRejectedValueOnce(new NetworkError());
    renderWithClient(<DepartmentsDirectory />);

    expect(
      await screen.findByText(enMessages.departments.directory.errorTitle),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.departments.errors.network)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: enMessages.common.retry }));
    expect(await screen.findByText("Engineering")).toBeInTheDocument();
  });

  it("shows the empty state when no departments exist", async () => {
    mockedGetDepartments.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });
    renderWithClient(<DepartmentsDirectory />);
    expect(
      await screen.findByText(enMessages.departments.directory.emptyTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.departments.directory.emptyDescription),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: enMessages.departments.directory.add }).length,
    ).toBeGreaterThan(0);
  });

  it("validates, creates a department and invalidates department queries", async () => {
    const user = userEvent.setup();
    const created: Department = {
      id: "dep-4",
      name: "Product Design",
      description: "Design systems",
      managerId: null,
      manager: null,
      employeeCount: 0,
      createdAt: "2026-02-01T00:00:00.000Z",
      updatedAt: "2026-02-01T00:00:00.000Z",
    };
    mockedCreateDepartment.mockResolvedValue(created);
    const { invalidateSpy } = renderWithClient(<DepartmentsDirectory />);
    await screen.findByText("Engineering");

    await user.click(
      screen.getByRole("button", { name: enMessages.departments.directory.add }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: enMessages.departments.form.createTitle }),
    ).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole("button", { name: enMessages.departments.form.submitCreate }),
    );
    expect(
      await within(dialog).findByText(enMessages.departments.validation.nameRequired),
    ).toBeInTheDocument();
    expect(mockedCreateDepartment).not.toHaveBeenCalled();

    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.departments.form.nameLabel)),
      { target: { value: "  Product Design  " } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.departments.form.descriptionLabel)),
      { target: { value: "Design systems" } },
    );
    await user.click(
      within(dialog).getByRole("button", { name: enMessages.departments.form.submitCreate }),
    );

    await waitFor(() => {
      expect(mockedCreateDepartment).toHaveBeenCalledWith({
        name: "Product Design",
        description: "Design systems",
        managerId: null,
      });
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.departments.all });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.employees.all });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.analytics.dashboard });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.departments.form.created);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("surfaces department name conflicts inside the form", async () => {
    const user = userEvent.setup();
    mockedCreateDepartment.mockRejectedValue(
      new ApiError({
        status: 409,
        code: "DEPARTMENT_NAME_TAKEN",
        message: "Department name already exists",
      }),
    );
    renderWithClient(<DepartmentsDirectory />);
    await screen.findByText("Engineering");

    await user.click(
      screen.getByRole("button", { name: enMessages.departments.directory.add }),
    );
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.departments.form.nameLabel)),
      { target: { value: "Engineering" } },
    );
    await user.click(
      within(dialog).getByRole("button", { name: enMessages.departments.form.submitCreate }),
    );

    expect(
      await within(dialog).findByText(enMessages.departments.form.saveErrorTitle),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(enMessages.departments.errors.codes.DEPARTMENT_NAME_TAKEN),
    ).toBeInTheDocument();
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("loads manager options and edits a department", async () => {
    const user = userEvent.setup();
    const updated: Department = {
      ...departmentsFixture[1]!,
      name: "People Ops",
      updatedAt: "2026-02-02T00:00:00.000Z",
    };
    mockedUpdateDepartment.mockResolvedValue(updated);
    const { invalidateSpy } = renderWithClient(<DepartmentsDirectory />);
    await screen.findByText("People Operations");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.departments.directory.rowActions.edit.replace("{name}", "People Operations"),
      }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: enMessages.departments.form.editTitle }),
    ).toBeInTheDocument();
    const nameInput = within(dialog).getByLabelText(
      new RegExp(enMessages.departments.form.nameLabel),
    );
    expect(nameInput).toHaveValue("People Operations");

    await waitFor(() => {
      expect(mockedGetEmployees).toHaveBeenCalledWith({ ...DEPARTMENT_MANAGER_OPTIONS_QUERY });
    });

    fireEvent.change(nameInput, { target: { value: "People Ops" } });
    await user.click(
      within(dialog).getByRole("button", { name: enMessages.departments.form.submitEdit }),
    );

    await waitFor(() => {
      expect(mockedUpdateDepartment).toHaveBeenCalledWith("dep-2", {
        name: "People Ops",
        description: null,
        managerId: null,
      });
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.departments.all });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.departments.form.updated);
  });

  it("confirms and deletes a department", async () => {
    const user = userEvent.setup();
    mockedDeleteDepartment.mockResolvedValue({ deleted: true });
    const { invalidateSpy } = renderWithClient(<DepartmentsDirectory />);
    await screen.findByText("Finance");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.departments.directory.rowActions.delete.replace("{name}", "Finance"),
      }),
    );
    const confirm = await screen.findByRole("alertdialog");
    expect(
      within(confirm).getByText(enMessages.departments.delete.title.replace("{name}", "Finance")),
    ).toBeInTheDocument();

    await user.click(
      within(confirm).getByRole("button", { name: enMessages.departments.delete.confirm }),
    );

    await waitFor(() => {
      expect(mockedDeleteDepartment).toHaveBeenCalledWith("dep-3");
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.departments.all });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.employees.all });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.analytics.dashboard });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.departments.delete.deleted);
  });

  it("keeps the confirm dialog open and localizes department-in-use conflicts", async () => {
    const user = userEvent.setup();
    mockedDeleteDepartment.mockRejectedValue(
      new ApiError({
        status: 409,
        code: "DEPARTMENT_IN_USE",
        message: "Department has employees",
        errors: { employeeCount: 5 },
      }),
    );
    renderWithClient(<DepartmentsDirectory />);
    await screen.findByText("Engineering");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.departments.directory.rowActions.delete.replace("{name}", "Engineering"),
      }),
    );
    const confirm = await screen.findByRole("alertdialog");
    await user.click(
      within(confirm).getByRole("button", { name: enMessages.departments.delete.confirm }),
    );

    const message = enMessages.departments.errors.departmentInUse.replace("{count}", "5");
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByText(enMessages.departments.delete.conflictTitle)).toBeInTheDocument();
    expect(toastError).toHaveBeenCalledWith(message);
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("localizes the directory in Bengali and Hindi", async () => {
    const { unmount } = renderWithClient(<DepartmentsDirectory />, "bn");
    expect(
      await screen.findByRole("heading", { level: 1, name: bnMessages.departments.header.title }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Engineering")).toBeInTheDocument();
    expect(screen.getAllByText(bnMessages.departments.directory.noManager).length).toBeGreaterThan(0);
    unmount();

    renderWithClient(<DepartmentsDirectory />, "hi");
    expect(
      await screen.findByRole("heading", { level: 1, name: hiMessages.departments.header.title }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Engineering")).toBeInTheDocument();
    expect(screen.getAllByText(hiMessages.departments.directory.noManager).length).toBeGreaterThan(0);
  });
});
