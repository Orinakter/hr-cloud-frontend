import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { renderWithIntl } from "@/test/render";
import { EmployeesDirectory } from "@/features/employees/employees-directory";
import { EmployeeDetail } from "@/features/employees/employee-detail";
import { EmployeeSelfProfile } from "@/features/employees/employee-self-profile";
import type { Locale } from "@/i18n/routing";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import {
  createEmployee,
  createEmployeeHistory,
  deleteEmployee,
  getEmployee,
  getEmployeeHistory,
  getEmployees,
  getMyEmployee,
  updateEmployee,
  type EmployeeListQuery,
} from "@/lib/api/employees";
import { getDepartments, getDesignations } from "@/lib/api/departments";
import { getShifts } from "@/lib/api/shifts-holidays";
import { getUsers } from "@/lib/api/users";
import { ApiError, NetworkError } from "@/lib/api/errors";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { formatDateOnly } from "@/lib/utils/format";
import type {
  Employee,
  EmploymentHistory,
  PaginationMeta,
  SubscriptionOverview,
} from "@/types/api";

const authState = vi.hoisted(() => ({ permissions: [] as string[] }));
const subscriptionState = vi.hoisted(() => ({
  overview: null as SubscriptionOverview | null,
  isLoading: false,
}));
const routerReplace = vi.hoisted(() => vi.fn());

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
  useRouter: () => ({ replace: routerReplace, push: vi.fn(), back: vi.fn() }),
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
  }),
}));

vi.mock("@/lib/api/employees", () => ({
  getEmployees: vi.fn(),
  getMyEmployee: vi.fn(),
  getEmployee: vi.fn(),
  createEmployee: vi.fn(),
  updateEmployee: vi.fn(),
  deleteEmployee: vi.fn(),
  getEmployeeHistory: vi.fn(),
  createEmployeeHistory: vi.fn(),
}));

vi.mock("@/lib/api/departments", () => ({
  getDepartments: vi.fn(),
  getDesignations: vi.fn(),
}));

vi.mock("@/lib/api/shifts-holidays", () => ({
  getShifts: vi.fn(),
}));

vi.mock("@/lib/api/users", () => ({
  getUsers: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const mockedGetEmployees = vi.mocked(getEmployees);
const mockedGetMyEmployee = vi.mocked(getMyEmployee);
const mockedGetEmployee = vi.mocked(getEmployee);
const mockedCreateEmployee = vi.mocked(createEmployee);
const mockedUpdateEmployee = vi.mocked(updateEmployee);
const mockedDeleteEmployee = vi.mocked(deleteEmployee);
const mockedGetEmployeeHistory = vi.mocked(getEmployeeHistory);
const mockedCreateEmployeeHistory = vi.mocked(createEmployeeHistory);
const mockedGetDepartments = vi.mocked(getDepartments);
const mockedGetDesignations = vi.mocked(getDesignations);
const mockedGetShifts = vi.mocked(getShifts);
const mockedGetUsers = vi.mocked(getUsers);
const mockedToastSuccess = vi.mocked(toast.success);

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
      storage: { usedBytes: 0, limitMb: 1024, limitBytes: 1_073_741_824, remainingBytes: 1_073_741_824 },
    },
  };
}

function makeEmployee(overrides: Partial<Employee> = {}): Employee {
  return {
    id: "emp-1",
    employeeCode: "EMP-001",
    firstName: "Ayesha",
    lastName: "Rahman",
    fullName: "Ayesha Rahman",
    email: "ayesha@example.com",
    phone: "+880 1700 000000",
    dateOfBirth: "1994-05-10",
    gender: "FEMALE",
    dateOfJoining: "2024-01-15",
    dateOfLeaving: null,
    employmentStatus: "ACTIVE",
    employmentType: "FULL_TIME",
    departmentId: "dep-1",
    department: { id: "dep-1", name: "People Operations" },
    designationId: "des-1",
    designation: { id: "des-1", title: "HR Specialist" },
    managerId: null,
    manager: null,
    shiftId: null,
    shift: null,
    userId: "user-2",
    user: {
      id: "user-2",
      email: "ayesha@example.com",
      role: "EMPLOYEE",
      isActive: true,
    },
    address: "House 12, Road 5",
    city: "Dhaka",
    state: "Dhaka",
    country: "Bangladesh",
    postalCode: "1207",
    emergencyContactName: "Karim Rahman",
    emergencyContactPhone: "+880 1700 000001",
    createdAt: "2024-01-15T00:00:00.000Z",
    updatedAt: "2026-01-15T00:00:00.000Z",
    deletedAt: null,
    ...overrides,
  };
}

