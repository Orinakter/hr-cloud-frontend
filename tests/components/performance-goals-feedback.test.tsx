import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { configure, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render";
import { PerformanceGoalsPage } from "@/features/performance/performance-goals-page";
import { PerformanceFeedbackPage } from "@/features/performance/performance-feedback-page";
import type { Locale } from "@/i18n/routing";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import { ApiError, NetworkError } from "@/lib/api/errors";
import {
  createFeedback,
  createGoal,
  deleteFeedback,
  deleteGoal,
  getFeedback,
  getFeedbackList,
  getGoal,
  getGoals,
  getMyFeedback,
  getMyGoals,
  getReviews,
  updateFeedback,
  updateGoal,
  updateGoalProgress,
} from "@/lib/api/performance";
import { getEmployees } from "@/lib/api/employees";
import { getDepartments } from "@/lib/api/departments";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import type {
  Department,
  Employee,
  Feedback,
  Goal,
  PerformanceReview,
  SubscriptionOverview,
} from "@/types/api";

configure({ asyncUtilTimeout: 5000 });

const authState = vi.hoisted(() => ({
  permissions: [] as string[],
  user: null as {
    id: string;
    name: string;
    email: string;
    employeeId: string | null;
  } | null,
}));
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
    user: authState.user,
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

vi.mock("@/lib/api/performance", () => ({
  getGoals: vi.fn(),
  getMyGoals: vi.fn(),
  getGoal: vi.fn(),
  createGoal: vi.fn(),
  updateGoal: vi.fn(),
  deleteGoal: vi.fn(),
  updateGoalProgress: vi.fn(),
  getFeedbackList: vi.fn(),
  getMyFeedback: vi.fn(),
  getFeedback: vi.fn(),
  createFeedback: vi.fn(),
  updateFeedback: vi.fn(),
  deleteFeedback: vi.fn(),
  getReviews: vi.fn(),
}));

vi.mock("@/lib/api/employees", () => ({
  getEmployees: vi.fn(),
}));

vi.mock("@/lib/api/departments", () => ({
  getDepartments: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

const mockedGetGoals = vi.mocked(getGoals);
const mockedGetMyGoals = vi.mocked(getMyGoals);
const mockedGetGoal = vi.mocked(getGoal);
const mockedCreateGoal = vi.mocked(createGoal);
const mockedUpdateGoal = vi.mocked(updateGoal);
const mockedDeleteGoal = vi.mocked(deleteGoal);
const mockedUpdateGoalProgress = vi.mocked(updateGoalProgress);
const mockedGetFeedbackList = vi.mocked(getFeedbackList);
const mockedGetMyFeedback = vi.mocked(getMyFeedback);
const mockedGetFeedback = vi.mocked(getFeedback);
const mockedCreateFeedback = vi.mocked(createFeedback);
const mockedUpdateFeedback = vi.mocked(updateFeedback);
const mockedDeleteFeedback = vi.mocked(deleteFeedback);
const mockedGetReviews = vi.mocked(getReviews);
const mockedGetEmployees = vi.mocked(getEmployees);
const mockedGetDepartments = vi.mocked(getDepartments);

const ALL_PERMISSIONS = [
  PERMISSIONS.PERFORMANCE_READ,
  PERMISSIONS.PERFORMANCE_MANAGE,
  PERMISSIONS.PERFORMANCE_SELF,
  PERMISSIONS.EMPLOYEE_READ,
  PERMISSIONS.DEPARTMENT_READ,
];

function makeEmployeeSummary(
  id: string,
  code: string,
  firstName: string,
  lastName: string,
  departmentId: string | null = "dep-1",
): Goal["employee"] {
  return {
    id,
    employeeCode: code,
    firstName,
    lastName,
    fullName: `${firstName} ${lastName}`,
    departmentId,
    department: departmentId ? { id: departmentId, name: "Engineering" } : null,
  };
}

function makeGoal(id: string, overrides: Partial<Goal> = {}): Goal {
  return {
    id,
    employeeId: "emp-1",
    employee: makeEmployeeSummary("emp-1", "EMP-001", "Ada", "Lovelace"),
    title: "Ship the v2 dashboard",
    description: "Deliver the analytics dashboard",
    dueDate: "2026-06-30",
    status: "IN_PROGRESS",
    progress: 40,
    createdByUserId: "user-1",
    createdBy: { id: "user-1", name: "Grace Hopper", email: "grace@example.com" },
    createdAt: "2026-01-10T10:00:00.000Z",
    updatedAt: "2026-02-10T10:00:00.000Z",
    ...overrides,
  };
}

function makeFeedback(id: string, overrides: Partial<Feedback> = {}): Feedback {
  return {
    id,
    employeeId: "emp-1",
    employee: makeEmployeeSummary("emp-1", "EMP-001", "Ada", "Lovelace"),
    authorUserId: "user-1",
    author: { id: "user-1", name: "Grace Hopper", email: "grace@example.com" },
    reviewId: "rev-1",
    review: { id: "rev-1", cycleName: "2026 H1 Review", status: "SUBMITTED" },
    type: "PRAISE",
    content: "Outstanding ownership of the release.",
    createdAt: "2026-07-02T10:00:00.000Z",
    ...overrides,
  };
}

const goalInProgress = makeGoal("goal-1");
const goalCompleted = makeGoal("goal-2", {
  employeeId: "emp-2",
  employee: makeEmployeeSummary("emp-2", "EMP-002", "Bernard", "Lowe"),
  title: "Refactor onboarding",
  dueDate: null,
  status: "COMPLETED",
  progress: 100,
});
const goalCancelled = makeGoal("goal-3", {
  employeeId: "emp-3",
  employee: makeEmployeeSummary("emp-3", "EMP-003", "Alan", "Turing", null),
  title: "Legacy migration",
  status: "CANCELLED",
  progress: 10,
});
const goalsFixture = [goalInProgress, goalCompleted, goalCancelled];

const feedbackPraise = makeFeedback("fb-1");
const feedbackConstructive = makeFeedback("fb-2", {
  employeeId: "emp-2",
  employee: makeEmployeeSummary("emp-2", "EMP-002", "Bernard", "Lowe"),
  reviewId: null,
  review: null,
  type: "CONSTRUCTIVE",
  content: "Share context earlier in the cycle.",
});
const feedbackGeneral = makeFeedback("fb-3", {
  employeeId: "emp-3",
  employee: makeEmployeeSummary("emp-3", "EMP-003", "Alan", "Turing", null),
  author: { id: "user-2", name: "Katherine Johnson", email: "katherine@example.com" },
  type: "GENERAL",
  content: "Welcome to the team.",
});
const feedbackFixture = [feedbackPraise, feedbackConstructive, feedbackGeneral];

const reviewFixture: PerformanceReview = {
  id: "rev-1",
  employeeId: "emp-1",
  employee: goalInProgress.employee,
  reviewerUserId: "user-1",
  reviewer: { id: "user-1", name: "Grace Hopper", email: "grace@example.com" },
  cycleName: "2026 H1 Review",
  periodStart: "2026-01-01",
  periodEnd: "2026-06-30",
  overallRating: 4,
  status: "SUBMITTED",
  strengths: "Analytical thinking",
  areasForImprovement: "Delegation",
  comments: "Consistent delivery",
  submittedAt: "2026-07-02T10:00:00.000Z",
  completedAt: null,
  feedbackCount: 2,
  createdAt: "2026-01-10T10:00:00.000Z",
  updatedAt: "2026-07-02T10:00:00.000Z",
};

const employeesFixture: Employee[] = [
  {
    id: "emp-1",
    employeeCode: "EMP-001",
    firstName: "Ada",
    lastName: "Lovelace",
    fullName: "Ada Lovelace",
    email: "ada@example.com",
    phone: null,
    dateOfBirth: null,
    gender: null,
    dateOfJoining: "2024-01-01",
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
    userId: "user-1",
    user: null,
    address: null,
    city: null,
    state: null,
    country: null,
    postalCode: null,
    emergencyContactName: null,
    emergencyContactPhone: null,
    createdAt: "2024-01-01T08:00:00.000Z",
    updatedAt: "2024-01-01T08:00:00.000Z",
    deletedAt: null,
  },
  {
    id: "emp-2",
    employeeCode: "EMP-002",
    firstName: "Bernard",
    lastName: "Lowe",
    fullName: "Bernard Lowe",
    email: "bernard@example.com",
    phone: null,
    dateOfBirth: null,
    gender: null,
    dateOfJoining: "2024-02-01",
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
    createdAt: "2024-02-01T08:00:00.000Z",
    updatedAt: "2024-02-01T08:00:00.000Z",
    deletedAt: null,
  },
];

const departmentsFixture: Department[] = [
  {
    id: "dep-1",
    name: "Engineering",
    description: "Product engineering",
    managerId: null,
    manager: null,
    employeeCount: 2,
    createdAt: "2024-01-01T08:00:00.000Z",
    updatedAt: "2024-01-01T08:00:00.000Z",
  },
];

function makeOverview(features: SubscriptionOverview["features"]): SubscriptionOverview {
  return {
    organizationId: "org-1",
    plan: {
      id: "plan-business",
      code: "BUSINESS",
      name: "Business",
      description: "Business plan",
      contactSales: false,
      features,
    },
    subscription: null,
    fallbackToFree: false,
    reason: "DEFAULT_FREE",
    features,
    limits: { maxEmployees: 100, maxStorageMb: 10240, maxAdminSeats: 10 },
    usage: {
      employees: { current: 2, limit: 100, remaining: 98 },
      adminSeats: { current: 1, limit: 10, remaining: 9 },
      storage: {
        usedBytes: 0,
        limitMb: 10240,
        limitBytes: 10_737_418_240,
        remainingBytes: 10_737_418_240,
      },
    },
  };
}

function listResponse<T>(
  data: T[],
  meta?: { page: number; limit: number; total: number; totalPages: number },
) {
  return {
    data,
    meta:
      meta ?? {
        page: 1,
        limit: 10,
        total: data.length,
        totalPages: data.length > 0 ? 1 : 0,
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

function replaceText(template: string, values: Record<string, string>): string {
  return Object.entries(values).reduce(
    (result, [key, value]) => result.replace(`{${key}}`, value),
    template,
  );
}

function getRow(caption: string, text: string): HTMLElement {
  const table = screen.getByRole("table", { name: caption });
  const cell = within(table).getByText(text);
  const row = cell.closest("tr");
  if (!row) {
    throw new Error(`No table row found for ${text}`);
  }
  return row;
}

beforeEach(() => {
  vi.clearAllMocks();
  mockedGetGoals.mockReset();
  mockedGetMyGoals.mockReset();
  mockedGetGoal.mockReset();
  mockedCreateGoal.mockReset();
  mockedUpdateGoal.mockReset();
  mockedDeleteGoal.mockReset();
  mockedUpdateGoalProgress.mockReset();
  mockedGetFeedbackList.mockReset();
  mockedGetMyFeedback.mockReset();
  mockedGetFeedback.mockReset();
  mockedCreateFeedback.mockReset();
  mockedUpdateFeedback.mockReset();
  mockedDeleteFeedback.mockReset();
  mockedGetReviews.mockReset();
  mockedGetEmployees.mockReset();
  mockedGetDepartments.mockReset();
  toastSuccess.mockReset();
  toastError.mockReset();

  authState.permissions = [...ALL_PERMISSIONS];
  authState.user = {
    id: "user-1",
    name: "Grace Hopper",
    email: "grace@example.com",
    employeeId: "emp-1",
  };
  subscriptionState.overview = makeOverview(["performance", "core_hr"]);
  subscriptionState.isLoading = false;

  mockedGetGoals.mockResolvedValue(listResponse(goalsFixture));
  mockedGetMyGoals.mockResolvedValue(listResponse([goalInProgress, goalCompleted]));
  mockedGetGoal.mockResolvedValue(goalInProgress);
  mockedCreateGoal.mockResolvedValue({ ...goalInProgress, id: "goal-new" });
  mockedUpdateGoal.mockResolvedValue({ ...goalInProgress, title: "Ship v2" });
  mockedDeleteGoal.mockResolvedValue({ deleted: true });
  mockedUpdateGoalProgress.mockResolvedValue({
    ...goalInProgress,
    progress: 75,
    status: "IN_PROGRESS",
  });
  mockedGetFeedbackList.mockResolvedValue(listResponse(feedbackFixture));
  mockedGetMyFeedback.mockResolvedValue(listResponse([feedbackPraise, feedbackGeneral]));
  mockedGetFeedback.mockResolvedValue(feedbackPraise);
  mockedCreateFeedback.mockResolvedValue({ ...feedbackPraise, id: "fb-new" });
  mockedUpdateFeedback.mockResolvedValue({
    ...feedbackPraise,
    type: "CONSTRUCTIVE",
    content: "Updated feedback",
  });
  mockedDeleteFeedback.mockResolvedValue({ deleted: true });
  mockedGetReviews.mockResolvedValue(listResponse([reviewFixture]));
  mockedGetEmployees.mockResolvedValue({
    data: employeesFixture,
    meta: { page: 1, limit: 100, total: 2, totalPages: 1 },
  });
  mockedGetDepartments.mockResolvedValue({
    data: departmentsFixture,
    meta: { page: 1, limit: 100, total: 1, totalPages: 1 },
  });
});

describe("PerformanceGoalsPage", () => {
  it("renders access, feature locked and loading states without queries", () => {
    authState.permissions = [];
    const first = renderWithClient(<PerformanceGoalsPage />);
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: enMessages.performance.goals.accessTitle,
      }),
    ).toBeInTheDocument();
    expect(mockedGetGoals).not.toHaveBeenCalled();
    first.unmount();

    authState.permissions = [...ALL_PERMISSIONS];
    subscriptionState.overview = makeOverview(["core_hr"]);
    const second = renderWithClient(<PerformanceGoalsPage />);
    expect(
      screen.getByText(enMessages.performance.access.featureTitle),
    ).toBeInTheDocument();
    expect(mockedGetGoals).not.toHaveBeenCalled();
    second.unmount();

    subscriptionState.overview = null;
    subscriptionState.isLoading = true;
    renderWithClient(<PerformanceGoalsPage />);
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.getByText(enMessages.performance.goals.loading)).toBeInTheDocument();
    expect(mockedGetGoals).not.toHaveBeenCalled();
  });

  it("renders goals, filters, details and hides progress action for cancelled goals", async () => {
    const user = userEvent.setup();
    renderWithClient(<PerformanceGoalsPage />);

    expect(await screen.findByText("Ship the v2 dashboard")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: enMessages.performance.goalsHeader.title,
      }),
    ).toBeInTheDocument();
    expect(mockedGetGoals).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      sortBy: "createdAt",
      sortOrder: "desc",
    });

    const cancelledRow = getRow(enMessages.performance.goals.caption, "Legacy migration");
    expect(
      within(cancelledRow).queryByRole("button", {
        name: replaceText(enMessages.performance.goals.rowActions.updateProgress, {
          name: "Alan Turing",
        }),
      }),
    ).not.toBeInTheDocument();

    await user.click(
      within(getRow(enMessages.performance.goals.caption, "Ship the v2 dashboard")).getByRole(
        "button",
        {
          name: replaceText(enMessages.performance.goals.rowActions.view, {
            name: "Ada Lovelace",
          }),
        },
      ),
    );
    await waitFor(() => expect(mockedGetGoal).toHaveBeenCalledWith("goal-1"));
    expect(await screen.findByText("Goal information")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: enMessages.common.close }));
    await user.click(
      screen.getByRole("combobox", { name: enMessages.performance.goals.statusLabel }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.performance.goalStatuses.completed,
      }),
    );
    await waitFor(() => {
      expect(mockedGetGoals).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        status: "COMPLETED",
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    fireEvent.change(
      screen.getByRole("searchbox", { name: enMessages.performance.goals.searchLabel }),
      { target: { value: "  onboarding  " } },
    );
    await waitFor(() => {
      expect(mockedGetGoals).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        search: "onboarding",
        status: "COMPLETED",
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getByRole("button", { name: enMessages.performance.goals.clearFilters }),
    );
    await waitFor(() => {
      expect(mockedGetGoals).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });
  });

  it("creates a goal, validates required fields and edits with a locked employee", async () => {
    const user = userEvent.setup();
    const { invalidateSpy } = renderWithClient(<PerformanceGoalsPage />);
    await screen.findByText("Ship the v2 dashboard");

    await user.click(
      screen.getByRole("button", { name: enMessages.performance.goals.add }),
    );
    let dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.performance.goalForm.submitCreate,
      }),
    );
    expect(
      await screen.findByText(enMessages.performance.goalValidation.employeeRequired, {
        selector: "p",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.performance.goalValidation.titleRequired, {
        selector: "p",
      }),
    ).toBeInTheDocument();
    expect(mockedCreateGoal).not.toHaveBeenCalled();

    await user.click(
      within(dialog).getByRole("combobox", {
        name: enMessages.performance.goalForm.employeeLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: replaceText(enMessages.performance.goalForm.employeeSelfOption, {
          name: "Ada Lovelace",
        }),
      }),
    );
    await user.type(
      within(dialog).getByLabelText(new RegExp(enMessages.performance.goalForm.titleLabel)),
      "Improve onboarding",
    );
    await user.type(
      within(dialog).getByLabelText(
        new RegExp(enMessages.performance.goalForm.descriptionLabel),
      ),
      "Guide new hires faster",
    );
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.performance.goalForm.dueDateLabel)),
      { target: { value: "2026-09-30" } },
    );
    await user.clear(
      within(dialog).getByLabelText(
        new RegExp(enMessages.performance.goalForm.progressLabel),
      ),
    );
    await user.type(
      within(dialog).getByLabelText(
        new RegExp(enMessages.performance.goalForm.progressLabel),
      ),
      "25",
    );
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.performance.goalForm.submitCreate,
      }),
    );

    await waitFor(() => {
      expect(mockedCreateGoal).toHaveBeenCalledWith({
        employeeId: "emp-1",
        title: "Improve onboarding",
        description: "Guide new hires faster",
        dueDate: "2026-09-30",
        status: "NOT_STARTED",
        progress: 25,
      });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.performance.goalForm.created);
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: queryKeys.performance.goalsAll,
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: queryKeys.performance.goal("goal-new"),
    });

    await user.click(
      within(getRow(enMessages.performance.goals.caption, "Ship the v2 dashboard")).getByRole(
        "button",
        {
          name: replaceText(enMessages.performance.goals.rowActions.edit, {
            name: "Ada Lovelace",
          }),
        },
      ),
    );
    dialog = await screen.findByRole("dialog");
    const employeeInput = within(dialog).getByLabelText(
      new RegExp(enMessages.performance.goalForm.employeeLabel),
    );
    expect(employeeInput).toHaveValue("Ada Lovelace");
    expect(employeeInput).toHaveAttribute("readonly");
    const titleInput = within(dialog).getByLabelText(
      new RegExp(enMessages.performance.goalForm.titleLabel),
    );
    await user.clear(titleInput);
    await user.type(titleInput, "Ship v2");
    await user.click(
      within(dialog).getByRole("button", { name: enMessages.performance.goalForm.submitEdit }),
    );
    await waitFor(() => {
      expect(mockedUpdateGoal).toHaveBeenCalledWith("goal-1", {
        title: "Ship v2",
        description: "Deliver the analytics dashboard",
        dueDate: "2026-06-30",
        status: "IN_PROGRESS",
        progress: 40,
      });
    });
  });

  it("deletes a goal and handles progress updates and conflicts", async () => {
    const user = userEvent.setup();
    const { invalidateSpy } = renderWithClient(<PerformanceGoalsPage />);
    await screen.findByText("Ship the v2 dashboard");

    await user.click(
      within(getRow(enMessages.performance.goals.caption, "Ship the v2 dashboard")).getByRole(
        "button",
        {
          name: replaceText(enMessages.performance.goals.rowActions.updateProgress, {
            name: "Ada Lovelace",
          }),
        },
      ),
    );
    const progressDialog = await screen.findByRole("dialog");
    expect(
      within(progressDialog).getByText(
        replaceText(enMessages.performance.goalProgress.currentProgress, {
          progress: "40%",
        }),
      ),
    ).toBeInTheDocument();
    const progressInput = within(progressDialog).getByLabelText(
      new RegExp(enMessages.performance.goalProgress.progressLabel),
    );
    await user.clear(progressInput);
    await user.type(progressInput, "75");
    await user.click(
      within(progressDialog).getByRole("button", {
        name: enMessages.performance.goalProgress.submit,
      }),
    );
    await waitFor(() => {
      expect(mockedUpdateGoalProgress).toHaveBeenCalledWith("goal-1", { progress: 75 });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.performance.goalProgress.updated);
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: queryKeys.performance.myGoalsAll,
    });

    mockedUpdateGoalProgress.mockRejectedValueOnce(
      new ApiError({
        status: 409,
        code: "PERFORMANCE_GOAL_INVALID_STATE",
        message: "Cancelled goals cannot be updated",
        errors: { status: "CANCELLED" },
      }),
    );
    await user.click(
      within(getRow(enMessages.performance.goals.caption, "Ship the v2 dashboard")).getByRole(
        "button",
        {
          name: replaceText(enMessages.performance.goals.rowActions.updateProgress, {
            name: "Ada Lovelace",
          }),
        },
      ),
    );
    const conflictDialog = await screen.findByRole("dialog");
    await user.click(
      within(conflictDialog).getByRole("button", {
        name: enMessages.performance.goalProgress.submit,
      }),
    );
    expect(
      await screen.findByText(
        enMessages.performance.errors.goalInvalidState.replace(
          "{status}",
          enMessages.performance.goalStatuses.cancelled,
        ),
      ),
    ).toBeInTheDocument();
    await user.click(within(conflictDialog).getByRole("button", { name: enMessages.common.cancel }));

    await user.click(
      within(getRow(enMessages.performance.goals.caption, "Ship the v2 dashboard")).getByRole(
        "button",
        {
          name: replaceText(enMessages.performance.goals.rowActions.delete, {
            name: "Ada Lovelace",
          }),
        },
      ),
    );
    const confirmDialog = await screen.findByRole("alertdialog");
    await user.click(
      within(confirmDialog).getByRole("button", {
        name: enMessages.performance.goalLifecycle.deleteConfirm,
      }),
    );
    await waitFor(() => expect(mockedDeleteGoal).toHaveBeenCalledWith("goal-1"));
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.performance.goalLifecycle.deleted);
  });

  it("renders my goals with filters, profile required state and localized errors", async () => {
    const user = userEvent.setup();
    const view = renderWithClient(<PerformanceGoalsPage />);
    await screen.findByText("Ship the v2 dashboard");

    await user.click(
      screen.getByRole("tab", { name: enMessages.performance.tabs.myGoals }),
    );
    await waitFor(() => {
      expect(mockedGetMyGoals).toHaveBeenCalledWith({ page: 1, limit: 10 });
    });
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: enMessages.performance.myGoalsHeader.title,
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Refactor onboarding")).toBeInTheDocument();

    await user.click(
      screen.getByRole("combobox", { name: enMessages.performance.myGoals.statusLabel }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.performance.goalStatuses.completed,
      }),
    );
    await waitFor(() => {
      expect(mockedGetMyGoals).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        status: "COMPLETED",
      });
    });
    view.unmount();

    authState.permissions = [PERMISSIONS.PERFORMANCE_SELF];
    authState.user = {
      id: "user-1",
      name: "Grace Hopper",
      email: "grace@example.com",
      employeeId: null,
    };
    const profileView = renderWithClient(<PerformanceGoalsPage />);
    expect(
      screen.getByText(enMessages.performance.myGoals.profileRequiredTitle),
    ).toBeInTheDocument();
    expect(mockedGetMyGoals).toHaveBeenCalledTimes(2);
    profileView.unmount();

    authState.permissions = [PERMISSIONS.PERFORMANCE_READ];
    mockedGetGoals.mockRejectedValueOnce(new NetworkError());
    renderWithClient(<PerformanceGoalsPage />);
    expect(
      await screen.findByText(enMessages.performance.goals.errorTitle),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.performance.errors.network)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: enMessages.common.retry })).toBeInTheDocument();
  });

  it("shows the localized Bengali goals empty state", async () => {
    mockedGetGoals.mockResolvedValueOnce(
      listResponse([], { page: 1, limit: 10, total: 0, totalPages: 0 }),
    );
    renderWithClient(<PerformanceGoalsPage />, "bn");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: bnMessages.performance.goalsHeader.title,
      }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(bnMessages.performance.goals.emptyTitle),
    ).toBeInTheDocument();
  });
});

