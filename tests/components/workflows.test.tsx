import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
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
import { WorkflowsPage } from "@/features/workflows/workflows-page";
import type { Locale } from "@/i18n/routing";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import { ApiError, NetworkError } from "@/lib/api/errors";
import {
  createWorkflow,
  deleteWorkflow,
  getWorkflows,
  updateWorkflow,
} from "@/lib/api/workflows";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { formatDate } from "@/lib/utils/format";
import type { SubscriptionOverview, Workflow } from "@/types/api";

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
      subscriptionState.overview?.features.some(
        (value) => value === feature,
      ) ?? false,
    isLoading: subscriptionState.isLoading,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock("@/lib/api/workflows", () => ({
  getWorkflows: vi.fn(),
  createWorkflow: vi.fn(),
  updateWorkflow: vi.fn(),
  deleteWorkflow: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

const mockedGetWorkflows = vi.mocked(getWorkflows);
const mockedCreateWorkflow = vi.mocked(createWorkflow);
const mockedUpdateWorkflow = vi.mocked(updateWorkflow);
const mockedDeleteWorkflow = vi.mocked(deleteWorkflow);

const ALL_PERMISSIONS = [
  PERMISSIONS.WORKFLOW_READ,
  PERMISSIONS.WORKFLOW_MANAGE,
];

const workflowsFixture: Workflow[] = [
  {
    id: "workflow-1",
    name: "Standard Leave Approval",
    module: "LEAVE",
    steps: [
      { role: "DEPARTMENT_MANAGER", name: "Team lead review" },
      { role: "HR_MANAGER" },
    ],
    isActive: true,
    createdAt: "2025-12-01T00:00:00.000Z",
    updatedAt: "2026-01-10T10:00:00.000Z",
  },
  {
    id: "workflow-2",
    name: "Executive Leave",
    module: "LEAVE",
    steps: [
      { role: "HR_MANAGER", name: "HR review" },
      { role: "COMPANY_ADMIN", name: "Admin approval" },
    ],
    isActive: false,
    createdAt: "2025-12-02T00:00:00.000Z",
    updatedAt: "2026-01-11T10:00:00.000Z",
  },
  {
    id: "workflow-3",
    name: "Direct HR",
    module: "LEAVE",
    steps: [{ role: "HR_MANAGER" }],
    isActive: true,
    createdAt: "2025-12-03T00:00:00.000Z",
    updatedAt: "2026-01-12T10:00:00.000Z",
  },
];

function makeOverview(
  features: SubscriptionOverview["features"],
): SubscriptionOverview {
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

function messagesFor(locale: Locale) {
  return locale === "en"
    ? enMessages
    : locale === "bn"
      ? bnMessages
      : hiMessages;
}

function formatStepsForTest(
  steps: Workflow["steps"],
  locale: Locale,
): string {
  const messages = messagesFor(locale);
  return steps
    .map((step) => {
      const roleLabel = messages.workflows.roles[step.role];
      return step.name
        ? messages.workflows.directory.stepWithName
            .replace("{role}", roleLabel)
            .replace("{name}", step.name)
        : roleLabel;
    })
    .join(" → ");
}

function renderWithClient(ui: ReactNode, locale: Locale = "en") {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  const invalidateSpy = vi.spyOn(client, "invalidateQueries");
  const view = renderWithIntl(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
    undefined,
    locale,
  );
  return { ...view, client, invalidateSpy };
}

function getWorkflowRow(name: string, locale: Locale = "en"): HTMLElement {
  const caption = messagesFor(locale).workflows.directory.caption;
  const table = screen.getByRole("table", { name: caption });
  const cell = within(table).getByText(name);
  const row = cell.closest("tr");
  if (!row) {
    throw new Error(`No table row found for ${name}`);
  }
  return row;
}

beforeEach(() => {
  vi.clearAllMocks();
  mockedGetWorkflows.mockReset();
  mockedCreateWorkflow.mockReset();
  mockedUpdateWorkflow.mockReset();
  mockedDeleteWorkflow.mockReset();
  authState.permissions = [...ALL_PERMISSIONS];
  subscriptionState.overview = makeOverview(["workflows"]);
  subscriptionState.isLoading = false;
  mockedGetWorkflows.mockResolvedValue({
    data: workflowsFixture,
    meta: { page: 1, limit: 10, total: 3, totalPages: 1 },
  });
});

describe("WorkflowsPage", () => {
  it("renders live workflows with ordered steps, module, status, dates and controls", async () => {
    renderWithClient(<WorkflowsPage />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: enMessages.workflows.header.title,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.workflows.header.description),
    ).toBeInTheDocument();

    expect(await screen.findByText("Standard Leave Approval")).toBeInTheDocument();
    expect(screen.getByText("Executive Leave")).toBeInTheDocument();
    expect(screen.getByText("Direct HR")).toBeInTheDocument();

    const standardRow = getWorkflowRow("Standard Leave Approval");
    expect(
      within(standardRow).getByText(
        formatStepsForTest(workflowsFixture[0]!.steps, "en"),
      ),
    ).toBeInTheDocument();
    expect(
      within(standardRow).getByText(enMessages.workflows.modules.LEAVE),
    ).toBeInTheDocument();
    expect(
      within(standardRow).getByText(enMessages.workflows.status.active),
    ).toBeInTheDocument();
    expect(
      within(standardRow).getByText(
        formatDate(workflowsFixture[0]!.updatedAt, "en", {
          year: "numeric",
          month: "short",
          day: "numeric",
        }),
      ),
    ).toBeInTheDocument();
    expect(
      within(standardRow).getByRole("button", {
        name: enMessages.workflows.directory.rowActions.edit.replace(
          "{name}",
          "Standard Leave Approval",
        ),
      }),
    ).toBeInTheDocument();
    expect(
      within(standardRow).getByRole("button", {
        name: enMessages.workflows.directory.rowActions.delete.replace(
          "{name}",
          "Standard Leave Approval",
        ),
      }),
    ).toBeInTheDocument();

    const executiveRow = getWorkflowRow("Executive Leave");
    expect(
      within(executiveRow).getByText(
        formatStepsForTest(workflowsFixture[1]!.steps, "en"),
      ),
    ).toBeInTheDocument();
    expect(
      within(executiveRow).getByText(enMessages.workflows.status.inactive),
    ).toBeInTheDocument();

    const directRow = getWorkflowRow("Direct HR");
    expect(
      within(directRow).getByText(enMessages.workflows.roles.HR_MANAGER),
    ).toBeInTheDocument();

    expect(mockedGetWorkflows).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      sortBy: "createdAt",
      sortOrder: "desc",
    });
  });

  it("searches with debounce and resets to the first page", async () => {
    mockedGetWorkflows.mockResolvedValue({
      data: workflowsFixture.slice(0, 2),
      meta: { page: 1, limit: 10, total: 15, totalPages: 2 },
    });
    renderWithClient(<WorkflowsPage />);
    await screen.findByText("Standard Leave Approval");

    fireEvent.click(
      screen.getByRole("button", {
        name: enMessages.common.pagination.nextPage,
      }),
    );
    await waitFor(() => {
      expect(mockedGetWorkflows).toHaveBeenLastCalledWith({
        page: 2,
        limit: 10,
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    fireEvent.change(
      screen.getByRole("searchbox", {
        name: enMessages.workflows.directory.searchLabel,
      }),
      { target: { value: "  executive  " } },
    );
    await waitFor(() => {
      expect(mockedGetWorkflows).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        search: "executive",
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });
  });

  it("filters by active status and clears filters", async () => {
    const user = userEvent.setup();
    renderWithClient(<WorkflowsPage />);
    await screen.findByText("Standard Leave Approval");

    await user.click(
      screen.getByRole("combobox", {
        name: enMessages.workflows.directory.statusLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.workflows.directory.statusActive,
      }),
    );
    await waitFor(() => {
      expect(mockedGetWorkflows).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        isActive: true,
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getByRole("combobox", {
        name: enMessages.workflows.directory.statusLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.workflows.directory.statusInactive,
      }),
    );
    await waitFor(() => {
      expect(mockedGetWorkflows).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        isActive: false,
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getByRole("button", {
        name: enMessages.workflows.directory.clearFilters,
      }),
    );
    await waitFor(() => {
      expect(
        screen.getByRole("combobox", {
          name: enMessages.workflows.directory.statusLabel,
        }),
      ).toHaveTextContent(enMessages.workflows.directory.statusAll);
    });
  });

  it("shows the no-matches state and clears filters", async () => {
    mockedGetWorkflows.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });
    const user = userEvent.setup();
    renderWithClient(<WorkflowsPage />);
    await screen.findByText(enMessages.workflows.directory.emptyTitle);

    await user.click(
      screen.getByRole("combobox", {
        name: enMessages.workflows.directory.statusLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.workflows.directory.statusActive,
      }),
    );
    expect(
      await screen.findByText(enMessages.workflows.directory.noMatchesTitle),
    ).toBeInTheDocument();

    await user.click(
      screen.getAllByRole("button", {
        name: enMessages.workflows.directory.clearFilters,
      })[0]!,
    );
    expect(
      await screen.findByText(enMessages.workflows.directory.emptyTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("combobox", {
        name: enMessages.workflows.directory.statusLabel,
      }),
    ).toHaveTextContent(enMessages.workflows.directory.statusAll);
  });

  it("sorts and paginates through workflow pages", async () => {
    mockedGetWorkflows.mockResolvedValue({
      data: workflowsFixture.slice(0, 2),
      meta: { page: 1, limit: 10, total: 25, totalPages: 3 },
    });
    const user = userEvent.setup();
    renderWithClient(<WorkflowsPage />);
    await screen.findByText("Standard Leave Approval");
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
      expect(mockedGetWorkflows).toHaveBeenLastCalledWith({
        page: 3,
        limit: 10,
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    mockedGetWorkflows.mockResolvedValue({
      data: workflowsFixture,
      meta: { page: 1, limit: 10, total: 3, totalPages: 1 },
    });
    await user.click(
      screen.getByRole("combobox", {
        name: enMessages.workflows.directory.sortByLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.workflows.directory.sort.updatedAt,
      }),
    );
    await waitFor(() => {
      expect(mockedGetWorkflows).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        sortBy: "updatedAt",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getByRole("combobox", {
        name: enMessages.workflows.directory.sortOrderLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.workflows.directory.order.ascending,
      }),
    );
    await waitFor(() => {
      expect(mockedGetWorkflows).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        sortBy: "updatedAt",
        sortOrder: "asc",
      });
    });

    await user.click(
      screen.getByRole("combobox", {
        name: enMessages.workflows.directory.sortOrderLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.workflows.directory.order.descending,
      }),
    );
    expect(
      screen.getByRole("combobox", {
        name: enMessages.workflows.directory.sortOrderLabel,
      }),
    ).toHaveTextContent(enMessages.workflows.directory.order.descending);

    await user.click(
      screen.getByRole("combobox", {
        name: enMessages.workflows.directory.sortByLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.workflows.directory.sort.name,
      }),
    );
    await waitFor(() => {
      expect(mockedGetWorkflows).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        sortBy: "name",
        sortOrder: "desc",
      });
    });
  });

  it("blocks access without workflow:read permission", () => {
    authState.permissions = [];
    renderWithClient(<WorkflowsPage />);
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: enMessages.workflows.access.title,
      }),
    ).toBeInTheDocument();
    expect(mockedGetWorkflows).not.toHaveBeenCalled();
  });

  it("shows the loading skeleton while subscription is loading", () => {
    subscriptionState.isLoading = true;
    subscriptionState.overview = null;
    renderWithClient(<WorkflowsPage />);
    const status = screen.getByRole("status");
    expect(
      within(status).getByText(enMessages.workflows.loading),
    ).toBeInTheDocument();
    expect(mockedGetWorkflows).not.toHaveBeenCalled();
  });

  it("shows the upgrade state when the plan lacks workflows", () => {
    subscriptionState.overview = makeOverview(["core_hr"]);
    renderWithClient(<WorkflowsPage />);
    expect(
      screen.getByRole("heading", {
        name: enMessages.workflows.access.featureTitle,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.workflows.access.featureDescription),
    ).toBeInTheDocument();
    const links = screen.getAllByRole("link", {
      name: enMessages.workflows.access.featureAction,
    });
    expect(
      links.some(
        (link) => link.getAttribute("href") === "/settings/subscription",
      ),
    ).toBe(true);
    expect(mockedGetWorkflows).not.toHaveBeenCalled();
  });

  it("maps plan and forbidden list errors to upgrade and access states", async () => {
    mockedGetWorkflows.mockRejectedValueOnce(
      new ApiError({
        status: 403,
        code: "FEATURE_NOT_AVAILABLE",
        message: "Feature not available",
      }),
    );
    const featureView = renderWithClient(<WorkflowsPage />);
    expect(
      await screen.findByRole("heading", {
        name: enMessages.workflows.access.featureTitle,
      }),
    ).toBeInTheDocument();
    featureView.unmount();

    mockedGetWorkflows.mockRejectedValueOnce(
      new ApiError({
        status: 403,
        code: "FORBIDDEN",
        message: "Forbidden",
      }),
    );
    renderWithClient(<WorkflowsPage />);
    expect(
      await screen.findByText(enMessages.workflows.access.title),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: enMessages.workflows.access.action,
      }),
    ).toHaveAttribute("href", "/dashboard");
  });

  it("hides management controls without workflow:manage", async () => {
    authState.permissions = [PERMISSIONS.WORKFLOW_READ];
    renderWithClient(<WorkflowsPage />);
    await screen.findByText("Standard Leave Approval");
    expect(
      screen.queryByRole("button", {
        name: enMessages.workflows.directory.add,
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: enMessages.workflows.directory.rowActions.edit.replace(
          "{name}",
          "Standard Leave Approval",
        ),
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: enMessages.workflows.directory.rowActions.delete.replace(
          "{name}",
          "Standard Leave Approval",
        ),
      }),
    ).not.toBeInTheDocument();
  });

  it("shows load errors with localized messages and retries", async () => {
    mockedGetWorkflows.mockRejectedValueOnce(new NetworkError());
    renderWithClient(<WorkflowsPage />);

    expect(
      await screen.findByText(enMessages.workflows.directory.errorTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.workflows.errors.network),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: enMessages.common.retry }),
    );
    expect(
      await screen.findByText("Standard Leave Approval"),
    ).toBeInTheDocument();
  });

  it("shows the empty state when no workflows exist", async () => {
    mockedGetWorkflows.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });
    renderWithClient(<WorkflowsPage />);
    expect(
      await screen.findByText(enMessages.workflows.directory.emptyTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.workflows.directory.emptyDescription),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("button", {
        name: enMessages.workflows.directory.add,
      }).length,
    ).toBeGreaterThan(0);
  });

  it("validates fields, builds ordered steps, creates a workflow and invalidates queries", async () => {
    const user = userEvent.setup();
    const created: Workflow = {
      id: "workflow-4",
      name: "Field Leave Approval",
      module: "LEAVE",
      steps: [
        { role: "COMPANY_ADMIN", name: "Executive sign-off" },
        { role: "DEPARTMENT_MANAGER", name: "Manager review" },
      ],
      isActive: true,
      createdAt: "2026-02-01T00:00:00.000Z",
      updatedAt: "2026-02-01T00:00:00.000Z",
    };
    mockedCreateWorkflow.mockResolvedValue(created);
    const { invalidateSpy } = renderWithClient(<WorkflowsPage />);
    await screen.findByText("Standard Leave Approval");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.workflows.directory.add,
      }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", {
        name: enMessages.workflows.form.createTitle,
      }),
    ).toBeInTheDocument();

    const nameInput = within(dialog).getByLabelText(
      new RegExp(enMessages.workflows.form.nameLabel),
    );
    const stepName1 = within(dialog).getByLabelText(
      enMessages.workflows.form.stepNameLabel.replace("{index}", "1"),
    );

    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.workflows.form.submitCreate,
      }),
    );
    expect(
      await within(dialog).findByText(
        enMessages.workflows.form.validation.nameRequired,
      ),
    ).toBeInTheDocument();
    expect(mockedCreateWorkflow).not.toHaveBeenCalled();

    fireEvent.change(nameInput, {
      target: { value: "  Field Leave Approval  " },
    });
    fireEvent.change(stepName1, {
      target: { value: "S".repeat(81) },
    });
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.workflows.form.submitCreate,
      }),
    );
    expect(
      await within(dialog).findByText(
        enMessages.workflows.form.validation.stepNameTooLong.replace(
          "{max}",
          "80",
        ),
      ),
    ).toBeInTheDocument();
    expect(mockedCreateWorkflow).not.toHaveBeenCalled();

    fireEvent.change(stepName1, { target: { value: "  Manager review  " } });
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.workflows.form.addStep,
      }),
    );
    await user.click(
      within(dialog).getByRole("combobox", {
        name: enMessages.workflows.form.roleLabelForStep.replace(
          "{index}",
          "2",
        ),
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.workflows.roles.COMPANY_ADMIN,
      }),
    );
    fireEvent.change(
      within(dialog).getByLabelText(
        enMessages.workflows.form.stepNameLabel.replace("{index}", "2"),
      ),
      { target: { value: "  Executive sign-off  " } },
    );
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.workflows.form.moveUp.replace("{index}", "2"),
      }),
    );
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.workflows.form.submitCreate,
      }),
    );

    await waitFor(() => {
      expect(mockedCreateWorkflow).toHaveBeenCalledWith({
        name: "Field Leave Approval",
        module: "LEAVE",
        steps: [
          { role: "COMPANY_ADMIN", name: "Executive sign-off" },
          { role: "DEPARTMENT_MANAGER", name: "Manager review" },
        ],
        isActive: true,
      });
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.workflows.all,
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.workflows.detail("workflow-4"),
      });
    });
    expect(toastSuccess).toHaveBeenCalledWith(
      enMessages.workflows.form.created,
    );
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("enforces the five-step builder limit and allows removing steps", async () => {
    const user = userEvent.setup();
    renderWithClient(<WorkflowsPage />);
    await screen.findByText("Standard Leave Approval");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.workflows.directory.add,
      }),
    );
    const dialog = await screen.findByRole("dialog");
    for (let index = 0; index < 4; index += 1) {
      await user.click(
        within(dialog).getByRole("button", {
          name: enMessages.workflows.form.addStep,
        }),
      );
    }
    expect(
      within(dialog).getByText(
        enMessages.workflows.form.maxStepsReached.replace("{max}", "5"),
      ),
    ).toBeInTheDocument();
    expect(
      within(dialog).queryByRole("button", {
        name: enMessages.workflows.form.addStep,
      }),
    ).not.toBeInTheDocument();

    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.workflows.form.removeStep.replace("{index}", "5"),
      }),
    );
    expect(
      within(dialog).getByRole("button", {
        name: enMessages.workflows.form.addStep,
      }),
    ).toBeInTheDocument();
  });

  it("surfaces workflow name conflicts inside the form", async () => {
    const user = userEvent.setup();
    mockedCreateWorkflow.mockRejectedValue(
      new ApiError({
        status: 409,
        code: "WORKFLOW_NAME_TAKEN",
        message: "Workflow name already exists",
      }),
    );
    renderWithClient(<WorkflowsPage />);
    await screen.findByText("Standard Leave Approval");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.workflows.directory.add,
      }),
    );
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(
      within(dialog).getByLabelText(
        new RegExp(enMessages.workflows.form.nameLabel),
      ),
      { target: { value: "Standard Leave Approval" } },
    );
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.workflows.form.submitCreate,
      }),
    );

    expect(
      await within(dialog).findByText(enMessages.workflows.form.saveErrorTitle),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        enMessages.workflows.errors.codes.WORKFLOW_NAME_TAKEN,
      ),
    ).toBeInTheDocument();
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("loads a workflow for editing, updates active status and omits module", async () => {
    const user = userEvent.setup();
    const updated: Workflow = {
      ...workflowsFixture[1]!,
      name: "Executive Approvals",
      isActive: true,
      updatedAt: "2026-02-02T00:00:00.000Z",
    };
    mockedUpdateWorkflow.mockResolvedValue(updated);
    const { invalidateSpy } = renderWithClient(<WorkflowsPage />);
    await screen.findByText("Executive Leave");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.workflows.directory.rowActions.edit.replace(
          "{name}",
          "Executive Leave",
        ),
      }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", {
        name: enMessages.workflows.form.editTitle,
      }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        enMessages.workflows.form.editDescription.replace(
          "{name}",
          "Executive Leave",
        ),
      ),
    ).toBeInTheDocument();

    const nameInput = within(dialog).getByLabelText(
      new RegExp(enMessages.workflows.form.nameLabel),
    );
    expect(nameInput).toHaveValue("Executive Leave");
    expect(
      within(dialog).getByLabelText(
        enMessages.workflows.form.stepNameLabel.replace("{index}", "1"),
      ),
    ).toHaveValue("HR review");
    expect(
      within(dialog).getByLabelText(
        enMessages.workflows.form.stepNameLabel.replace("{index}", "2"),
      ),
    ).toHaveValue("Admin approval");
    expect(
      within(dialog).getByRole("combobox", {
        name: enMessages.workflows.form.roleLabelForStep.replace(
          "{index}",
          "1",
        ),
      }),
    ).toHaveTextContent(enMessages.workflows.roles.HR_MANAGER);

    const activeSwitch = within(dialog).getByRole("switch", {
      name: enMessages.workflows.form.isActiveLabel,
    });
    expect(activeSwitch).toHaveAttribute("aria-checked", "false");
    await user.click(activeSwitch);
    expect(activeSwitch).toHaveAttribute("aria-checked", "true");

    fireEvent.change(nameInput, {
      target: { value: "  Executive Approvals  " },
    });
    fireEvent.change(
      within(dialog).getByLabelText(
        enMessages.workflows.form.stepNameLabel.replace("{index}", "2"),
      ),
      { target: { value: "   " } },
    );
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.workflows.form.submitEdit,
      }),
    );

    await waitFor(() => {
      expect(mockedUpdateWorkflow).toHaveBeenCalledTimes(1);
    });
    const [id, payload] = mockedUpdateWorkflow.mock.calls[0]!;
    expect(id).toBe("workflow-2");
    expect(payload).toEqual({
      name: "Executive Approvals",
      steps: [
        { role: "HR_MANAGER", name: "HR review" },
        { role: "COMPANY_ADMIN" },
      ],
      isActive: true,
    });
    expect(payload).not.toHaveProperty("module");
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.workflows.all,
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.workflows.detail("workflow-2"),
      });
    });
    expect(toastSuccess).toHaveBeenCalledWith(
      enMessages.workflows.form.updated,
    );
  });

  it("confirms and deletes a workflow", async () => {
    const user = userEvent.setup();
    mockedDeleteWorkflow.mockResolvedValue({ deleted: true });
    const { invalidateSpy } = renderWithClient(<WorkflowsPage />);
    await screen.findByText("Standard Leave Approval");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.workflows.directory.rowActions.delete.replace(
          "{name}",
          "Standard Leave Approval",
        ),
      }),
    );
    const confirm = await screen.findByRole("alertdialog");
    expect(
      within(confirm).getByText(
        enMessages.workflows.delete.title.replace(
          "{name}",
          "Standard Leave Approval",
        ),
      ),
    ).toBeInTheDocument();

    await user.click(
      within(confirm).getByRole("button", {
        name: enMessages.workflows.delete.confirm,
      }),
    );
    await waitFor(() => {
      expect(mockedDeleteWorkflow).toHaveBeenCalledWith("workflow-1");
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.workflows.all,
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.workflows.detail("workflow-1"),
      });
    });
    expect(toastSuccess).toHaveBeenCalledWith(
      enMessages.workflows.delete.deleted,
    );
    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });
  });

  it("keeps the delete dialog open and shows conflict count when workflow is in use", async () => {
    const user = userEvent.setup();
    mockedDeleteWorkflow.mockRejectedValue(
      new ApiError({
        status: 409,
        code: "WORKFLOW_IN_USE",
        message: "Workflow is in use",
        errors: { requestCount: 5 },
      }),
    );
    renderWithClient(<WorkflowsPage />);
    await screen.findByText("Standard Leave Approval");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.workflows.directory.rowActions.delete.replace(
          "{name}",
          "Standard Leave Approval",
        ),
      }),
    );
    const confirm = await screen.findByRole("alertdialog");
    await user.click(
      within(confirm).getByRole("button", {
        name: enMessages.workflows.delete.confirm,
      }),
    );

    const message = enMessages.workflows.errors.workflowInUse.replace(
      "{count}",
      "5",
    );
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.workflows.delete.conflictTitle),
    ).toBeInTheDocument();
    expect(toastError).toHaveBeenCalledWith(message);
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("localizes the directory and create form in Bengali and Hindi", async () => {
    const bn = renderWithClient(<WorkflowsPage />, "bn");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: bnMessages.workflows.header.title,
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Standard Leave Approval")).toBeInTheDocument();
    const bnRow = getWorkflowRow("Standard Leave Approval", "bn");
    expect(
      within(bnRow).getByText(
        formatStepsForTest(workflowsFixture[0]!.steps, "bn"),
      ),
    ).toBeInTheDocument();
    expect(
      within(bnRow).getByText(bnMessages.workflows.status.active),
    ).toBeInTheDocument();
    expect(
      within(bnRow).getByText(bnMessages.workflows.modules.LEAVE),
    ).toBeInTheDocument();
    expect(
      within(bnRow).getByRole("button", {
        name: bnMessages.workflows.directory.rowActions.edit.replace(
          "{name}",
          "Standard Leave Approval",
        ),
      }),
    ).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(
      screen.getByRole("button", {
        name: bnMessages.workflows.directory.add,
      }),
    );
    const bnDialog = await screen.findByRole("dialog");
    expect(
      within(bnDialog).getByRole("heading", {
        name: bnMessages.workflows.form.createTitle,
      }),
    ).toBeInTheDocument();
    bn.unmount();

    const hi = renderWithClient(<WorkflowsPage />, "hi");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: hiMessages.workflows.header.title,
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Executive Leave")).toBeInTheDocument();
    const hiRow = getWorkflowRow("Executive Leave", "hi");
    expect(
      within(hiRow).getByText(
        formatStepsForTest(workflowsFixture[1]!.steps, "hi"),
      ),
    ).toBeInTheDocument();
    expect(
      within(hiRow).getByText(hiMessages.workflows.status.inactive),
    ).toBeInTheDocument();
    expect(
      within(hiRow).getByRole("button", {
        name: hiMessages.workflows.directory.rowActions.delete.replace(
          "{name}",
          "Executive Leave",
        ),
      }),
    ).toBeInTheDocument();
    hi.unmount();
  });
});