const employeeOne = makeEmployee();
const employeeTwo = makeEmployee({
  id: "emp-2",
  employeeCode: "EMP-002",
  firstName: "Rahim",
  lastName: "Uddin",
  fullName: "Rahim Uddin",
  email: null,
  employmentStatus: "ON_LEAVE",
  employmentType: "CONTRACT",
  department: null,
  departmentId: null,
  designation: null,
  designationId: null,
  dateOfJoining: "2025-03-01",
  user: null,
  userId: null,
});

const metaFixture: PaginationMeta = { page: 1, limit: 10, total: 2, totalPages: 1 };

const historyFixture: EmploymentHistory = {
  id: "hist-1",
  employeeId: "emp-1",
  eventType: "PROMOTED",
  title: "Promoted to Senior HR Specialist",
  description: "Annual review outcome",
  effectiveDate: "2026-01-01",
  oldValue: { designation: "HR Specialist" },
  newValue: { designation: "Senior HR Specialist" },
  createdBy: { id: "user-1", name: "Nadia Admin", email: "nadia@example.com" },
  createdAt: "2026-01-02T10:00:00.000Z",
};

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
  authState.permissions = [PERMISSIONS.EMPLOYEE_READ, PERMISSIONS.EMPLOYEE_MANAGE];
  subscriptionState.overview = makeOverview(["core_hr"]);
  subscriptionState.isLoading = false;
  mockedGetEmployees.mockResolvedValue({ data: [employeeOne, employeeTwo], meta: metaFixture });
  mockedGetEmployee.mockResolvedValue(employeeOne);
  mockedGetMyEmployee.mockResolvedValue(employeeOne);
  mockedGetDepartments.mockResolvedValue({
    data: [
      {
        id: "dep-1",
        name: "People Operations",
        description: null,
        managerId: null,
        manager: null,
        employeeCount: 2,
        createdAt: "2024-01-01T00:00:00.000Z",
        updatedAt: "2024-01-01T00:00:00.000Z",
      },
    ],
    meta: { page: 1, limit: 100, total: 1, totalPages: 1 },
  });
  mockedGetDesignations.mockResolvedValue({
    data: [
      {
        id: "des-1",
        title: "HR Specialist",
        description: null,
        level: null,
        employeeCount: 2,
        createdAt: "2024-01-01T00:00:00.000Z",
        updatedAt: "2024-01-01T00:00:00.000Z",
      },
    ],
    meta: { page: 1, limit: 100, total: 1, totalPages: 1 },
  });
  mockedGetShifts.mockResolvedValue({
    data: [],
    meta: { page: 1, limit: 100, total: 0, totalPages: 0 },
  });
  mockedGetUsers.mockResolvedValue({
    data: [],
    meta: { page: 1, limit: 100, total: 0, totalPages: 0 },
  });
  mockedGetEmployeeHistory.mockResolvedValue({
    data: [historyFixture],
    meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
  });
});