describe("PerformanceFeedbackPage", () => {
  it("renders feedback rows, filters, detail and creates linked feedback", async () => {
    const user = userEvent.setup();
    const { invalidateSpy } = renderWithClient(<PerformanceFeedbackPage />);
    await screen.findByText("Outstanding ownership of the release.");

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: enMessages.performance.feedbackHeader.title,
      }),
    ).toBeInTheDocument();
    expect(mockedGetFeedbackList).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      sortBy: "createdAt",
      sortOrder: "desc",
    });

    await user.click(
      screen.getByRole("combobox", { name: enMessages.performance.feedback.typeLabel }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.performance.feedbackTypes.constructive,
      }),
    );
    await waitFor(() => {
      expect(mockedGetFeedbackList).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        type: "CONSTRUCTIVE",
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });
    await user.click(
      screen.getByRole("button", { name: enMessages.performance.feedback.clearFilters }),
    );
    await waitFor(() => {
      expect(mockedGetFeedbackList).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    await user.click(
      within(getRow(enMessages.performance.feedback.caption, "Ada Lovelace")).getByRole(
        "button",
        {
          name: replaceText(enMessages.performance.feedback.rowActions.view, {
            name: "Ada Lovelace",
          }),
        },
      ),
    );
    await waitFor(() => expect(mockedGetFeedback).toHaveBeenCalledWith("fb-1"));
    expect(await screen.findByText("Feedback information")).toBeInTheDocument();
    expect(
      screen.getAllByText(
        replaceText(enMessages.performance.feedbackDetail.reviewValue, {
          cycle: "2026 H1 Review",
          status: enMessages.performance.statuses.submitted,
        }),
      ).length,
    ).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: enMessages.common.close }));

    await user.click(
      screen.getByRole("button", { name: enMessages.performance.feedback.add }),
    );
    const dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("combobox", {
        name: enMessages.performance.feedbackForm.employeeLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: replaceText(enMessages.performance.feedbackForm.employeeSelfOption, {
          name: "Ada Lovelace",
        }),
      }),
    );
    await waitFor(() => {
      expect(mockedGetReviews).toHaveBeenCalledWith({
        page: 1,
        limit: 100,
        employeeId: "emp-1",
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });
    await user.click(
      within(dialog).getByRole("combobox", {
        name: enMessages.performance.feedbackForm.typeLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.performance.feedbackTypes.praise,
      }),
    );
    await waitFor(() => {
      expect(
        within(dialog).getByRole("combobox", {
          name: enMessages.performance.feedbackForm.reviewLabel,
        }),
      ).not.toBeDisabled();
    });
    await user.click(
      within(dialog).getByRole("combobox", {
        name: enMessages.performance.feedbackForm.reviewLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: `${reviewFixture.cycleName} · ${enMessages.performance.statuses.submitted}`,
      }),
    );
    await user.type(
      within(dialog).getByLabelText(
        new RegExp(enMessages.performance.feedbackForm.contentLabel),
      ),
      "Great release ownership",
    );
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.performance.feedbackForm.submitCreate,
      }),
    );
    await waitFor(() => {
      expect(mockedCreateFeedback).toHaveBeenCalledWith({
        employeeId: "emp-1",
        reviewId: "rev-1",
        type: "PRAISE",
        content: "Great release ownership",
      });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.performance.feedbackForm.created);
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: queryKeys.performance.feedbackAll,
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: queryKeys.performance.feedbackItem("fb-new"),
    });
  });

  it("validates feedback, edits and deletes an entry", async () => {
    const user = userEvent.setup();
    renderWithClient(<PerformanceFeedbackPage />);
    await screen.findByText("Outstanding ownership of the release.");

    await user.click(
      screen.getByRole("button", { name: enMessages.performance.feedback.add }),
    );
    let dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.performance.feedbackForm.submitCreate,
      }),
    );
    expect(
      await screen.findByText(enMessages.performance.feedbackValidation.employeeRequired, {
        selector: "p",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.performance.feedbackValidation.contentRequired, {
        selector: "p",
      }),
    ).toBeInTheDocument();
    expect(mockedCreateFeedback).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: enMessages.common.cancel }));

    await user.click(
      within(getRow(enMessages.performance.feedback.caption, "Ada Lovelace")).getByRole(
        "button",
        {
          name: replaceText(enMessages.performance.feedback.rowActions.edit, {
            name: "Ada Lovelace",
          }),
        },
      ),
    );
    dialog = await screen.findByRole("dialog");
    const employeeInput = within(dialog).getByLabelText(
      new RegExp(enMessages.performance.feedbackForm.employeeLabel),
    );
    expect(employeeInput).toHaveValue("Ada Lovelace");
    expect(employeeInput).toHaveAttribute("readonly");
    const reviewInput = within(dialog).getByLabelText(
      new RegExp(enMessages.performance.feedbackForm.reviewLabel),
    );
    expect(reviewInput).toHaveValue("2026 H1 Review");
    expect(reviewInput).toHaveAttribute("readonly");
    await user.click(
      within(dialog).getByRole("combobox", {
        name: enMessages.performance.feedbackForm.typeLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.performance.feedbackTypes.constructive,
      }),
    );
    const contentInput = within(dialog).getByLabelText(
      new RegExp(enMessages.performance.feedbackForm.contentLabel),
    );
    await user.clear(contentInput);
    await user.type(contentInput, "Updated feedback");
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.performance.feedbackForm.submitEdit,
      }),
    );
    await waitFor(() => {
      expect(mockedUpdateFeedback).toHaveBeenCalledWith("fb-1", {
        type: "CONSTRUCTIVE",
        content: "Updated feedback",
      });
    });

    await user.click(
      within(getRow(enMessages.performance.feedback.caption, "Ada Lovelace")).getByRole(
        "button",
        {
          name: replaceText(enMessages.performance.feedback.rowActions.delete, {
            name: "Ada Lovelace",
          }),
        },
      ),
    );
    const confirmDialog = await screen.findByRole("alertdialog");
    await user.click(
      within(confirmDialog).getByRole("button", {
        name: enMessages.performance.feedbackLifecycle.deleteConfirm,
      }),
    );
    await waitFor(() => expect(mockedDeleteFeedback).toHaveBeenCalledWith("fb-1"));
    expect(toastSuccess).toHaveBeenCalledWith(
      enMessages.performance.feedbackLifecycle.deleted,
    );
  });

  it("renders my feedback, profile required state and localized errors", async () => {
    const user = userEvent.setup();
    const view = renderWithClient(<PerformanceFeedbackPage />);
    await screen.findByText("Outstanding ownership of the release.");

    await user.click(
      screen.getByRole("tab", { name: enMessages.performance.tabs.myFeedback }),
    );
    await waitFor(() => {
      expect(mockedGetMyFeedback).toHaveBeenCalledWith({ page: 1, limit: 10 });
    });
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: enMessages.performance.myFeedbackHeader.title,
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Welcome to the team.")).toBeInTheDocument();

    await user.click(
      screen.getByRole("combobox", { name: enMessages.performance.myFeedback.typeLabel }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.performance.feedbackTypes.praise,
      }),
    );
    await waitFor(() => {
      expect(mockedGetMyFeedback).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        type: "PRAISE",
      });
    });
    view.unmount();

    authState.permissions = [PERMISSIONS.PERFORMANCE_SELF];
    authState.user = {
      id: "user-1",
      name: "Grace Hopper",
      email: "grace@example.com",
      employeeId: null,
    };
    const profileView = renderWithClient(<PerformanceFeedbackPage />);
    expect(
      screen.getByText(enMessages.performance.myFeedback.profileRequiredTitle),
    ).toBeInTheDocument();
    profileView.unmount();

    authState.permissions = [PERMISSIONS.PERFORMANCE_SELF];
    authState.user = {
      id: "user-1",
      name: "Grace Hopper",
      email: "grace@example.com",
      employeeId: "emp-1",
    };
    mockedGetMyFeedback.mockRejectedValueOnce(
      new ApiError({
        status: 403,
        code: "FORBIDDEN",
        message: "Forbidden",
      }),
    );
    const forbiddenView = renderWithClient(<PerformanceFeedbackPage />);
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: enMessages.performance.myFeedbackHeader.title,
      }),
    ).toBeInTheDocument();
    forbiddenView.unmount();

    authState.permissions = [PERMISSIONS.PERFORMANCE_SELF];
    mockedGetMyFeedback.mockRejectedValueOnce(new NetworkError());
    renderWithClient(<PerformanceFeedbackPage />);
    expect(
      await screen.findByText(enMessages.performance.myFeedback.errorTitle),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.performance.errors.network)).toBeInTheDocument();
  });

  it("shows the localized Bengali feedback empty state", async () => {
    mockedGetFeedbackList.mockResolvedValueOnce(
      listResponse([], { page: 1, limit: 10, total: 0, totalPages: 0 }),
    );
    renderWithClient(<PerformanceFeedbackPage />, "bn");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: bnMessages.performance.feedbackHeader.title,
      }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(bnMessages.performance.feedback.emptyTitle),
    ).toBeInTheDocument();
  });
});
