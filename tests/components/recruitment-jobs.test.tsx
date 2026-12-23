import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { configure, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render";
import { RecruitmentJobsDirectory } from "@/features/recruitment/jobs/recruitment-jobs-directory";
import type { Locale } from "@/i18n/routing";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import { getDepartments, getDesignations } from "@/lib/api/departments";
import { ApiError, NetworkError } from "@/lib/api/errors";
import {
  createJobOpening,
  deleteJobOpening,
  getJobFunnel,
  getJobOpening,
  getJobOpenings,
  updateJobOpening,
} from "@/lib/api/recruitment";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { formatCents, formatDateOnly, formatNumber } from "@/lib/utils/format";
import type {
  Department,
  Designation,
  JobOpening,
  RecruitmentFunnel,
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

vi.mock("@/lib/api/recruitment", () => ({
  getJobOpenings: vi.fn(),
  getJobOpening: vi.fn(),
  getJobFunnel: vi.fn(),
  createJobOpening: vi.fn(),
  updateJobOpening: vi.fn(),
  deleteJobOpening: vi.fn(),
}));

vi.mock("@/lib/api/departments", () => ({
  getDepartments: vi.fn(),
  getDesignations: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

const mockedGetJobOpenings = vi.mocked(getJobOpenings);
const mockedGetJobOpening = vi.mocked(getJobOpening);
const mockedGetJobFunnel = vi.mocked(getJobFunnel);
const mockedCreateJobOpening = vi.mocked(createJobOpening);
const mockedUpdateJobOpening = vi.mocked(updateJobOpening);
const mockedDeleteJobOpening = vi.mocked(deleteJobOpening);
const mockedGetDepartments = vi.mocked(getDepartments);
const mockedGetDesignations = vi.mocked(getDesignations);

const ALL_PERMISSIONS = [
  PERMISSIONS.RECRUITMENT_READ,
  PERMISSIONS.RECRUITMENT_MANAGE,
  PERMISSIONS.DEPARTMENT_READ,
  PERMISSIONS.DESIGNATION_READ,
];

const departmentsFixture: Department[] = [
  {
    id: "dep-1",
    name: "Engineering",
    description: null,
    managerId: null,
    manager: null,
    employeeCount: 5,
    createdAt: "2024-01-01T00:00:00.000Z",
    updatedAt: "2024-01-01T00:00:00.000Z",
  },
  {
    id: "dep-2",
    name: "Sales",
    description: null,
    managerId: null,
    manager: null,
    employeeCount: 3,
    createdAt: "2024-01-02T00:00:00.000Z",
    updatedAt: "2024-01-02T00:00:00.000Z",
  },
];

const designationsFixture: Designation[] = [
  {
    id: "des-1",
    title: "Senior Engineer",
    description: null,
    level: null,
    employeeCount: 2,
    createdAt: "2024-01-01T00:00:00.000Z",
    updatedAt: "2024-01-01T00:00:00.000Z",
  },
  {
    id: "des-2",
    title: "Product Designer",
    description: null,
    level: null,
    employeeCount: 1,
    createdAt: "2024-01-02T00:00:00.000Z",
    updatedAt: "2024-01-02T00:00:00.000Z",
  },
];

const jobsFixture: JobOpening[] = [
  {
    id: "job-1",
    title: "Senior Backend Engineer",
    departmentId: "dep-1",
    department: { id: "dep-1", name: "Engineering" },
    designationId: "des-1",
    designation: { id: "des-1", title: "Senior Engineer" },
    location: "Remote",
    employmentType: "FULL_TIME",
    description: "Build and scale APIs.",
    requirements: "5+ years TypeScript",
    salaryMinCents: 6000000,
    salaryMaxCents: 9000000,
    currency: "USD",
    vacancies: 2,
    status: "OPEN",
    closingDate: "2026-06-30",
    openedByUserId: "user-1",
    openedBy: { id: "user-1", name: "Sara Admin", email: "sara@example.com" },
    applicantCount: 4,
    createdAt: "2026-01-10T10:00:00.000Z",
    updatedAt: "2026-01-12T10:00:00.000Z",
  },
  {
    id: "job-2",
    title: "Product Designer",
    departmentId: null,
    department: null,
    designationId: null,
    designation: null,
    location: null,
    employmentType: "CONTRACT",
    description: "Design product experiences.",
    requirements: null,
    salaryMinCents: null,
    salaryMaxCents: 5000000,
    currency: "USD",
    vacancies: 1,
    status: "ON_HOLD",
    closingDate: null,
    openedByUserId: null,
    openedBy: null,
    applicantCount: 0,
    createdAt: "2026-01-09T10:00:00.000Z",
    updatedAt: "2026-01-09T10:00:00.000Z",
  },
];

const funnelFixture: RecruitmentFunnel = {
  jobOpeningId: "job-1",
  title: "Senior Backend Engineer",
  status: "OPEN",
  vacancies: 2,
  totalApplicants: 5,
  hiredCount: 1,
  openVacancies: 1,
  stages: {
    APPLIED: 2,
    SCREENING: 1,
    INTERVIEW: 1,
    OFFER: 0,
    HIRED: 1,
    REJECTED: 0,
  },
};

const emptyFunnelFixture: RecruitmentFunnel = {
  jobOpeningId: "job-2",
  title: "Product Designer",
  status: "ON_HOLD",
  vacancies: 1,
  totalApplicants: 0,
  hiredCount: 0,
  openVacancies: 1,
  stages: {
    APPLIED: 0,
    SCREENING: 0,
    INTERVIEW: 0,
    OFFER: 0,
    HIRED: 0,
    REJECTED: 0,
  },
};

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

function getJobRow(title: string, locale: Locale = "en"): HTMLElement {
  const caption =
    locale === "en"
      ? enMessages.recruitment.jobs.caption
      : locale === "bn"
        ? bnMessages.recruitment.jobs.caption
        : hiMessages.recruitment.jobs.caption;
  const table = screen.getByRole("table", { name: caption });
  const cell = within(table).getByText(title);
  const row = cell.closest("tr");
  if (!row) {
    throw new Error(`No table row found for ${title}`);
  }
  return row;
}

function expectLocalizedSalary(row: HTMLElement, marker: string, expected: string) {
  const cell = within(row).getByText((content) => content.includes(marker));
  expect(cell.textContent?.replace(/\s+/g, " ").trim()).toBe(
    expected.replace(/\s+/g, " ").trim(),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mockedGetJobOpenings.mockReset();
  mockedGetJobOpening.mockReset();
  mockedGetJobFunnel.mockReset();
  mockedCreateJobOpening.mockReset();
  mockedUpdateJobOpening.mockReset();
  mockedDeleteJobOpening.mockReset();
  mockedGetDepartments.mockReset();
  mockedGetDesignations.mockReset();
  toastSuccess.mockReset();
  toastError.mockReset();

  authState.permissions = [...ALL_PERMISSIONS];
  subscriptionState.overview = makeOverview(["recruitment", "core_hr"]);
  subscriptionState.isLoading = false;

  mockedGetJobOpenings.mockResolvedValue({
    data: jobsFixture,
    meta: { page: 1, limit: 10, total: jobsFixture.length, totalPages: 1 },
  });
  mockedGetJobOpening.mockResolvedValue(jobsFixture[0]!);
  mockedGetJobFunnel.mockResolvedValue(funnelFixture);
  mockedCreateJobOpening.mockResolvedValue(jobsFixture[0]!);
  mockedUpdateJobOpening.mockResolvedValue(jobsFixture[0]!);
  mockedDeleteJobOpening.mockResolvedValue({ deleted: true });
  mockedGetDepartments.mockResolvedValue({
    data: departmentsFixture,
    meta: { page: 1, limit: 100, total: departmentsFixture.length, totalPages: 1 },
  });
  mockedGetDesignations.mockResolvedValue({
    data: designationsFixture,
    meta: { page: 1, limit: 100, total: designationsFixture.length, totalPages: 1 },
  });
});

describe("RecruitmentJobsDirectory", () => {
  it("renders live job openings with role, salary, dates and row actions", async () => {
    renderWithClient(<RecruitmentJobsDirectory />);

    expect(
      screen.getByRole("heading", { level: 1, name: enMessages.recruitment.header.title }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Senior Backend Engineer")).toBeInTheDocument();
    expect(screen.getByText("Product Designer")).toBeInTheDocument();

    const backendRow = getJobRow("Senior Backend Engineer");
    expect(within(backendRow).getByText("Engineering")).toBeInTheDocument();
    expect(
      within(backendRow).getByText(enMessages.recruitment.employmentTypes.fullTime),
    ).toBeInTheDocument();
    expect(
      within(backendRow).getByText(enMessages.recruitment.statuses.open),
    ).toBeInTheDocument();
    expect(within(backendRow).getByText(formatNumber(2, "en"))).toBeInTheDocument();
    expect(within(backendRow).getByText(formatNumber(4, "en"))).toBeInTheDocument();
    expect(
      within(backendRow).getByText(formatDateOnly("2026-06-30", "en")),
    ).toBeInTheDocument();
    expect(
      within(backendRow).getByText(
        enMessages.recruitment.salaryRange.range
          .replace("{min}", formatCents(6000000, "USD", "en"))
          .replace("{max}", formatCents(9000000, "USD", "en")),
      ),
    ).toBeInTheDocument();
    expect(
      within(backendRow).getByRole("button", {
        name: enMessages.recruitment.jobs.rowActions.view.replace(
          "{title}",
          "Senior Backend Engineer",
        ),
      }),
    ).toBeInTheDocument();
    expect(
      within(backendRow).getByRole("button", {
        name: enMessages.recruitment.jobs.rowActions.edit.replace(
          "{title}",
          "Senior Backend Engineer",
        ),
      }),
    ).toBeInTheDocument();
    expect(
      within(backendRow).getByRole("button", {
        name: enMessages.recruitment.jobs.rowActions.delete.replace(
          "{title}",
          "Senior Backend Engineer",
        ),
      }),
    ).toBeInTheDocument();

    const designerRow = getJobRow("Product Designer");
    expect(
      within(designerRow).getAllByText(enMessages.recruitment.placeholders.notSet).length,
    ).toBeGreaterThanOrEqual(2);
    expect(
      within(designerRow).getByText(enMessages.recruitment.employmentTypes.contract),
    ).toBeInTheDocument();
    expect(
      within(designerRow).getByText(enMessages.recruitment.statuses.onHold),
    ).toBeInTheDocument();
    expect(
      within(designerRow).getByText(
        enMessages.recruitment.salaryRange.to.replace(
          "{max}",
          formatCents(5000000, "USD", "en"),
        ),
      ),
    ).toBeInTheDocument();

    expect(mockedGetJobOpenings).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      sortBy: "createdAt",
      sortOrder: "desc",
    });
    expect(mockedGetDepartments).toHaveBeenCalledWith({
      page: 1,
      limit: 100,
      sortBy: "name",
      sortOrder: "asc",
    });
    expect(mockedGetDesignations).toHaveBeenCalledWith({
      page: 1,
      limit: 100,
      sortBy: "title",
      sortOrder: "asc",
    });
  });

  it("searches, filters, sorts, paginates and clears filters", async () => {
    const user = userEvent.setup();
    mockedGetJobOpenings.mockResolvedValue({
      data: jobsFixture,
      meta: { page: 1, limit: 10, total: 24, totalPages: 3 },
    });
    renderWithClient(<RecruitmentJobsDirectory />);
    await screen.findByText("Senior Backend Engineer");

    await user.click(screen.getByRole("button", { name: enMessages.common.pagination.nextPage }));
    await waitFor(() => {
      expect(mockedGetJobOpenings).toHaveBeenLastCalledWith({
        page: 2,
        limit: 10,
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    fireEvent.change(
      screen.getByRole("searchbox", { name: enMessages.recruitment.jobs.searchLabel }),
      { target: { value: "  engineer  " } },
    );
    await waitFor(() => {
      expect(mockedGetJobOpenings).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        search: "engineer",
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getByRole("combobox", { name: enMessages.recruitment.jobs.departmentLabel }),
    );
    await user.click(await screen.findByRole("option", { name: "Engineering" }));
    await waitFor(() => {
      expect(mockedGetJobOpenings).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        search: "engineer",
        departmentId: "dep-1",
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getByRole("combobox", { name: enMessages.recruitment.jobs.designationLabel }),
    );
    await user.click(await screen.findByRole("option", { name: "Senior Engineer" }));
    await waitFor(() => {
      expect(mockedGetJobOpenings).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        search: "engineer",
        departmentId: "dep-1",
        designationId: "des-1",
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getByRole("combobox", { name: enMessages.recruitment.jobs.statusLabel }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.recruitment.statuses.open,
      }),
    );
    await waitFor(() => {
      expect(mockedGetJobOpenings).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        search: "engineer",
        departmentId: "dep-1",
        designationId: "des-1",
        status: "OPEN",
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getByRole("combobox", {
        name: enMessages.recruitment.jobs.employmentTypeLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.recruitment.employmentTypes.contract,
      }),
    );
    await waitFor(() => {
      expect(mockedGetJobOpenings).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        search: "engineer",
        departmentId: "dep-1",
        designationId: "des-1",
        status: "OPEN",
        employmentType: "CONTRACT",
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getByRole("combobox", { name: enMessages.recruitment.jobs.sortByLabel }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.recruitment.jobs.sort.closingDate,
      }),
    );
    await waitFor(() => {
      expect(mockedGetJobOpenings).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        search: "engineer",
        departmentId: "dep-1",
        designationId: "des-1",
        status: "OPEN",
        employmentType: "CONTRACT",
        sortBy: "closingDate",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getByRole("combobox", { name: enMessages.recruitment.jobs.sortOrderLabel }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.recruitment.jobs.order.ascending,
      }),
    );
    await waitFor(() => {
      expect(mockedGetJobOpenings).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        search: "engineer",
        departmentId: "dep-1",
        designationId: "des-1",
        status: "OPEN",
        employmentType: "CONTRACT",
        sortBy: "closingDate",
        sortOrder: "asc",
      });
    });

    await user.click(
      screen.getByRole("button", { name: enMessages.recruitment.jobs.clearFilters }),
    );
    await waitFor(() => {
      expect(mockedGetJobOpenings).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        sortBy: "closingDate",
        sortOrder: "asc",
      });
    });
    expect(
      screen.getByRole("combobox", { name: enMessages.recruitment.jobs.statusLabel }),
    ).toHaveTextContent(enMessages.recruitment.jobs.allStatuses);
    expect(
      screen.getByRole("combobox", { name: enMessages.recruitment.jobs.departmentLabel }),
    ).toHaveTextContent(enMessages.recruitment.jobs.allDepartments);
  });

  it("maps permission, subscription, plan and forbidden errors to gated states", async () => {
    authState.permissions = [];
    const noAccess = renderWithClient(<RecruitmentJobsDirectory />);
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: enMessages.recruitment.access.title,
      }),
    ).toBeInTheDocument();
    expect(mockedGetJobOpenings).not.toHaveBeenCalled();
    noAccess.unmount();

    authState.permissions = [...ALL_PERMISSIONS];
    subscriptionState.overview = null;
    subscriptionState.isLoading = true;
    const loading = renderWithClient(<RecruitmentJobsDirectory />);
    expect(screen.getByText(enMessages.recruitment.loading)).toBeInTheDocument();
    expect(mockedGetJobOpenings).not.toHaveBeenCalled();
    loading.unmount();

    subscriptionState.overview = makeOverview(["core_hr"]);
    subscriptionState.isLoading = false;
    const noFeature = renderWithClient(<RecruitmentJobsDirectory />);
    expect(
      screen.getByRole("heading", { name: enMessages.recruitment.access.featureTitle }),
    ).toBeInTheDocument();
    expect(mockedGetJobOpenings).not.toHaveBeenCalled();
    expect(
      screen
        .getAllByRole("link", { name: enMessages.recruitment.access.featureAction })
        .some((link) => link.getAttribute("href") === "/settings/subscription"),
    ).toBe(true);
    noFeature.unmount();

    subscriptionState.overview = makeOverview(["recruitment", "core_hr"]);
    mockedGetJobOpenings.mockRejectedValueOnce(
      new ApiError({
        status: 403,
        code: "FEATURE_NOT_AVAILABLE",
        message: "Feature not available",
      }),
    );
    const planError = renderWithClient(<RecruitmentJobsDirectory />);
    expect(
      await screen.findByRole("heading", {
        name: enMessages.recruitment.access.featureTitle,
      }),
    ).toBeInTheDocument();
    planError.unmount();

    mockedGetJobOpenings.mockRejectedValueOnce(
      new ApiError({ status: 403, code: "FORBIDDEN", message: "Forbidden" }),
    );
    renderWithClient(<RecruitmentJobsDirectory />);
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: enMessages.recruitment.access.title,
      }),
    ).toBeInTheDocument();
  });

  it("hides create, edit and delete controls without recruitment:manage", async () => {
    const user = userEvent.setup();
    authState.permissions = [PERMISSIONS.RECRUITMENT_READ];
    renderWithClient(<RecruitmentJobsDirectory />);
    await screen.findByText("Senior Backend Engineer");

    expect(
      screen.queryByRole("button", { name: enMessages.recruitment.jobs.add }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: enMessages.recruitment.jobs.rowActions.edit.replace(
          "{title}",
          "Senior Backend Engineer",
        ),
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: enMessages.recruitment.jobs.rowActions.delete.replace(
          "{title}",
          "Senior Backend Engineer",
        ),
      }),
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("button", {
        name: enMessages.recruitment.jobs.rowActions.view.replace(
          "{title}",
          "Senior Backend Engineer",
        ),
      }),
    );
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByRole("heading", { name: "Senior Backend Engineer" });
    expect(
      within(dialog).queryByRole("button", {
        name: enMessages.recruitment.jobs.rowActions.edit.replace(
          "{title}",
          "Senior Backend Engineer",
        ),
      }),
    ).not.toBeInTheDocument();
  });

  it("shows localized load errors with retry and empty or no-match states", async () => {
    const user = userEvent.setup();
    mockedGetJobOpenings.mockRejectedValueOnce(new NetworkError());
    const errorView = renderWithClient(<RecruitmentJobsDirectory />);
    expect(
      await screen.findByText(enMessages.recruitment.jobs.errorTitle),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.recruitment.errors.network)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: enMessages.common.retry }));
    expect(await screen.findByText("Senior Backend Engineer")).toBeInTheDocument();
    errorView.unmount();

    mockedGetJobOpenings.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });
    renderWithClient(<RecruitmentJobsDirectory />);
    expect(
      await screen.findByText(enMessages.recruitment.jobs.emptyTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.recruitment.jobs.emptyDescription),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: enMessages.recruitment.jobs.add }).length,
    ).toBeGreaterThan(0);

    await user.click(
      screen.getByRole("combobox", { name: enMessages.recruitment.jobs.statusLabel }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.recruitment.statuses.open,
      }),
    );
    expect(
      await screen.findByText(enMessages.recruitment.jobs.noMatchesTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.recruitment.jobs.noMatchesDescription),
    ).toBeInTheDocument();

    await user.click(
      screen.getAllByRole("button", { name: enMessages.recruitment.jobs.clearFilters })[0]!,
    );
    expect(
      await screen.findByText(enMessages.recruitment.jobs.emptyTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("combobox", { name: enMessages.recruitment.jobs.statusLabel }),
    ).toHaveTextContent(enMessages.recruitment.jobs.allStatuses);
  });

  it("validates and creates a job opening, mapping salary to cents and invalidating queries", async () => {
    const user = userEvent.setup();
    const created: JobOpening = {
      ...jobsFixture[0]!,
      id: "job-3",
      title: "Platform Engineer",
      location: "Dhaka",
      employmentType: "CONTRACT",
      description: "Build services",
      requirements: "5+ years",
      salaryMinCents: 6000000,
      salaryMaxCents: 9000050,
      vacancies: 3,
      status: "ON_HOLD",
      closingDate: "2026-12-31",
    };
    mockedCreateJobOpening.mockResolvedValue(created);
    const { invalidateSpy } = renderWithClient(<RecruitmentJobsDirectory />);
    await screen.findByText("Senior Backend Engineer");

    await user.click(
      screen.getByRole("button", { name: enMessages.recruitment.jobs.add }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", {
        name: enMessages.recruitment.form.createTitle,
      }),
    ).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.recruitment.form.submitCreate,
      }),
    );
    expect(
      await within(dialog).findByText(enMessages.recruitment.validation.titleRequired),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(enMessages.recruitment.validation.descriptionRequired),
    ).toBeInTheDocument();
    expect(mockedCreateJobOpening).not.toHaveBeenCalled();

    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.recruitment.form.titleLabel)),
      { target: { value: "  Platform Engineer  " } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.recruitment.form.locationLabel)),
      { target: { value: "  Dhaka  " } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.recruitment.form.descriptionLabel)),
      { target: { value: "  Build services  " } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(
        new RegExp(enMessages.recruitment.form.requirementsLabel),
      ),
      { target: { value: "  5+ years  " } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(
        new RegExp(enMessages.recruitment.form.salaryMinLabel),
      ),
      { target: { value: "60000" } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(
        new RegExp(enMessages.recruitment.form.salaryMaxLabel),
      ),
      { target: { value: "90000.50" } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.recruitment.form.currencyLabel)),
      { target: { value: "usd" } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.recruitment.form.vacanciesLabel)),
      { target: { value: "3" } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(
        new RegExp(enMessages.recruitment.form.closingDateLabel),
      ),
      { target: { value: "2026-12-31" } },
    );

    await user.click(
      within(dialog).getByRole("combobox", {
        name: enMessages.recruitment.form.departmentLabel,
      }),
    );
    await user.click(await screen.findByRole("option", { name: "Engineering" }));
    await user.click(
      within(dialog).getByRole("combobox", {
        name: enMessages.recruitment.form.designationLabel,
      }),
    );
    await user.click(await screen.findByRole("option", { name: "Senior Engineer" }));
    await user.click(
      within(dialog).getByRole("combobox", {
        name: enMessages.recruitment.form.employmentTypeLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.recruitment.employmentTypes.contract,
      }),
    );
    await user.click(
      within(dialog).getByRole("combobox", {
        name: enMessages.recruitment.form.statusLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.recruitment.statuses.onHold,
      }),
    );

    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.recruitment.form.submitCreate,
      }),
    );

    await waitFor(() => {
      expect(mockedCreateJobOpening).toHaveBeenCalledWith({
        title: "Platform Engineer",
        departmentId: "dep-1",
        designationId: "des-1",
        location: "Dhaka",
        employmentType: "CONTRACT",
        description: "Build services",
        requirements: "5+ years",
        salaryMinCents: 6000000,
        salaryMaxCents: 9000050,
        currency: "USD",
        vacancies: 3,
        status: "ON_HOLD",
        closingDate: "2026-12-31",
      });
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.recruitment.jobsAll,
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.recruitment.applicantsAll,
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.analytics.dashboard,
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.analytics.recruitmentAll,
      });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.recruitment.form.created);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("surfaces create errors inline and keeps the sheet open", async () => {
    const user = userEvent.setup();
    mockedCreateJobOpening.mockRejectedValue(
      new ApiError({
        status: 400,
        code: "DEPARTMENT_NOT_FOUND",
        message: "Selected department was not found",
      }),
    );
    renderWithClient(<RecruitmentJobsDirectory />);
    await screen.findByText("Senior Backend Engineer");

    await user.click(
      screen.getByRole("button", { name: enMessages.recruitment.jobs.add }),
    );
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.recruitment.form.titleLabel)),
      { target: { value: "Backend Engineer" } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.recruitment.form.descriptionLabel)),
      { target: { value: "Build APIs" } },
    );
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.recruitment.form.submitCreate,
      }),
    );

    expect(
      await within(dialog).findByText(enMessages.recruitment.form.saveErrorTitle),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(enMessages.recruitment.errors.codes.DEPARTMENT_NOT_FOUND),
    ).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("loads an existing job for editing and saves changes", async () => {
    const user = userEvent.setup();
    const updated: JobOpening = {
      ...jobsFixture[0]!,
      title: "Lead Backend Engineer",
      salaryMaxCents: 9500000,
      updatedAt: "2026-02-02T00:00:00.000Z",
    };
    mockedUpdateJobOpening.mockResolvedValue(updated);
    const { invalidateSpy } = renderWithClient(<RecruitmentJobsDirectory />);
    await screen.findByText("Senior Backend Engineer");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.recruitment.jobs.rowActions.edit.replace(
          "{title}",
          "Senior Backend Engineer",
        ),
      }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", {
        name: enMessages.recruitment.form.editTitle,
      }),
    ).toBeInTheDocument();
    const titleInput = within(dialog).getByLabelText(
      new RegExp(enMessages.recruitment.form.titleLabel),
    );
    expect(titleInput).toHaveValue("Senior Backend Engineer");
    expect(
      within(dialog).getByLabelText(new RegExp(enMessages.recruitment.form.locationLabel)),
    ).toHaveValue("Remote");
    expect(
      within(dialog).getByLabelText(new RegExp(enMessages.recruitment.form.descriptionLabel)),
    ).toHaveValue("Build and scale APIs.");
    expect(
      within(dialog).getByLabelText(
        new RegExp(enMessages.recruitment.form.salaryMinLabel),
      ),
    ).toHaveValue("60000.00");
    expect(
      within(dialog).getByLabelText(
        new RegExp(enMessages.recruitment.form.salaryMaxLabel),
      ),
    ).toHaveValue("90000.00");
    expect(
      within(dialog).getByLabelText(new RegExp(enMessages.recruitment.form.currencyLabel)),
    ).toHaveValue("USD");
    expect(
      within(dialog).getByLabelText(new RegExp(enMessages.recruitment.form.vacanciesLabel)),
    ).toHaveValue(2);
    expect(
      within(dialog).getByRole("combobox", {
        name: enMessages.recruitment.form.departmentLabel,
      }),
    ).toHaveTextContent("Engineering");

    fireEvent.change(titleInput, { target: { value: "Lead Backend Engineer" } });
    fireEvent.change(
      within(dialog).getByLabelText(
        new RegExp(enMessages.recruitment.form.salaryMaxLabel),
      ),
      { target: { value: "95000" } },
    );
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.recruitment.form.submitEdit,
      }),
    );

    await waitFor(() => {
      expect(mockedUpdateJobOpening).toHaveBeenCalledWith("job-1", {
        title: "Lead Backend Engineer",
        departmentId: "dep-1",
        designationId: "des-1",
        location: "Remote",
        employmentType: "FULL_TIME",
        description: "Build and scale APIs.",
        requirements: "5+ years TypeScript",
        salaryMinCents: 6000000,
        salaryMaxCents: 9500000,
        currency: "USD",
        vacancies: 2,
        status: "OPEN",
        closingDate: "2026-06-30",
      });
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.recruitment.jobsAll,
      });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.recruitment.form.updated);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("confirms and deletes a job opening", async () => {
    const user = userEvent.setup();
    const { invalidateSpy } = renderWithClient(<RecruitmentJobsDirectory />);
    await screen.findByText("Product Designer");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.recruitment.jobs.rowActions.delete.replace(
          "{title}",
          "Product Designer",
        ),
      }),
    );
    const confirm = await screen.findByRole("alertdialog");
    expect(
      within(confirm).getByText(
        enMessages.recruitment.delete.title.replace("{title}", "Product Designer"),
      ),
    ).toBeInTheDocument();
    expect(
      within(confirm).getByText(
        enMessages.recruitment.delete.description.replace("{title}", "Product Designer"),
      ),
    ).toBeInTheDocument();

    await user.click(
      within(confirm).getByRole("button", { name: enMessages.recruitment.delete.confirm }),
    );

    await waitFor(() => {
      expect(mockedDeleteJobOpening).toHaveBeenCalledWith("job-2");
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.recruitment.jobsAll,
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.recruitment.applicantsAll,
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.analytics.dashboard,
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.analytics.recruitmentAll,
      });
    });
    expect(toastSuccess).toHaveBeenCalledWith(enMessages.recruitment.delete.deleted);
  });

  it("keeps the confirm dialog open and localizes job-in-use conflicts", async () => {
    const user = userEvent.setup();
    mockedDeleteJobOpening.mockRejectedValue(
      new ApiError({
        status: 409,
        code: "JOB_OPENING_IN_USE",
        message: "Job opening has applicants",
        errors: { applicantCount: 4 },
      }),
    );
    renderWithClient(<RecruitmentJobsDirectory />);
    await screen.findByText("Senior Backend Engineer");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.recruitment.jobs.rowActions.delete.replace(
          "{title}",
          "Senior Backend Engineer",
        ),
      }),
    );
    const confirm = await screen.findByRole("alertdialog");
    await user.click(
      within(confirm).getByRole("button", { name: enMessages.recruitment.delete.confirm }),
    );

    const message = enMessages.recruitment.errors.jobInUse.replace("{count}", "4");
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.recruitment.delete.conflictTitle),
    ).toBeInTheDocument();
    expect(toastError).toHaveBeenCalledWith(message);
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("opens job details with role information and the accessible hiring funnel", async () => {
    const user = userEvent.setup();
    renderWithClient(<RecruitmentJobsDirectory />);
    await screen.findByText("Senior Backend Engineer");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.recruitment.jobs.rowActions.view.replace(
          "{title}",
          "Senior Backend Engineer",
        ),
      }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      await within(dialog).findByRole("heading", { name: "Senior Backend Engineer" }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(enMessages.recruitment.detail.description),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("Engineering")).toBeInTheDocument();
    expect(within(dialog).getByText("Senior Engineer")).toBeInTheDocument();
    expect(within(dialog).getByText("Remote")).toBeInTheDocument();
    expect(within(dialog).getByText("Sara Admin")).toBeInTheDocument();
    expect(within(dialog).getByText("Build and scale APIs.")).toBeInTheDocument();
    expect(within(dialog).getByText("5+ years TypeScript")).toBeInTheDocument();
    expect(
      within(dialog).getByText(formatDateOnly("2026-06-30", "en")),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        enMessages.recruitment.salaryRange.range
          .replace("{min}", formatCents(6000000, "USD", "en"))
          .replace("{max}", formatCents(9000000, "USD", "en")),
      ),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("button", {
        name: enMessages.recruitment.jobs.rowActions.edit.replace(
          "{title}",
          "Senior Backend Engineer",
        ),
      }),
    ).toBeInTheDocument();

    const summary = enMessages.recruitment.detail.funnelSummary
      .replace("{applicants}", formatNumber(5, "en"))
      .replace("{hired}", formatNumber(1, "en"))
      .replace("{openVacancies}", formatNumber(1, "en"))
      .replace("{vacancies}", formatNumber(2, "en"));
    expect(
      await within(dialog).findByRole("img", { name: summary }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("heading", {
        name: enMessages.recruitment.detail.funnelTitle,
      }),
    ).toBeInTheDocument();
    const table = within(dialog).getByRole("table", {
      name: enMessages.recruitment.detail.funnelCaption,
      hidden: true,
    });
    expect(table).toHaveTextContent(enMessages.recruitment.stages.applied);
    expect(table).toHaveTextContent("2");
    expect(table).toHaveTextContent(enMessages.recruitment.stages.hired);
    expect(mockedGetJobOpening).toHaveBeenCalledWith("job-1");
    expect(mockedGetJobFunnel).toHaveBeenCalledWith("job-1");
  });

  it("shows an empty funnel when the job has no applicants", async () => {
    const user = userEvent.setup();
    mockedGetJobOpening.mockResolvedValue(jobsFixture[1]!);
    mockedGetJobFunnel.mockResolvedValue(emptyFunnelFixture);
    renderWithClient(<RecruitmentJobsDirectory />);
    await screen.findByText("Product Designer");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.recruitment.jobs.rowActions.view.replace(
          "{title}",
          "Product Designer",
        ),
      }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      await within(dialog).findByRole("heading", { name: "Product Designer" }),
    ).toBeInTheDocument();
    expect(
      await within(dialog).findByText(enMessages.recruitment.detail.funnelEmptyTitle),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(enMessages.recruitment.detail.funnelEmptyDescription),
    ).toBeInTheDocument();
    expect(within(dialog).queryByRole("img")).not.toBeInTheDocument();
  });

  it("shows a not-found state when job details are missing", async () => {
    const user = userEvent.setup();
    mockedGetJobOpening.mockRejectedValue(
      new ApiError({
        status: 404,
        code: "JOB_OPENING_NOT_FOUND",
        message: "Job opening not found",
      }),
    );
    renderWithClient(<RecruitmentJobsDirectory />);
    await screen.findByText("Senior Backend Engineer");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.recruitment.jobs.rowActions.view.replace(
          "{title}",
          "Senior Backend Engineer",
        ),
      }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      await within(dialog).findByText(enMessages.recruitment.detail.notFoundTitle),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(enMessages.recruitment.detail.notFoundDescription),
    ).toBeInTheDocument();
  });

  it("localizes the directory and salary ranges in Bengali and Hindi", async () => {
    const bn = renderWithClient(<RecruitmentJobsDirectory />, "bn");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: bnMessages.recruitment.header.title,
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Senior Backend Engineer")).toBeInTheDocument();
    const bnRow = getJobRow("Senior Backend Engineer", "bn");
    expect(
      within(bnRow).getByText(bnMessages.recruitment.statuses.open),
    ).toBeInTheDocument();
    expectLocalizedSalary(
      bnRow,
      "US$",
      bnMessages.recruitment.salaryRange.range
        .replace("{min}", formatCents(6000000, "USD", "bn"))
        .replace("{max}", formatCents(9000000, "USD", "bn")),
    );
    bn.unmount();

    renderWithClient(<RecruitmentJobsDirectory />, "hi");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: hiMessages.recruitment.header.title,
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Senior Backend Engineer")).toBeInTheDocument();
    const hiRow = getJobRow("Senior Backend Engineer", "hi");
    expect(
      within(hiRow).getByText(hiMessages.recruitment.statuses.open),
    ).toBeInTheDocument();
    expectLocalizedSalary(
      hiRow,
      "$",
      hiMessages.recruitment.salaryRange.range
        .replace("{min}", formatCents(6000000, "USD", "hi"))
        .replace("{max}", formatCents(9000000, "USD", "hi")),
    );
  });
});