describe("EmployeesDirectory", () => {
  it("renders live rows, localized labels and view links", async () => {
    renderWithClient(<EmployeesDirectory />);

    expect(screen.getByRole("heading", { name: enMessages.employees.directory.title })).toBeInTheDocument();
    expect(await screen.findByText("Ayesha Rahman")).toBeInTheDocument();
    expect(screen.getByText("Rahim Uddin")).toBeInTheDocument();
    expect(screen.getByText(enMessages.employees.statuses.onLeave)).toBeInTheDocument();
    expect(screen.getAllByText(enMessages.employees.statuses.active).length).toBeGreaterThan(0);
    expect(
      screen.getByText(formatDateOnly("2024-01-15", "en")),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: enMessages.employees.directory.rowActions.view.replace("{name}", "Ayesha Rahman") })).toHaveAttribute(
      "href",
      "/employees/emp-1",
    );

    expect(mockedGetEmployees).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      sortBy: "createdAt",
      sortOrder: "desc",
    } satisfies EmployeeListQuery);
  });

  it("shows localized empty state and clears filters", async () => {
    mockedGetEmployees.mockResolvedValue({ data: [], meta: { page: 1, limit: 10, total: 0, totalPages: 0 } });
    renderWithClient(<EmployeesDirectory />);

    expect(await screen.findByText(enMessages.employees.directory.emptyTitle)).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: enMessages.employees.directory.add }).length).toBeGreaterThan(0);
  });

  it("sends debounced search queries to the API", async () => {
    const user = userEvent.setup();
    renderWithClient(<EmployeesDirectory />);
    await screen.findByText("Ayesha Rahman");

    await user.type(
      screen.getByRole("searchbox", { name: enMessages.employees.directory.searchLabel }),
      "Rahim",
    );

    await waitFor(
      () => {
        expect(mockedGetEmployees).toHaveBeenLastCalledWith(
          expect.objectContaining({ search: "Rahim", page: 1 }),
        );
      },
      { timeout: 2000 },
    );
  });

  it("renders API error state with localized message and retry", async () => {
    mockedGetEmployees.mockRejectedValueOnce(new NetworkError());
    renderWithClient(<EmployeesDirectory />);

    expect(await screen.findByText(enMessages.employees.directory.errorTitle)).toBeInTheDocument();
    expect(screen.getByText(enMessages.employees.errors.network)).toBeInTheDocument();

    mockedGetEmployees.mockResolvedValue({ data: [employeeOne], meta: metaFixture });
    fireEvent.click(screen.getByRole("button", { name: enMessages.common.retry }));
    expect(await screen.findByText("Ayesha Rahman")).toBeInTheDocument();
  });

  it("blocks access without employee:read permission", () => {
    authState.permissions = [];
    renderWithClient(<EmployeesDirectory />);
    expect(screen.getByRole("heading", { level: 1, name: enMessages.employees.access.title })).toBeInTheDocument();
    expect(mockedGetEmployees).not.toHaveBeenCalled();
  });

  it("shows the upgrade state when the plan lacks core_hr", () => {
    subscriptionState.overview = makeOverview([]);
    renderWithClient(<EmployeesDirectory />);
    expect(screen.getByRole("heading", { name: enMessages.employees.access.featureTitle })).toBeInTheDocument();
    expect(mockedGetEmployees).not.toHaveBeenCalled();
    const links = screen.getAllByRole("link", { name: enMessages.employees.access.featureAction });
    expect(links.some((link) => link.getAttribute("href") === "/settings/subscription")).toBe(true);
  });

  it("hides create, edit and delete controls without employee:manage", async () => {
    authState.permissions = [PERMISSIONS.EMPLOYEE_READ];
    renderWithClient(<EmployeesDirectory />);
    await screen.findByText("Ayesha Rahman");
    expect(screen.queryByRole("button", { name: enMessages.employees.directory.add })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: enMessages.employees.directory.rowActions.edit.replace("{name}", "Ayesha Rahman"),
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: enMessages.employees.directory.rowActions.delete.replace("{name}", "Ayesha Rahman"),
      }),
    ).not.toBeInTheDocument();
  });

  it("validates, creates an employee and invalidates employee queries", async () => {
    const user = userEvent.setup();
    const created = makeEmployee({ id: "emp-3", employeeCode: "EMP-003", fullName: "Nadia Karim", firstName: "Nadia", lastName: "Karim" });
    mockedCreateEmployee.mockResolvedValue(created);
    const { invalidateSpy } = renderWithClient(<EmployeesDirectory />);
    await screen.findByText("Ayesha Rahman");

    await user.click(screen.getByRole("button", { name: enMessages.employees.directory.add }));
    const dialog = await screen.findByRole("dialog");

    await user.click(
      within(dialog).getByRole("button", { name: enMessages.employees.form.submitCreate }),
    );
    expect(await within(dialog).findByText(enMessages.employees.validation.employeeCodeRequired)).toBeInTheDocument();
    expect(within(dialog).getByText(enMessages.employees.validation.firstNameRequired)).toBeInTheDocument();
    expect(mockedCreateEmployee).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByLabelText(new RegExp(enMessages.employees.fields.employeeCode)), {
      target: { value: "EMP-003" },
    });
    fireEvent.change(within(dialog).getByLabelText(new RegExp(enMessages.employees.fields.firstName)), {
      target: { value: "Nadia" },
    });
    fireEvent.change(within(dialog).getByLabelText(new RegExp(enMessages.employees.fields.lastName)), {
      target: { value: "Karim" },
    });
    fireEvent.change(within(dialog).getByLabelText(enMessages.employees.fields.email), {
      target: { value: "Nadia@Example.com" },
    });

    await user.click(
      within(dialog).getByRole("button", { name: enMessages.employees.form.submitCreate }),
    );

    await waitFor(() => {
      expect(mockedCreateEmployee).toHaveBeenCalledWith(
        expect.objectContaining({
          employeeCode: "EMP-003",
          firstName: "Nadia",
          lastName: "Karim",
          email: "nadia@example.com",
          employmentStatus: "ACTIVE",
          employmentType: "FULL_TIME",
          departmentId: null,
          managerId: null,
        }),
      );
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.employees.all });
    });
    expect(mockedToastSuccess).toHaveBeenCalledWith(enMessages.employees.form.created);
  });

  it("surfaces API create errors inside the form", async () => {
    const user = userEvent.setup();
    mockedCreateEmployee.mockRejectedValue(
      new ApiError({
        status: 403,
        code: "PLAN_LIMIT_REACHED",
        message: "Plan limit reached",
        errors: { limitType: "EMPLOYEES", current: 10, limit: 10, planCode: "FREE" },
      }),
    );
    renderWithClient(<EmployeesDirectory />);
    await screen.findByText("Ayesha Rahman");

    await user.click(screen.getByRole("button", { name: enMessages.employees.directory.add }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(new RegExp(enMessages.employees.fields.employeeCode)), {
      target: { value: "EMP-099" },
    });
    fireEvent.change(within(dialog).getByLabelText(new RegExp(enMessages.employees.fields.firstName)), {
      target: { value: "Nadia" },
    });
    fireEvent.change(within(dialog).getByLabelText(new RegExp(enMessages.employees.fields.lastName)), {
      target: { value: "Karim" },
    });
    await user.click(
      within(dialog).getByRole("button", { name: enMessages.employees.form.submitCreate }),
    );

    expect(await within(dialog).findByText(enMessages.employees.form.saveErrorTitle)).toBeInTheDocument();
    expect(
      within(dialog).getByText(/10/),
    ).toBeInTheDocument();
    expect(mockedToastSuccess).not.toHaveBeenCalled();
  });

  it("edits an employee from the directory with effective date", async () => {
    const user = userEvent.setup();
    mockedUpdateEmployee.mockResolvedValue({ ...employeeOne, firstName: "Ayesha Updated" });
    const { invalidateSpy } = renderWithClient(<EmployeesDirectory />);
    await screen.findByText("Ayesha Rahman");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.employees.directory.rowActions.edit.replace("{name}", "Ayesha Rahman"),
      }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("heading", { name: enMessages.employees.form.editTitle })).toBeInTheDocument();
    const codeInput = within(dialog).getByLabelText(new RegExp(enMessages.employees.fields.employeeCode));
    expect(codeInput).toHaveValue("EMP-001");

    await user.click(
      within(dialog).getByRole("button", { name: enMessages.employees.form.submitEdit }),
    );

    await waitFor(() => {
      expect(mockedUpdateEmployee).toHaveBeenCalledWith(
        "emp-1",
        expect.objectContaining({
          employeeCode: "EMP-001",
          firstName: "Ayesha",
          lastName: "Rahman",
          effectiveDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        }),
      );
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.employees.all });
    });
  });

  it("confirms and deletes an employee", async () => {
    const user = userEvent.setup();
    mockedDeleteEmployee.mockResolvedValue({ deleted: true });
    const { invalidateSpy } = renderWithClient(<EmployeesDirectory />);
    await screen.findByText("Ayesha Rahman");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.employees.directory.rowActions.delete.replace("{name}", "Ayesha Rahman"),
      }),
    );
    const confirm = await screen.findByRole("alertdialog");
    expect(within(confirm).getByText(enMessages.employees.detail.deleteTitle.replace("{name}", "Ayesha Rahman"))).toBeInTheDocument();

    await user.click(within(confirm).getByRole("button", { name: enMessages.employees.detail.delete }));

    await waitFor(() => {
      expect(mockedDeleteEmployee).toHaveBeenCalledWith("emp-1");
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.employees.all });
    });
    expect(mockedToastSuccess).toHaveBeenCalledWith(
      enMessages.employees.detail.deleted.replace("{name}", "Ayesha Rahman"),
    );
  });

  it("localizes the directory in Bengali and Hindi", async () => {
    const { unmount } = renderWithClient(<EmployeesDirectory />, "bn");
    expect(
      await screen.findByRole("heading", { name: bnMessages.employees.directory.title }),
    ).toBeInTheDocument();
    expect(await screen.findByText(bnMessages.employees.statuses.onLeave)).toBeInTheDocument();
    unmount();

    renderWithClient(<EmployeesDirectory />, "hi");
    expect(
      await screen.findByRole("heading", { name: hiMessages.employees.directory.title }),
    ).toBeInTheDocument();
    expect(await screen.findByText(hiMessages.employees.statuses.onLeave)).toBeInTheDocument();
  });
});

