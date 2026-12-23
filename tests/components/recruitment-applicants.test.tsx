import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { configure, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render";
import { RecruitmentApplicantsDirectory } from "@/features/recruitment/applicants/recruitment-applicants-directory";
import type { Locale } from "@/i18n/routing";
import enMessages from "../../messages/en.json";
import bnMessages from "../../messages/bn.json";
import hiMessages from "../../messages/hi.json";
import { ApiError, NetworkError } from "@/lib/api/errors";
import {
  changeApplicantStage,
  createApplicant,
  deleteApplicant,
  getApplicant,
  getApplicants,
  getJobOpenings,
  updateApplicant,
} from "@/lib/api/recruitment";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { queryKeys } from "@/lib/queries/keys";
import { formatDate, formatNumber } from "@/lib/utils/format";
import type {
  Applicant,
  JobOpening,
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
  getApplicants: vi.fn(),
  getApplicant: vi.fn(),
  createApplicant: vi.fn(),
  updateApplicant: vi.fn(),
  deleteApplicant: vi.fn(),
  changeApplicantStage: vi.fn(),
  getJobOpenings: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

const mockedGetApplicants = vi.mocked(getApplicants);
const mockedGetApplicant = vi.mocked(getApplicant);
const mockedCreateApplicant = vi.mocked(createApplicant);
const mockedUpdateApplicant = vi.mocked(updateApplicant);
const mockedDeleteApplicant = vi.mocked(deleteApplicant);
const mockedChangeApplicantStage = vi.mocked(changeApplicantStage);
const mockedGetJobOpenings = vi.mocked(getJobOpenings);

const ALL_PERMISSIONS = [
  PERMISSIONS.RECRUITMENT_READ,
  PERMISSIONS.RECRUITMENT_MANAGE,
];

const baseJob: JobOpening = {
  id: "job-1",
  title: "Senior Backend Engineer",
  departmentId: "dep-1",
  department: { id: "dep-1", name: "Engineering" },
  designationId: null,
  designation: null,
  location: "Remote",
  employmentType: "FULL_TIME",
  description: "Build and scale APIs.",
  requirements: null,
  salaryMinCents: null,
  salaryMaxCents: null,
  currency: "USD",
  vacancies: 2,
  status: "OPEN",
  closingDate: null,
  openedByUserId: null,
  openedBy: null,
  applicantCount: 2,
  createdAt: "2026-01-10T10:00:00.000Z",
  updatedAt: "2026-01-12T10:00:00.000Z",
};

const jobsFixture: JobOpening[] = [
  baseJob,
  {
    ...baseJob,
    id: "job-2",
    title: "Product Designer",
    departmentId: null,
    department: null,
    status: "ON_HOLD",
    applicantCount: 1,
  },
  {
    ...baseJob,
    id: "job-3",
    title: "Closed Role",
    status: "CLOSED",
    applicantCount: 0,
  },
];

const applicantsFixture: Applicant[] = [
  {
    id: "app-1",
    jobOpeningId: "job-1",
    jobOpening: {
      id: "job-1",
      title: "Senior Backend Engineer",
      status: "OPEN",
      departmentId: "dep-1",
      department: { id: "dep-1", name: "Engineering" },
    },
    firstName: "Diana",
    lastName: "Prince",
    fullName: "Diana Prince",
    email: "diana@example.com",
    phone: "+1-555-0120",
    stage: "SCREENING",
    source: "LinkedIn",
    rating: 4,
    notes: "Strong backend background",
    appliedAt: "2026-01-10T08:00:00.000Z",
    hiredAt: null,
    createdAt: "2026-01-15T09:30:00.000Z",
    updatedAt: "2026-01-15T09:30:00.000Z",
  },
  {
    id: "app-2",
    jobOpeningId: "job-2",
    jobOpening: {
      id: "job-2",
      title: "Product Designer",
      status: "ON_HOLD",
      departmentId: null,
      department: null,
    },
    firstName: "Bruce",
    lastName: "Wayne",
    fullName: "Bruce Wayne",
    email: "bruce@example.com",
    phone: null,
    stage: "APPLIED",
    source: null,
    rating: null,
    notes: null,
    appliedAt: "2026-01-08T08:00:00.000Z",
    hiredAt: null,
    createdAt: "2026-01-08T09:30:00.000Z",
    updatedAt: "2026-01-08T09:30:00.000Z",
  },
  {
    id: "app-3",
    jobOpeningId: "job-1",
    jobOpening: {
      id: "job-1",
      title: "Senior Backend Engineer",
      status: "OPEN",
      departmentId: "dep-1",
      department: { id: "dep-1", name: "Engineering" },
    },
    firstName: "Clark",
    lastName: "Kent",
    fullName: "Clark Kent",
    email: "clark@example.com",
    phone: "+1-555-0144",
    stage: "HIRED",
    source: "Referral",
    rating: 5,
    notes: "Accepted offer",
    appliedAt: "2026-01-02T08:00:00.000Z",
    hiredAt: "2026-01-20T08:00:00.000Z",
    createdAt: "2026-01-02T09:30:00.000Z",
    updatedAt: "2026-01-20T09:30:00.000Z",
  },
];

const stageTotals: Record<string, number> = {
  APPLIED: 4,
  SCREENING: 2,
  INTERVIEW: 1,
  OFFER: 1,
  HIRED: 2,
  REJECTED: 0,
};

function countResponse(stage: string | undefined) {
  return {
    data: [] as Applicant[],
    meta: {
      page: 1,
      limit: 1,
      total: stage ? (stageTotals[stage] ?? 0) : 0,
      totalPages: 1,
    },
  };
}

function listResponse(
  data: Applicant[] = applicantsFixture,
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

function getApplicantRow(name: string, locale: Locale = "en"): HTMLElement {
  const caption =
    locale === "en"
      ? enMessages.recruitment.applicants.caption
      : locale === "bn"
        ? bnMessages.recruitment.applicants.caption
        : hiMessages.recruitment.applicants.caption;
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
  mockedGetApplicants.mockReset();
  mockedGetApplicant.mockReset();
  mockedCreateApplicant.mockReset();
  mockedUpdateApplicant.mockReset();
  mockedDeleteApplicant.mockReset();
  mockedChangeApplicantStage.mockReset();
  mockedGetJobOpenings.mockReset();
  toastSuccess.mockReset();
  toastError.mockReset();

  authState.permissions = [...ALL_PERMISSIONS];
  subscriptionState.overview = makeOverview(["recruitment", "core_hr"]);
  subscriptionState.isLoading = false;

  mockedGetApplicants.mockImplementation(async (query) => {
    if (query?.limit === 1) {
      return countResponse(query.stage);
    }
    return listResponse();
  });
  mockedGetApplicant.mockResolvedValue(applicantsFixture[0]!);
  mockedCreateApplicant.mockResolvedValue({
    ...applicantsFixture[0]!,
    id: "app-new",
    jobOpeningId: "job-1",
  });
  mockedUpdateApplicant.mockResolvedValue({
    ...applicantsFixture[0]!,
    firstName: "Diana",
    lastName: "Prince-Wayne",
  });
  mockedDeleteApplicant.mockResolvedValue({ deleted: true });
  mockedChangeApplicantStage.mockResolvedValue({
    ...applicantsFixture[0]!,
    stage: "INTERVIEW",
  });
  mockedGetJobOpenings.mockResolvedValue({
    data: jobsFixture,
    meta: { page: 1, limit: 100, total: jobsFixture.length, totalPages: 1 },
  });
});

describe("RecruitmentApplicantsDirectory", () => {
  it("renders live applicants, pipeline counts and row actions", async () => {
    renderWithClient(<RecruitmentApplicantsDirectory />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: enMessages.recruitment.applicantsHeader.title,
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Diana Prince")).toBeInTheDocument();
    expect(screen.getByText("Bruce Wayne")).toBeInTheDocument();
    expect(screen.getByText("Clark Kent")).toBeInTheDocument();

    const dianaRow = getApplicantRow("Diana Prince");
    expect(within(dianaRow).getByText("diana@example.com")).toBeInTheDocument();
    expect(within(dianaRow).getByText("Senior Backend Engineer")).toBeInTheDocument();
    expect(within(dianaRow).getByText("Engineering")).toBeInTheDocument();
    expect(
      within(dianaRow).getByText(enMessages.recruitment.stages.screening),
    ).toBeInTheDocument();
    expect(within(dianaRow).getByText("LinkedIn")).toBeInTheDocument();
    expect(
      within(dianaRow).getByText(
        enMessages.recruitment.applicants.ratingValue
          .replace("{rating}", formatNumber(4, "en"))
          .replace("{max}", formatNumber(5, "en")),
      ),
    ).toBeInTheDocument();
    expect(
      within(dianaRow).getByText(formatDate("2026-01-10T08:00:00.000Z", "en")),
    ).toBeInTheDocument();

    expect(
      within(dianaRow).getByRole("button", {
        name: enMessages.recruitment.applicants.rowActions.view.replace(
          "{name}",
          "Diana Prince",
        ),
      }),
    ).toBeInTheDocument();
    expect(
      within(dianaRow).getByRole("button", {
        name: enMessages.recruitment.applicants.rowActions.stage.replace(
          "{name}",
          "Diana Prince",
        ),
      }),
    ).toBeEnabled();
    expect(
      within(dianaRow).getByRole("button", {
        name: enMessages.recruitment.applicants.rowActions.edit.replace(
          "{name}",
          "Diana Prince",
        ),
      }),
    ).toBeInTheDocument();
    expect(
      within(dianaRow).getByRole("button", {
        name: enMessages.recruitment.applicants.rowActions.delete.replace(
          "{name}",
          "Diana Prince",
        ),
      }),
    ).toBeInTheDocument();

    const bruceRow = getApplicantRow("Bruce Wayne");
    expect(
      within(bruceRow).getByText(enMessages.recruitment.placeholders.notSpecified),
    ).toBeInTheDocument();
    expect(
      within(bruceRow).getByText(enMessages.recruitment.applicants.ratingUnrated),
    ).toBeInTheDocument();
    expect(
      within(bruceRow).getByText(enMessages.recruitment.stages.applied),
    ).toBeInTheDocument();

    const clarkRow = getApplicantRow("Clark Kent");
    expect(
      within(clarkRow).getByRole("button", {
        name: enMessages.recruitment.applicants.rowActions.stage.replace(
          "{name}",
          "Clark Kent",
        ),
      }),
    ).toBeDisabled();

    expect(
      screen.getByRole("button", { name: "Filter by Applied (4)" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Filter by Screening (2)" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Filter by Hired (2)" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Filter by Rejected (0)" }),
    ).toBeInTheDocument();

    expect(mockedGetApplicants).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      sortBy: "createdAt",
      sortOrder: "desc",
    });
    expect(mockedGetJobOpenings).toHaveBeenCalledWith({
      page: 1,
      limit: 100,
      sortBy: "createdAt",
      sortOrder: "desc",
    });
  });

  it("applies search, filters, sorting, pipeline selection, pagination and clear", async () => {
    const user = userEvent.setup();
    mockedGetApplicants.mockImplementation(async (query) => {
      if (query?.limit === 1) {
        return countResponse(query.stage);
      }
      return listResponse(applicantsFixture, {
        page: 1,
        limit: 10,
        total: 24,
        totalPages: 3,
      });
    });
    renderWithClient(<RecruitmentApplicantsDirectory />);
    await screen.findByText("Diana Prince");

    await user.click(screen.getByRole("button", { name: enMessages.common.pagination.nextPage }));
    await waitFor(() => {
      expect(mockedGetApplicants).toHaveBeenCalledWith({
        page: 2,
        limit: 10,
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    fireEvent.change(
      screen.getByRole("searchbox", { name: enMessages.recruitment.applicants.searchLabel }),
      { target: { value: "  diana  " } },
    );
    await waitFor(() => {
      expect(mockedGetApplicants).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        search: "diana",
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    fireEvent.change(
      screen.getByLabelText(enMessages.recruitment.applicants.sourceLabel),
      { target: { value: "  linkedin  " } },
    );
    await waitFor(() => {
      expect(mockedGetApplicants).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        search: "diana",
        source: "linkedin",
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getByRole("combobox", {
        name: enMessages.recruitment.applicants.jobOpeningLabel,
      }),
    );
    await user.click(await screen.findByRole("option", { name: "Senior Backend Engineer" }));
    await waitFor(() => {
      expect(mockedGetApplicants).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        search: "diana",
        jobOpeningId: "job-1",
        source: "linkedin",
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getByRole("combobox", { name: enMessages.recruitment.applicants.stageLabel }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.recruitment.stages.screening,
      }),
    );
    await waitFor(() => {
      expect(mockedGetApplicants).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        search: "diana",
        jobOpeningId: "job-1",
        stage: "SCREENING",
        source: "linkedin",
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });
    expect(
      screen.getByRole("button", { name: "Clear Screening filter" }),
    ).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByRole("button", { name: "Filter by Interview (1)" }));
    await waitFor(() => {
      expect(mockedGetApplicants).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        search: "diana",
        jobOpeningId: "job-1",
        stage: "INTERVIEW",
        source: "linkedin",
        sortBy: "createdAt",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getByRole("combobox", {
        name: enMessages.recruitment.applicants.sortByLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.recruitment.applicants.sort.rating,
      }),
    );
    await waitFor(() => {
      expect(mockedGetApplicants).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        search: "diana",
        jobOpeningId: "job-1",
        stage: "INTERVIEW",
        source: "linkedin",
        sortBy: "rating",
        sortOrder: "desc",
      });
    });

    await user.click(
      screen.getByRole("combobox", {
        name: enMessages.recruitment.applicants.sortOrderLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.recruitment.applicants.order.ascending,
      }),
    );
    await waitFor(() => {
      expect(mockedGetApplicants).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        search: "diana",
        jobOpeningId: "job-1",
        stage: "INTERVIEW",
        source: "linkedin",
        sortBy: "rating",
        sortOrder: "asc",
      });
    });

    await user.click(
      screen.getByRole("button", { name: enMessages.recruitment.applicants.clearFilters }),
    );
    await waitFor(() => {
      expect(mockedGetApplicants).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        sortBy: "rating",
        sortOrder: "asc",
      });
    });
    expect(
      screen.getByRole("combobox", { name: enMessages.recruitment.applicants.stageLabel }),
    ).toHaveTextContent(enMessages.recruitment.applicants.allStages);
    expect(
      screen.getByRole("combobox", {
        name: enMessages.recruitment.applicants.jobOpeningLabel,
      }),
    ).toHaveTextContent(enMessages.recruitment.applicants.allJobOpenings);
    expect(
      screen.getByLabelText(enMessages.recruitment.applicants.sourceLabel),
    ).toHaveValue("");
  });

  it("maps permission, subscription, plan and forbidden errors to gated states", async () => {
    authState.permissions = [];
    const noAccess = renderWithClient(<RecruitmentApplicantsDirectory />);
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: enMessages.recruitment.access.title,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(enMessages.recruitment.applicantAccessDescription).length,
    ).toBeGreaterThan(0);
    expect(mockedGetApplicants).not.toHaveBeenCalled();
    noAccess.unmount();

    authState.permissions = [...ALL_PERMISSIONS];
    subscriptionState.overview = null;
    subscriptionState.isLoading = true;
    const loading = renderWithClient(<RecruitmentApplicantsDirectory />);
    expect(
      screen.getByText(enMessages.recruitment.applicants.loading),
    ).toBeInTheDocument();
    expect(mockedGetApplicants).not.toHaveBeenCalled();
    loading.unmount();

    subscriptionState.overview = makeOverview(["core_hr"]);
    subscriptionState.isLoading = false;
    const noFeature = renderWithClient(<RecruitmentApplicantsDirectory />);
    expect(
      screen.getByRole("heading", { name: enMessages.recruitment.access.featureTitle }),
    ).toBeInTheDocument();
    expect(mockedGetApplicants).not.toHaveBeenCalled();
    expect(
      screen
        .getAllByRole("link", { name: enMessages.recruitment.access.featureAction })
        .some((link) => link.getAttribute("href") === "/settings/subscription"),
    ).toBe(true);
    noFeature.unmount();

    subscriptionState.overview = makeOverview(["recruitment", "core_hr"]);
    mockedGetApplicants.mockRejectedValue(
      new ApiError({
        status: 403,
        code: "FEATURE_NOT_AVAILABLE",
        message: "Feature not available",
      }),
    );
    const planError = renderWithClient(<RecruitmentApplicantsDirectory />);
    expect(
      await screen.findByRole("heading", {
        name: enMessages.recruitment.access.featureTitle,
      }),
    ).toBeInTheDocument();
    planError.unmount();

    mockedGetApplicants.mockRejectedValue(
      new ApiError({ status: 403, code: "FORBIDDEN", message: "Forbidden" }),
    );
    renderWithClient(<RecruitmentApplicantsDirectory />);
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: enMessages.recruitment.access.title,
      }),
    ).toBeInTheDocument();
  });

  it("hides create, edit, delete and stage controls without recruitment:manage", async () => {
    const user = userEvent.setup();
    authState.permissions = [PERMISSIONS.RECRUITMENT_READ];
    renderWithClient(<RecruitmentApplicantsDirectory />);
    await screen.findByText("Diana Prince");

    expect(
      screen.queryByRole("button", { name: enMessages.recruitment.applicants.add }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: enMessages.recruitment.applicants.rowActions.edit.replace(
          "{name}",
          "Diana Prince",
        ),
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: enMessages.recruitment.applicants.rowActions.delete.replace(
          "{name}",
          "Diana Prince",
        ),
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: enMessages.recruitment.applicants.rowActions.stage.replace(
          "{name}",
          "Diana Prince",
        ),
      }),
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("button", {
        name: enMessages.recruitment.applicants.rowActions.view.replace(
          "{name}",
          "Diana Prince",
        ),
      }),
    );
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByRole("heading", { level: 2, name: "Diana Prince" });
    expect(
      within(dialog).queryByRole("button", {
        name: enMessages.recruitment.applicants.rowActions.edit.replace(
          "{name}",
          "Diana Prince",
        ),
      }),
    ).not.toBeInTheDocument();
    expect(
      within(dialog).queryByRole("button", {
        name: enMessages.recruitment.applicants.rowActions.stage.replace(
          "{name}",
          "Diana Prince",
        ),
      }),
    ).not.toBeInTheDocument();
  });

  it("shows localized load errors with retry and empty or no-match states", async () => {
    const user = userEvent.setup();
    let failMain = true;
    mockedGetApplicants.mockImplementation(async (query) => {
      if (query?.limit === 1) {
        return countResponse(query.stage);
      }
      if (failMain) {
        failMain = false;
        throw new NetworkError();
      }
      return listResponse();
    });
    const errorView = renderWithClient(<RecruitmentApplicantsDirectory />);
    expect(
      await screen.findByText(enMessages.recruitment.applicants.errorTitle),
    ).toBeInTheDocument();
    expect(screen.getByText(enMessages.recruitment.errors.network)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: enMessages.common.retry }));
    expect(await screen.findByText("Diana Prince")).toBeInTheDocument();
    errorView.unmount();

    mockedGetApplicants.mockImplementation(async (query) => {
      if (query?.limit === 1) {
        return countResponse(query.stage);
      }
      return listResponse([]);
    });
    renderWithClient(<RecruitmentApplicantsDirectory />);
    expect(
      await screen.findByText(enMessages.recruitment.applicants.emptyTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.recruitment.applicants.emptyDescription),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: enMessages.recruitment.applicants.add }).length,
    ).toBeGreaterThan(0);

    await user.click(
      screen.getByRole("combobox", { name: enMessages.recruitment.applicants.stageLabel }),
    );
    await user.click(
      await screen.findByRole("option", {
        name: enMessages.recruitment.stages.screening,
      }),
    );
    expect(
      await screen.findByText(enMessages.recruitment.applicants.noMatchesTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.recruitment.applicants.noMatchesDescription),
    ).toBeInTheDocument();

    await user.click(
      screen.getAllByRole("button", {
        name: enMessages.recruitment.applicants.clearFilters,
      })[0]!,
    );
    expect(
      await screen.findByText(enMessages.recruitment.applicants.emptyTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("combobox", { name: enMessages.recruitment.applicants.stageLabel }),
    ).toHaveTextContent(enMessages.recruitment.applicants.allStages);
  });

  it("validates and creates an applicant, normalizing fields and invalidating queries", async () => {
    const user = userEvent.setup();
    const { invalidateSpy } = renderWithClient(<RecruitmentApplicantsDirectory />);
    await screen.findByText("Diana Prince");

    await user.click(
      screen.getByRole("button", { name: enMessages.recruitment.applicants.add }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", {
        name: enMessages.recruitment.applicantForm.createTitle,
      }),
    ).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.recruitment.applicantForm.submitCreate,
      }),
    );
    expect(
      await within(dialog).findByText(enMessages.recruitment.applicantValidation.jobRequired),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(enMessages.recruitment.applicantValidation.firstNameRequired),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(enMessages.recruitment.applicantValidation.lastNameRequired),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(enMessages.recruitment.applicantValidation.emailRequired),
    ).toBeInTheDocument();
    expect(mockedCreateApplicant).not.toHaveBeenCalled();

    await user.click(
      within(dialog).getByRole("combobox", {
        name: enMessages.recruitment.applicantForm.jobOpeningLabel,
      }),
    );
    expect(
      screen.queryByRole("option", { name: "Closed Role" }),
    ).not.toBeInTheDocument();
    await user.click(await screen.findByRole("option", { name: "Senior Backend Engineer" }));

    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.recruitment.applicantForm.firstNameLabel)),
      { target: { value: "  Diana  " } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.recruitment.applicantForm.lastNameLabel)),
      { target: { value: "  Prince  " } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.recruitment.applicantForm.emailLabel)),
      { target: { value: "  Diana@Example.COM  " } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.recruitment.applicantForm.phoneLabel)),
      { target: { value: "  +1-555-0120  " } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.recruitment.applicantForm.sourceLabel)),
      { target: { value: "  LinkedIn  " } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.recruitment.applicantForm.notesLabel)),
      { target: { value: "  Strong background  " } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.recruitment.applicantForm.appliedAtLabel)),
      { target: { value: "2026-01-10T08:00" } },
    );
    await user.click(
      within(dialog).getByRole("combobox", {
        name: enMessages.recruitment.applicantForm.ratingLabel,
      }),
    );
    await user.click(await screen.findByRole("option", { name: formatNumber(4, "en") }));

    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.recruitment.applicantForm.submitCreate,
      }),
    );

    const expectedAppliedAt = new Date("2026-01-10T08:00").toISOString();
    await waitFor(() => {
      expect(mockedCreateApplicant).toHaveBeenCalledWith({
        jobOpeningId: "job-1",
        firstName: "Diana",
        lastName: "Prince",
        email: "diana@example.com",
        phone: "+1-555-0120",
        source: "LinkedIn",
        rating: 4,
        notes: "Strong background",
        appliedAt: expectedAppliedAt,
      });
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.recruitment.applicantsAll,
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.recruitment.jobsAll,
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.recruitment.funnel("job-1"),
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.recruitment.applicant("app-new"),
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.analytics.dashboard,
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.analytics.recruitmentAll,
      });
    });
    expect(toastSuccess).toHaveBeenCalledWith(
      enMessages.recruitment.applicantForm.created,
    );
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("surfaces create API errors inline and keeps the sheet open", async () => {
    const user = userEvent.setup();
    mockedCreateApplicant.mockRejectedValue(
      new ApiError({
        status: 409,
        code: "APPLICANT_EMAIL_TAKEN",
        message: "An applicant with this email already exists for this job",
      }),
    );
    renderWithClient(<RecruitmentApplicantsDirectory />);
    await screen.findByText("Diana Prince");

    await user.click(
      screen.getByRole("button", { name: enMessages.recruitment.applicants.add }),
    );
    const dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("combobox", {
        name: enMessages.recruitment.applicantForm.jobOpeningLabel,
      }),
    );
    await user.click(await screen.findByRole("option", { name: "Senior Backend Engineer" }));
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.recruitment.applicantForm.firstNameLabel)),
      { target: { value: "Diana" } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.recruitment.applicantForm.lastNameLabel)),
      { target: { value: "Prince" } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.recruitment.applicantForm.emailLabel)),
      { target: { value: "diana@example.com" } },
    );
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.recruitment.applicantForm.submitCreate,
      }),
    );

    expect(
      await within(dialog).findByText(enMessages.recruitment.applicantForm.saveErrorTitle),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(enMessages.recruitment.errors.codes.APPLICANT_EMAIL_TAKEN),
    ).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("loads an existing applicant for editing and saves changes", async () => {
    const user = userEvent.setup();
    const { invalidateSpy } = renderWithClient(<RecruitmentApplicantsDirectory />);
    await screen.findByText("Diana Prince");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.recruitment.applicants.rowActions.edit.replace(
          "{name}",
          "Diana Prince",
        ),
      }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", {
        name: enMessages.recruitment.applicantForm.editTitle,
      }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByLabelText(new RegExp(enMessages.recruitment.applicantForm.jobOpeningLabel)),
    ).toHaveValue("Senior Backend Engineer");
    expect(
      within(dialog).getByLabelText(new RegExp(enMessages.recruitment.applicantForm.firstNameLabel)),
    ).toHaveValue("Diana");
    expect(
      within(dialog).getByLabelText(new RegExp(enMessages.recruitment.applicantForm.lastNameLabel)),
    ).toHaveValue("Prince");
    expect(
      within(dialog).getByLabelText(new RegExp(enMessages.recruitment.applicantForm.emailLabel)),
    ).toHaveValue("diana@example.com");
    expect(
      within(dialog).getByLabelText(new RegExp(enMessages.recruitment.applicantForm.phoneLabel)),
    ).toHaveValue("+1-555-0120");
    expect(
      within(dialog).getByLabelText(new RegExp(enMessages.recruitment.applicantForm.sourceLabel)),
    ).toHaveValue("LinkedIn");
    expect(
      within(dialog).getByLabelText(new RegExp(enMessages.recruitment.applicantForm.notesLabel)),
    ).toHaveValue("Strong backend background");
    expect(
      within(dialog).getByRole("combobox", {
        name: enMessages.recruitment.applicantForm.ratingLabel,
      }),
    ).toHaveTextContent(formatNumber(4, "en"));
    expect(
      within(dialog).queryByLabelText(
        new RegExp(enMessages.recruitment.applicantForm.appliedAtLabel),
      ),
    ).not.toBeInTheDocument();

    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.recruitment.applicantForm.lastNameLabel)),
      { target: { value: "Prince-Wayne" } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.recruitment.applicantForm.emailLabel)),
      { target: { value: " Diana.New@Example.com " } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.recruitment.applicantForm.phoneLabel)),
      { target: { value: "" } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.recruitment.applicantForm.sourceLabel)),
      { target: { value: "Referral" } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(new RegExp(enMessages.recruitment.applicantForm.notesLabel)),
      { target: { value: "  Updated notes  " } },
    );
    await user.click(
      within(dialog).getByRole("combobox", {
        name: enMessages.recruitment.applicantForm.ratingLabel,
      }),
    );
    await user.click(await screen.findByRole("option", { name: formatNumber(5, "en") }));
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.recruitment.applicantForm.submitEdit,
      }),
    );

    await waitFor(() => {
      expect(mockedUpdateApplicant).toHaveBeenCalledWith("app-1", {
        firstName: "Diana",
        lastName: "Prince-Wayne",
        email: "diana.new@example.com",
        phone: null,
        source: "Referral",
        rating: 5,
        notes: "Updated notes",
      });
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.recruitment.applicantsAll,
      });
    });
    expect(toastSuccess).toHaveBeenCalledWith(
      enMessages.recruitment.applicantForm.updated,
    );
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("validates, changes applicant stage with note and invalidates related queries", async () => {
    const user = userEvent.setup();
    const { invalidateSpy } = renderWithClient(<RecruitmentApplicantsDirectory />);
    await screen.findByText("Diana Prince");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.recruitment.applicants.rowActions.stage.replace(
          "{name}",
          "Diana Prince",
        ),
      }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", {
        name: enMessages.recruitment.applicantStage.title,
      }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(enMessages.recruitment.stages.screening),
    ).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.recruitment.applicantStage.submit,
      }),
    );
    expect(
      await within(dialog).findByText(enMessages.recruitment.applicantStage.stageRequired),
    ).toBeInTheDocument();
    expect(mockedChangeApplicantStage).not.toHaveBeenCalled();

    await user.click(
      within(dialog).getByRole("combobox", {
        name: enMessages.recruitment.applicantStage.nextLabel,
      }),
    );
    expect(
      screen.queryByRole("option", { name: enMessages.recruitment.stages.applied }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("option", { name: enMessages.recruitment.stages.offer }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("option", { name: enMessages.recruitment.stages.rejected }),
    ).toBeInTheDocument();
    await user.click(
      await screen.findByRole("option", { name: enMessages.recruitment.stages.interview }),
    );
    fireEvent.change(
      within(dialog).getByLabelText(
        new RegExp(enMessages.recruitment.applicantStage.noteLabel),
      ),
      { target: { value: "  Passed screening  " } },
    );
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.recruitment.applicantStage.submit,
      }),
    );

    await waitFor(() => {
      expect(mockedChangeApplicantStage).toHaveBeenCalledWith("app-1", {
        stage: "INTERVIEW",
        note: "Passed screening",
      });
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.recruitment.applicantsAll,
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.recruitment.jobsAll,
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.recruitment.funnel("job-1"),
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.recruitment.applicant("app-1"),
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.analytics.dashboard,
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.analytics.recruitmentAll,
      });
    });
    expect(toastSuccess).toHaveBeenCalledWith(
      enMessages.recruitment.applicantStage.updated,
    );
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("surfaces invalid stage transition errors inline without closing the sheet", async () => {
    const user = userEvent.setup();
    mockedChangeApplicantStage.mockRejectedValue(
      new ApiError({
        status: 409,
        code: "APPLICANT_INVALID_STAGE_TRANSITION",
        message: "Cannot move applicant",
        errors: { from: "SCREENING", to: "INTERVIEW", allowed: ["INTERVIEW", "REJECTED"] },
      }),
    );
    renderWithClient(<RecruitmentApplicantsDirectory />);
    await screen.findByText("Diana Prince");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.recruitment.applicants.rowActions.stage.replace(
          "{name}",
          "Diana Prince",
        ),
      }),
    );
    const dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("combobox", {
        name: enMessages.recruitment.applicantStage.nextLabel,
      }),
    );
    await user.click(
      await screen.findByRole("option", { name: enMessages.recruitment.stages.interview }),
    );
    await user.click(
      within(dialog).getByRole("button", {
        name: enMessages.recruitment.applicantStage.submit,
      }),
    );

    expect(
      await within(dialog).findByText(enMessages.recruitment.applicantStage.errorTitle),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        enMessages.recruitment.errors.invalidStageTransition
          .replace("{from}", enMessages.recruitment.stages.screening)
          .replace("{to}", enMessages.recruitment.stages.interview),
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("confirms and deletes an applicant", async () => {
    const user = userEvent.setup();
    const { invalidateSpy } = renderWithClient(<RecruitmentApplicantsDirectory />);
    await screen.findByText("Bruce Wayne");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.recruitment.applicants.rowActions.delete.replace(
          "{name}",
          "Bruce Wayne",
        ),
      }),
    );
    const confirm = await screen.findByRole("alertdialog");
    expect(
      within(confirm).getByText(
        enMessages.recruitment.applicantDelete.title.replace("{name}", "Bruce Wayne"),
      ),
    ).toBeInTheDocument();
    expect(
      within(confirm).getByText(
        enMessages.recruitment.applicantDelete.description.replace("{name}", "Bruce Wayne"),
      ),
    ).toBeInTheDocument();

    await user.click(
      within(confirm).getByRole("button", {
        name: enMessages.recruitment.applicantDelete.confirm,
      }),
    );

    await waitFor(() => {
      expect(mockedDeleteApplicant).toHaveBeenCalledWith("app-2");
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.recruitment.applicantsAll,
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.recruitment.jobsAll,
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.recruitment.funnel("job-2"),
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.analytics.dashboard,
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: queryKeys.analytics.recruitmentAll,
      });
    });
    expect(toastSuccess).toHaveBeenCalledWith(
      enMessages.recruitment.applicantDelete.deleted,
    );
  });

  it("keeps the confirm dialog open and localizes document conflicts", async () => {
    const user = userEvent.setup();
    mockedDeleteApplicant.mockRejectedValue(
      new ApiError({
        status: 409,
        code: "APPLICANT_HAS_DOCUMENTS",
        message: "Applicant has documents",
        errors: { documentCount: 2 },
      }),
    );
    renderWithClient(<RecruitmentApplicantsDirectory />);
    await screen.findByText("Diana Prince");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.recruitment.applicants.rowActions.delete.replace(
          "{name}",
          "Diana Prince",
        ),
      }),
    );
    const confirm = await screen.findByRole("alertdialog");
    await user.click(
      within(confirm).getByRole("button", {
        name: enMessages.recruitment.applicantDelete.confirm,
      }),
    );

    const message = enMessages.recruitment.errors.applicantHasDocuments.replace(
      "{count}",
      "2",
    );
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(
      screen.getByText(enMessages.recruitment.applicantDelete.conflictTitle),
    ).toBeInTheDocument();
    expect(toastError).toHaveBeenCalledWith(message);
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("opens applicant details with contact links, notes and stage actions", async () => {
    const user = userEvent.setup();
    renderWithClient(<RecruitmentApplicantsDirectory />);
    await screen.findByText("Diana Prince");

    await user.click(
      screen.getByRole("button", {
        name: enMessages.recruitment.applicants.rowActions.view.replace(
          "{name}",
          "Diana Prince",
        ),
      }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      await within(dialog).findByRole("heading", { level: 2, name: "Diana Prince" }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("heading", {
        level: 2,
        name: enMessages.recruitment.applicantDetail.detailsTitle,
      }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("link", { name: "diana@example.com" }),
    ).toHaveAttribute("href", "mailto:diana@example.com");
    expect(within(dialog).getByRole("link", { name: "+1-555-0120" })).toHaveAttribute(
      "href",
      "tel:+1-555-0120",
    );
    expect(within(dialog).getAllByText("Senior Backend Engineer").length).toBeGreaterThan(0);
    expect(within(dialog).getByText("Engineering")).toBeInTheDocument();
    expect(within(dialog).getAllByText("LinkedIn").length).toBeGreaterThan(0);
    expect(
      within(dialog).getByText(
        enMessages.recruitment.applicants.ratingValue
          .replace("{rating}", formatNumber(4, "en"))
          .replace("{max}", formatNumber(5, "en")),
      ),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(formatDate("2026-01-10T08:00:00.000Z", "en")),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("Strong backend background")).toBeInTheDocument();
    expect(
      within(dialog).getByRole("button", {
        name: enMessages.recruitment.applicants.rowActions.edit.replace(
          "{name}",
          "Diana Prince",
        ),
      }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("button", {
        name: enMessages.recruitment.applicants.rowActions.stage.replace(
          "{name}",
          "Diana Prince",
        ),
      }),
    ).toBeEnabled();
    expect(mockedGetApplicant).toHaveBeenCalledWith("app-1");
  });

  it("shows terminal stage hint on hired applicants and not-found states in details", async () => {
    const user = userEvent.setup();
    renderWithClient(<RecruitmentApplicantsDirectory />);
    await screen.findByText("Clark Kent");

    mockedGetApplicant.mockResolvedValueOnce(applicantsFixture[2]!);
    await user.click(
      screen.getByRole("button", {
        name: enMessages.recruitment.applicants.rowActions.view.replace(
          "{name}",
          "Clark Kent",
        ),
      }),
    );
    let dialog = await screen.findByRole("dialog");
    expect(
      await within(dialog).findByText(
        enMessages.recruitment.applicantStage.terminalDescription.replace(
          "{stage}",
          enMessages.recruitment.stages.hired,
        ),
      ),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("button", {
        name: enMessages.recruitment.applicants.rowActions.stage.replace(
          "{name}",
          "Clark Kent",
        ),
      }),
    ).toBeDisabled();
    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    mockedGetApplicant.mockRejectedValue(
      new ApiError({
        status: 404,
        code: "APPLICANT_NOT_FOUND",
        message: "Applicant not found",
      }),
    );
    await user.click(
      screen.getByRole("button", {
        name: enMessages.recruitment.applicants.rowActions.view.replace(
          "{name}",
          "Diana Prince",
        ),
      }),
    );
    dialog = await screen.findByRole("dialog");
    expect(
      await within(dialog).findByText(enMessages.recruitment.applicantDetail.notFoundTitle),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(enMessages.recruitment.applicantDetail.notFoundDescription),
    ).toBeInTheDocument();
  });

  it("localizes the directory, stages and ratings in Bengali and Hindi", async () => {
    const bn = renderWithClient(<RecruitmentApplicantsDirectory />, "bn");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: bnMessages.recruitment.applicantsHeader.title,
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Diana Prince")).toBeInTheDocument();
    const bnRow = getApplicantRow("Diana Prince", "bn");
    expect(
      within(bnRow).getByText(bnMessages.recruitment.stages.screening),
    ).toBeInTheDocument();
    expect(
      within(bnRow).getByText(
        bnMessages.recruitment.applicants.ratingValue
          .replace("{rating}", formatNumber(4, "bn"))
          .replace("{max}", formatNumber(5, "bn")),
      ),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("button", {
        name: bnMessages.recruitment.applicants.pipeline.filterStage
          .replace("{stage}", bnMessages.recruitment.stages.applied)
          .replace("{count}", formatNumber(4, "bn")),
      }),
    ).toBeInTheDocument();
    bn.unmount();

    renderWithClient(<RecruitmentApplicantsDirectory />, "hi");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: hiMessages.recruitment.applicantsHeader.title,
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Diana Prince")).toBeInTheDocument();
    const hiRow = getApplicantRow("Diana Prince", "hi");
    expect(
      within(hiRow).getByText(hiMessages.recruitment.stages.screening),
    ).toBeInTheDocument();
    expect(
      within(hiRow).getByText(
        hiMessages.recruitment.applicants.ratingValue
          .replace("{rating}", formatNumber(4, "hi"))
          .replace("{max}", formatNumber(5, "hi")),
      ),
    ).toBeInTheDocument();
  });
});