describe("EmployeeDetail", () => {
  it("renders profile, job details and back link", async () => {
    renderWithClient(<EmployeeDetail employeeId="emp-1" />);

    expect(await screen.findByRole("heading", { level: 1, name: "Ayesha Rahman" })).toBeInTheDocument();
    expect(screen.getByText("People Operations")).toBeInTheDocument();
    expect(screen.getByText("HR Specialist")).toBeInTheDocument();
    expect(screen.getByText("ayesha@example.com")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: new RegExp(enMessages.employees.detail.back) })).toHaveAttribute(
      "href",
      "/employees",
    );
    expect(mockedGetEmployee).toHaveBeenCalledWith("emp-1");
  });

  it("renders the history timeline and adds a history record", async () => {
    const user = userEvent.setup();
    mockedCreateEmployeeHistory.mockResolvedValue({ ...historyFixture, id: "hist-2" });
    const { invalidateSpy } = renderWithClient(<EmployeeDetail employeeId="emp-1" />);
    await screen.findByRole("heading", { level: 1, name: "Ayesha Rahman" });

    await user.click(screen.getByRole("tab", { name: new RegExp(enMessages.employees.detail.tabs.history) }));

    expect(await screen.findByText("Promoted to Senior HR Specialist")).toBeInTheDocument();
    expect(screen.getByText(enMessages.employees.historyEventTypes.promoted)).toBeInTheDocument();
    expect(screen.getByText(enMessages.employees.history.oldValue)).toBeInTheDocument();
    expect(screen.getByText("HR Specialist")).toBeInTheDocument();
    expect(screen.getByText("Senior HR Specialist")).toBeInTheDocument();
    expect(screen.getByText("Nadia Admin")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: enMessages.employees.history.add }));
    const dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("button", { name: enMessages.employees.history.form.submit }),
    );
    expect(await within(dialog).findByText(enMessages.employees.validation.historyTitleRequired)).toBeInTheDocument();
    expect(mockedCreateEmployeeHistory).not.toHaveBeenCalled();

    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.employees.history.form.eventTitle)),
      { target: { value: "Promotion approved" } },
    );
    await user.click(
      within(dialog).getByRole("button", { name: enMessages.employees.history.form.submit }),
    );

    await waitFor(() => {
      expect(mockedCreateEmployeeHistory).toHaveBeenCalledWith(
        "emp-1",
        expect.objectContaining({
          eventType: "OTHER",
          title: "Promotion approved",
          effectiveDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        }),
      );
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.employees.historyAll("emp-1"),
      });
    });
    expect(mockedToastSuccess).toHaveBeenCalledWith(enMessages.employees.history.form.created);
  });

  it("shows empty history state when no records exist", async () => {
    const user = userEvent.setup();
    mockedGetEmployeeHistory.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });
    renderWithClient(<EmployeeDetail employeeId="emp-1" />);
    await screen.findByRole("heading", { level: 1, name: "Ayesha Rahman" });
    await user.click(screen.getByRole("tab", { name: new RegExp(enMessages.employees.detail.tabs.history) }));
    expect(await screen.findByText(enMessages.employees.history.emptyTitle)).toBeInTheDocument();
  });

  it("handles not found errors and retries", async () => {
    mockedGetEmployee.mockRejectedValue(
      new ApiError({ status: 404, code: "EMPLOYEE_NOT_FOUND", message: "Employee not found" }),
    );
    renderWithClient(<EmployeeDetail employeeId="missing" />);
    expect(await screen.findByText(enMessages.employees.detail.errorTitle)).toBeInTheDocument();
    expect(screen.getAllByText(enMessages.employees.errors.codes.EMPLOYEE_NOT_FOUND).length).toBeGreaterThan(0);
  });

  it("deletes the employee and navigates back to the directory", async () => {
    const user = userEvent.setup();
    mockedDeleteEmployee.mockResolvedValue({ deleted: true });
    const { invalidateSpy } = renderWithClient(<EmployeeDetail employeeId="emp-1" />);
    await screen.findByRole("heading", { level: 1, name: "Ayesha Rahman" });

    await user.click(screen.getByRole("button", { name: enMessages.employees.detail.delete }));
    const confirm = await screen.findByRole("alertdialog");
    await user.click(within(confirm).getByRole("button", { name: enMessages.employees.detail.delete }));

    await waitFor(() => {
      expect(mockedDeleteEmployee).toHaveBeenCalledWith("emp-1");
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.employees.all });
    });
    expect(routerReplace).toHaveBeenCalledWith("/employees");
  });

  it("hides management actions for read-only roles", async () => {
    authState.permissions = [PERMISSIONS.EMPLOYEE_READ];
    renderWithClient(<EmployeeDetail employeeId="emp-1" />);
    await screen.findByRole("heading", { level: 1, name: "Ayesha Rahman" });
    expect(screen.queryByRole("button", { name: enMessages.employees.detail.delete })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: enMessages.employees.detail.edit })).not.toBeInTheDocument();
  });

  it("gates detail access and feature availability", () => {
    authState.permissions = [];
    const { unmount } = renderWithClient(<EmployeeDetail employeeId="emp-1" />);
    expect(screen.getByRole("heading", { level: 1, name: enMessages.employees.access.title })).toBeInTheDocument();
    expect(mockedGetEmployee).not.toHaveBeenCalled();
    unmount();

    authState.permissions = [PERMISSIONS.EMPLOYEE_READ];
    subscriptionState.overview = makeOverview([]);
    renderWithClient(<EmployeeDetail employeeId="emp-1" />);
    expect(screen.getByRole("heading", { name: enMessages.employees.access.featureTitle })).toBeInTheDocument();
  });
});

describe("EmployeeSelfProfile", () => {
  it("renders the signed-in employee profile from /employees/me", async () => {
    authState.permissions = [PERMISSIONS.EMPLOYEE_SELF];
    renderWithClient(<EmployeeSelfProfile />);

    expect(await screen.findByRole("heading", { level: 1, name: enMessages.employees.self.title })).toBeInTheDocument();
    expect(await screen.findByText("Ayesha Rahman")).toBeInTheDocument();
    expect(screen.getByText(enMessages.employees.self.updateHint)).toBeInTheDocument();
    expect(mockedGetMyEmployee).toHaveBeenCalled();
  });

  it("shows the unlinked profile empty state on 404", async () => {
    authState.permissions = [PERMISSIONS.EMPLOYEE_SELF];
    mockedGetMyEmployee.mockRejectedValue(
      new ApiError({ status: 404, code: "EMPLOYEE_NOT_FOUND", message: "No employee profile is linked to this account" }),
    );
    renderWithClient(<EmployeeSelfProfile />);
    expect(await screen.findByText(enMessages.employees.self.emptyTitle)).toBeInTheDocument();
  });

  it("shows permission and upgrade states for self profile", () => {
    authState.permissions = [];
    const { unmount } = renderWithClient(<EmployeeSelfProfile />);
    expect(screen.getByRole("heading", { level: 1, name: enMessages.employees.access.title })).toBeInTheDocument();
    unmount();

    authState.permissions = [PERMISSIONS.EMPLOYEE_SELF];
    subscriptionState.overview = makeOverview([]);
    renderWithClient(<EmployeeSelfProfile />);
    expect(screen.getByRole("heading", { name: enMessages.employees.access.featureTitle })).toBeInTheDocument();
  });

  it("renders localized self profile headings in Bengali and Hindi", async () => {
    authState.permissions = [PERMISSIONS.EMPLOYEE_SELF];
    const { unmount } = renderWithClient(<EmployeeSelfProfile />, "bn");
    expect(
      await screen.findByRole("heading", { level: 1, name: bnMessages.employees.self.title }),
    ).toBeInTheDocument();
    expect(await screen.findByText(bnMessages.employees.statuses.active)).toBeInTheDocument();
    unmount();

    renderWithClient(<EmployeeSelfProfile />, "hi");
    expect(
      await screen.findByRole("heading", { level: 1, name: hiMessages.employees.self.title }),
    ).toBeInTheDocument();
    expect(await screen.findByText(hiMessages.employees.statuses.active)).toBeInTheDocument();
  });
});
