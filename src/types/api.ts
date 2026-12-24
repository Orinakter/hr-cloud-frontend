/* Domain types derived from the OpenAPI 3.1 contract in api.json. */

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiEnvelope<T> {
  success: true;
  statusCode: number;
  message: string;
  code?: string;
  data: T;
  meta?: PaginationMeta;
}

export interface ApiErrorEnvelope {
  success: false;
  statusCode: number;
  code: string;
  message: string;
  errors?: unknown;
  requestId?: string;
}

export interface PaginatedResult<T> {
  data: T[];
  meta: PaginationMeta;
}

export type SortOrder = "asc" | "desc";
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/* ------------------------------- Enums ---------------------------------- */

export type Role =
  | "PLATFORM_OWNER"
  | "COMPANY_ADMIN"
  | "HR_MANAGER"
  | "DEPARTMENT_MANAGER"
  | "EMPLOYEE";

export type AssignableRole = Exclude<Role, "PLATFORM_OWNER">;

export type FeatureKey =
  | "core_hr"
  | "attendance"
  | "leave"
  | "documents"
  | "basic_reports"
  | "payroll"
  | "recruitment"
  | "performance"
  | "workflows"
  | "advanced_analytics"
  | "automation"
  | "audit_logs"
  | "integrations"
  | "api_access"
  | "sso"
  | "priority_support";

export type SubscriptionStatus = "TRIALING" | "ACTIVE" | "PAST_DUE" | "CANCELED" | "EXPIRED";
export type BillingCycle = "MONTHLY" | "YEARLY";
export type SupportedLocale = "en" | "bn" | "hi";
export type DateFormat = "YYYY-MM-DD" | "DD/MM/YYYY" | "MM/DD/YYYY" | "DD-MM-YYYY";

export type EmploymentStatus = "ACTIVE" | "INACTIVE" | "TERMINATED" | "ON_LEAVE";
export type EmploymentType = "FULL_TIME" | "PART_TIME" | "CONTRACT" | "INTERN";
export type Gender = "MALE" | "FEMALE" | "OTHER" | "PREFER_NOT_TO_SAY";

export type AttendanceStatus = "PRESENT" | "ABSENT" | "LATE" | "HALF_DAY" | "ON_LEAVE" | "HOLIDAY";
export type LeaveRequestStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
export type WorkflowRole = "DEPARTMENT_MANAGER" | "HR_MANAGER" | "COMPANY_ADMIN";
export type WorkflowModule = "LEAVE";

export type SalaryComponentType = "EARNING" | "DEDUCTION";
export type CalculationType = "FIXED" | "PERCENTAGE";
export type PayrollRunStatus = "DRAFT" | "PROCESSED" | "PAID" | "CANCELLED";
export type PayslipStatus = "DRAFT" | "ISSUED" | "PAID";

export type JobStatus = "OPEN" | "CLOSED" | "ON_HOLD";
export type HiringStage = "APPLIED" | "SCREENING" | "INTERVIEW" | "OFFER" | "HIRED" | "REJECTED";

export type ReviewStatus = "DRAFT" | "SUBMITTED" | "COMPLETED";
export type GoalStatus = "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
export type FeedbackType = "PRAISE" | "CONSTRUCTIVE" | "GENERAL";

export type DocumentCategory =
  | "EMPLOYEE_DOCUMENT"
  | "PROFILE_IMAGE"
  | "APPLICANT_RESUME"
  | "ORGANIZATION_DOCUMENT"
  | "OTHER";
export type DocumentVisibility = "PRIVATE" | "PUBLIC";
export type DeliveryType = "private" | "upload";
export type ResourceType = "image" | "raw";

export type EmploymentHistoryEventType =
  | "HIRED"
  | "PROMOTED"
  | "TRANSFERRED"
  | "DESIGNATION_CHANGE"
  | "DEPARTMENT_CHANGE"
  | "MANAGER_CHANGE"
  | "SALARY_CHANGE"
  | "STATUS_CHANGE"
  | "TERMINATED"
  | "REHIRED"
  | "OTHER";

export type SubscriptionReason =
  | "ACTIVE_SUBSCRIPTION"
  | "TRIALING"
  | "PAST_DUE_GRACE"
  | "FALLBACK_FREE"
  | "DEFAULT_FREE";

/* -------------------------------- Auth ---------------------------------- */

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  organizationId: string | null;
  locale: string;
  avatarUrl: string | null;
  emailVerified: boolean;
  isActive: boolean;
  employeeId: string | null;
  departmentId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrganizationSummary {
  id: string;
  name: string;
  slug: string;
}

export interface AuthResult {
  user: PublicUser;
  accessToken: string;
  expiresInSeconds: number;
}

export interface RegisterResult extends AuthResult {
  organization: OrganizationSummary;
  devEmailVerificationToken?: string;
}

export interface GoogleAuthResult extends AuthResult {
  organization?: OrganizationSummary | null;
  isNewUser: boolean;
}

export interface MeData {
  user: PublicUser;
  permissions: string[];
  organization: OrganizationSummary | null;
}

export interface SessionInfo {
  id: string;
  current: boolean;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
  expiresAt: string;
}

export interface AuthSentResult {
  sent: boolean;
  devToken?: string;
}

export interface InvitedUserResult {
  user: PublicUser;
  devToken?: string;
}

export interface GoogleStartResult {
  authorizationUrl: string;
  expiresAt: string;
}

/* ---------------------------- Organization ------------------------------ */

export interface OrganizationSettings {
  currency: string;
  timezone: string;
  locale: SupportedLocale;
  dateFormat: DateFormat;
  weekStartDay: number;
  fiscalYearStartMonth: number;
  workingDays: number[];
}

export interface OrganizationSubscriptionSummary {
  id: string;
  status: SubscriptionStatus;
  billingCycle: BillingCycle | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  plan: {
    id: string;
    code: string;
    name: string;
  };
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  email: string | null;
  phone: string | null;
  website: string | null;
  address: string | null;
  createdAt: string;
  updatedAt: string;
  settings: OrganizationSettings | null;
  subscription: OrganizationSubscriptionSummary | null;
}

/* --------------------------------- Users -------------------------------- */

export interface UserListQuery {
  page?: number;
  limit?: number;
  search?: string;
  role?: Role;
  isActive?: boolean;
  sortBy?: "name" | "email" | "role" | "createdAt" | "lastLoginAt";
  sortOrder?: SortOrder;
}

export interface InviteUserInput {
  name: string;
  email: string;
  role?: AssignableRole;
}

export interface UpdateUserInput {
  name?: string;
  role?: AssignableRole;
  isActive?: boolean;
}

/* --------------------------------- Plans -------------------------------- */

export interface PublicPlanPrice {
  id: string;
  billingCycle: BillingCycle;
  currency: string;
  amountCents: number;
}

export interface PublicPlan {
  id: string;
  code: string;
  name: string;
  description: string;
  maxEmployees: number | null;
  maxStorageMb: number | null;
  maxAdminSeats: number | null;
  features: FeatureKey[];
  contactSales: boolean;
  sortOrder: number;
  prices: PublicPlanPrice[];
}

export interface PlatformPlanPrice {
  id: string;
  billingCycle: BillingCycle;
  currency: string;
  amountCents: number;
  stripePriceId: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PlatformPlan {
  id: string;
  code: string;
  name: string;
  description: string;
  maxEmployees: number | null;
  maxStorageMb: number | null;
  maxAdminSeats: number | null;
  features: FeatureKey[];
  contactSales: boolean;
  sortOrder: number;
  isPublic: boolean;
  isActive: boolean;
  subscriptionCount: number;
  prices: PlatformPlanPrice[];
  createdAt: string;
  updatedAt: string;
}

export interface CreatePriceInput {
  billingCycle: BillingCycle;
  currency: string;
  amountCents: number;
  stripePriceId?: string | null;
  isActive?: boolean;
}

export interface UpdatePriceInput {
  amountCents?: number;
  stripePriceId?: string | null;
  isActive?: boolean;
}

export interface CreatePlanInput {
  code: string;
  name: string;
  description?: string;
  maxEmployees?: number | null;
  maxStorageMb?: number | null;
  maxAdminSeats?: number | null;
  features?: FeatureKey[];
  isPublic?: boolean;
  isActive?: boolean;
  contactSales?: boolean;
  sortOrder?: number;
  prices?: CreatePriceInput[];
}

export interface UpdatePlanInput {
  name?: string;
  description?: string;
  maxEmployees?: number | null;
  maxStorageMb?: number | null;
  maxAdminSeats?: number | null;
  features?: FeatureKey[];
  isPublic?: boolean;
  isActive?: boolean;
  contactSales?: boolean;
  sortOrder?: number;
}

/* --------------------------- Subscription/Billing ------------------------ */

export interface UsageCounter {
  current: number;
  limit: number | null;
  remaining: number | null;
}

export interface StorageUsage {
  usedBytes: number;
  limitMb: number | null;
  limitBytes: number | null;
  remainingBytes: number | null;
}

export interface PlanLimits {
  maxEmployees: number | null;
  maxStorageMb: number | null;
  maxAdminSeats: number | null;
}

export interface SubscriptionOverview {
  organizationId: string;
  plan: {
    id: string;
    code: string;
    name: string;
    description: string;
    contactSales: boolean;
    features: FeatureKey[];
  };
  subscription: {
    id: string;
    status: SubscriptionStatus;
    billingCycle: BillingCycle | null;
    currency: string;
    currentPeriodStart: string | null;
    currentPeriodEnd: string | null;
    trialEndsAt: string | null;
    gracePeriodEndsAt: string | null;
    cancelAtPeriodEnd: boolean;
    canceledAt: string | null;
  } | null;
  fallbackToFree: boolean;
  reason: SubscriptionReason;
  features: FeatureKey[];
  limits: PlanLimits;
  usage: {
    employees: UsageCounter;
    adminSeats: UsageCounter;
    storage: StorageUsage;
  };
}

export interface PlatformSubscription {
  id: string;
  organization: OrganizationSummary;
  plan: {
    id: string;
    code: string;
    name: string;
  };
  status: SubscriptionStatus;
  billingCycle: BillingCycle | null;
  currency: string;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  trialEndsAt: string | null;
  gracePeriodEndsAt: string | null;
  cancelAtPeriodEnd: boolean;
  canceledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AssignSubscriptionInput {
  planCode: string;
  status?: SubscriptionStatus;
  billingCycle?: BillingCycle | null;
  currentPeriodStart?: string | null;
  currentPeriodEnd?: string | null;
  trialEndsAt?: string | null;
  gracePeriodEndsAt?: string | null;
  cancelAtPeriodEnd?: boolean;
}

export interface CheckoutSessionView {
  sessionId: string;
  url: string;
}

export interface PortalSessionView {
  url: string;
}

/* ----------------------------- Departments ------------------------------ */

export interface DepartmentManager {
  id: string;
  firstName: string;
  lastName: string;
  employeeCode: string;
}

export interface Department {
  id: string;
  name: string;
  description: string | null;
  managerId: string | null;
  manager: DepartmentManager | null;
  employeeCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateDepartmentInput {
  name: string;
  description?: string | null;
  managerId?: string | null;
}

export interface Designation {
  id: string;
  title: string;
  description: string | null;
  level: string | null;
  employeeCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateDesignationInput {
  title: string;
  description?: string | null;
  level?: string | null;
}

/* ------------------------------- Employees ------------------------------ */

export interface EmployeeRef {
  id: string;
  name: string;
}

export interface Employee {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  dateOfBirth: string | null;
  gender: Gender | null;
  dateOfJoining: string;
  dateOfLeaving: string | null;
  employmentStatus: EmploymentStatus;
  employmentType: EmploymentType;
  departmentId: string | null;
  department: EmployeeRef | null;
  designationId: string | null;
  designation: { id: string; title: string } | null;
  managerId: string | null;
  manager: {
    id: string;
    firstName: string;
    lastName: string;
    employeeCode: string;
  } | null;
  shiftId: string | null;
  shift: {
    id: string;
    name: string;
    startTime: string;
    endTime: string;
  } | null;
  userId: string | null;
  user: {
    id: string;
    email: string;
    role: Role;
    isActive: boolean;
  } | null;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  postalCode: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface CreateEmployeeInput {
  employeeCode: string;
  firstName: string;
  lastName: string;
  email?: string | null;
  phone?: string | null;
  dateOfBirth?: string | null;
  gender?: Gender | null;
  dateOfJoining: string;
  dateOfLeaving?: string | null;
  employmentStatus?: EmploymentStatus;
  employmentType?: EmploymentType;
  departmentId?: string | null;
  designationId?: string | null;
  managerId?: string | null;
  shiftId?: string | null;
  userId?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  postalCode?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
}

export interface UpdateEmployeeInput extends Partial<CreateEmployeeInput> {
  effectiveDate?: string;
}

export interface EmploymentHistory {
  id: string;
  employeeId: string;
  eventType: EmploymentHistoryEventType;
  title: string;
  description: string | null;
  effectiveDate: string;
  oldValue: JsonValue;
  newValue: JsonValue;
  createdBy: { id: string; name: string; email: string } | null;
  createdAt: string;
}

export interface CreateEmploymentHistoryInput {
  eventType: EmploymentHistoryEventType;
  title: string;
  description?: string | null;
  effectiveDate: string;
  oldValue?: JsonValue;
  newValue?: JsonValue;
}

/* ---------------------------- Shifts & Holidays -------------------------- */

export interface Shift {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  graceMinutes: number;
  workingDays: number[];
  isActive: boolean;
  employeeCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateShiftInput {
  name: string;
  startTime: string;
  endTime: string;
  breakMinutes?: number;
  graceMinutes?: number;
  workingDays?: number[];
  isActive?: boolean;
}

export interface Holiday {
  id: string;
  name: string;
  date: string;
  description: string | null;
  isOptional: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateHolidayInput {
  name: string;
  date: string;
  description?: string | null;
  isOptional?: boolean;
}

/* ------------------------------ Attendance ------------------------------- */

export interface AttendanceEmployee {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  fullName: string;
  departmentId: string | null;
  department: EmployeeRef | null;
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  employee: AttendanceEmployee;
  date: string;
  shiftId: string | null;
  shift: { id: string; name: string; startTime: string; endTime: string } | null;
  checkInAt: string | null;
  checkOutAt: string | null;
  status: AttendanceStatus;
  workedMinutes: number | null;
  lateMinutes: number;
  notes: string | null;
  markedByUserId: string | null;
  markedBy: { id: string; name: string; email: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface ManualMarkAttendanceInput {
  employeeId: string;
  date: string;
  status?: AttendanceStatus;
  checkInAt?: string | null;
  checkOutAt?: string | null;
  shiftId?: string | null;
  notes?: string | null;
}

export interface UpdateAttendanceInput {
  status?: AttendanceStatus;
  checkInAt?: string | null;
  checkOutAt?: string | null;
  shiftId?: string | null;
  notes?: string | null;
}

export interface AttendanceSummaryBucket {
  records: number;
  present: number;
  absent: number;
  late: number;
  halfDay: number;
  onLeave: number;
  holiday: number;
  workedMinutes: number;
  lateMinutes: number;
}

export interface AttendanceTotals extends AttendanceSummaryBucket {
  scheduledRecords: number;
  attendanceRate: number;
  absenceRate: number;
  punctualityRate: number;
}

export interface AttendanceSummary {
  from: string;
  to: string;
  totals: AttendanceSummaryBucket & { employees: number };
  byEmployee: Array<
    AttendanceSummaryBucket & {
      employeeId: string;
      employeeCode: string;
      fullName: string;
      departmentId: string | null;
    }
  >;
}

export interface AttendanceDepartmentBreakdown extends AttendanceTotals {
  departmentId: string | null;
  departmentName: string;
}

export interface AttendanceDayPoint extends AttendanceTotals {
  date: string;
}

export interface AttendanceAnalytics {
  from: string;
  to: string;
  totals: AttendanceTotals;
  byDepartment: AttendanceDepartmentBreakdown[];
  byDay: AttendanceDayPoint[];
}

/* --------------------------------- Leave --------------------------------- */

export interface LeaveType {
  id: string;
  name: string;
  code: string;
  description: string | null;
  defaultAnnualDays: number;
  isPaid: boolean;
  requiresApproval: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateLeaveTypeInput {
  name: string;
  code: string;
  description?: string | null;
  defaultAnnualDays?: number;
  isPaid?: boolean;
  requiresApproval?: boolean;
  isActive?: boolean;
}

export interface LeaveBalance {
  id: string;
  employeeId: string;
  employee: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    fullName: string;
    departmentId: string | null;
  };
  leaveTypeId: string;
  leaveType: { id: string; name: string; code: string };
  year: number;
  allocatedDays: number;
  usedDays: number;
  remainingDays: number;
  createdAt: string;
  updatedAt: string;
}

export interface LeaveBalancesMeResult {
  data: LeaveBalance[];
  meta: { total: number; count: number };
}

export interface UpsertLeaveBalanceInput {
  employeeId: string;
  leaveTypeId: string;
  year: number;
  allocatedDays: number;
}

export interface InitializeBalancesResult {
  year: number;
  created: number;
  employeeCount: number;
  leaveTypeCount: number;
}

export interface WorkflowStep {
  role: WorkflowRole;
  name?: string;
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  employee: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    fullName: string;
    departmentId: string | null;
    department: EmployeeRef | null;
    managerId: string | null;
  };
  leaveTypeId: string;
  leaveType: { id: string; name: string; code: string };
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string | null;
  status: LeaveRequestStatus;
  workflowId: string | null;
  workflow: {
    id: string;
    name: string;
    isActive: boolean;
    steps: WorkflowStep[];
  } | null;
  currentStep: number;
  currentStepRole: WorkflowRole | null;
  reviewedByUserId: string | null;
  reviewedBy: { id: string; name: string; email: string } | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApplyLeaveInput {
  leaveTypeId: string;
  startDate: string;
  endDate: string;
  reason?: string | null;
}

export interface ReviewLeaveInput {
  note?: string | null;
}

/* ------------------------------- Workflows ------------------------------- */

export interface Workflow {
  id: string;
  name: string;
  module: WorkflowModule;
  steps: WorkflowStep[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateWorkflowInput {
  name: string;
  module?: WorkflowModule;
  steps: WorkflowStep[];
  isActive?: boolean;
}

/* --------------------------------- Payroll ------------------------------- */

export interface SalaryComponent {
  id: string;
  name: string;
  type: SalaryComponentType;
  calculationType: CalculationType;
  fixedAmountCents: number;
  percentage: number | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSalaryComponentInput {
  name: string;
  type: SalaryComponentType;
  calculationType?: CalculationType;
  fixedAmountCents?: number;
  percentage?: number | null;
  isActive?: boolean;
}

export interface EmployeeSalary {
  id: string;
  employeeId: string;
  employee: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    fullName: string;
    departmentId: string | null;
    employmentStatus: EmploymentStatus;
    department: EmployeeRef | null;
  };
  baseSalaryCents: number;
  currency: string;
  effectiveFrom: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UpsertSalaryInput {
  baseSalaryCents: number;
  effectiveFrom: string;
  currency?: string;
  isActive?: boolean;
}

export interface PayrollRun {
  id: string;
  month: number;
  year: number;
  status: PayrollRunStatus;
  currency: string;
  totalGrossCents: number;
  totalDeductionsCents: number;
  totalNetCents: number;
  employeeCount: number;
  payslipCount: number;
  processedByUserId: string | null;
  processedBy: { id: string; name: string; email: string } | null;
  processedAt: string | null;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Payslip {
  id: string;
  payrollRunId: string;
  payrollRun: {
    id: string;
    year: number;
    month: number;
    status: PayrollRunStatus;
  };
  employeeId: string;
  employee: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    fullName: string;
    departmentId: string | null;
    department: EmployeeRef | null;
  };
  basicSalaryCents: number;
  grossSalaryCents: number;
  deductionsCents: number;
  netSalaryCents: number;
  currency: string;
  breakdown: JsonValue;
  status: PayslipStatus;
  issuedAt: string | null;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PayrollRunDetail extends PayrollRun {
  payslips: Payslip[];
}

export interface PayrollSummaryTotals {
  grossCents: number;
  deductionsCents: number;
  netCents: number;
  employeeCount: number;
  runs: number;
}

export interface PayrollSummary {
  year: number | null;
  totals: PayrollSummaryTotals;
  byStatus: Record<PayrollRunStatus, number>;
}

export interface PayrollMonthSnapshot {
  id: string;
  year: number;
  month: number;
  status: PayrollRunStatus;
  currency: string;
  grossCents: number;
  deductionsCents: number;
  netCents: number;
  employeeCount: number;
}

/* ------------------------------- Recruitment ----------------------------- */

export interface JobOpening {
  id: string;
  title: string;
  departmentId: string | null;
  department: EmployeeRef | null;
  designationId: string | null;
  designation: { id: string; title: string } | null;
  location: string | null;
  employmentType: EmploymentType;
  description: string;
  requirements: string | null;
  salaryMinCents: number | null;
  salaryMaxCents: number | null;
  currency: string;
  vacancies: number;
  status: JobStatus;
  closingDate: string | null;
  openedByUserId: string | null;
  openedBy: { id: string; name: string; email: string } | null;
  applicantCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateJobOpeningInput {
  title: string;
  departmentId?: string | null;
  designationId?: string | null;
  location?: string | null;
  employmentType?: EmploymentType;
  description: string;
  requirements?: string | null;
  salaryMinCents?: number | null;
  salaryMaxCents?: number | null;
  currency?: string;
  vacancies?: number;
  status?: JobStatus;
  closingDate?: string | null;
}

export interface Applicant {
  id: string;
  jobOpeningId: string;
  jobOpening: {
    id: string;
    title: string;
    status: JobStatus;
    departmentId: string | null;
    department: EmployeeRef | null;
  };
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone: string | null;
  stage: HiringStage;
  source: string | null;
  rating: number | null;
  notes: string | null;
  appliedAt: string;
  hiredAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateApplicantInput {
  jobOpeningId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  source?: string | null;
  rating?: number | null;
  notes?: string | null;
  appliedAt?: string;
}

export type UpdateJobOpeningInput = Partial<CreateJobOpeningInput>;
export interface UpdateApplicantInput {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string | null;
  source?: string | null;
  rating?: number | null;
  notes?: string | null;
}

export interface HiringStages {
  APPLIED: number;
  SCREENING: number;
  INTERVIEW: number;
  OFFER: number;
  HIRED: number;
  REJECTED: number;
}

export interface RecruitmentFunnel {
  jobOpeningId: string;
  title: string;
  status: JobStatus;
  vacancies: number;
  totalApplicants: number;
  hiredCount: number;
  openVacancies: number;
  stages: HiringStages;
}

/* ------------------------------ Performance ------------------------------ */

export interface PerformanceEmployeeSummary {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  fullName: string;
  departmentId: string | null;
  department: EmployeeRef | null;
}

export interface PerformanceReview {
  id: string;
  employeeId: string;
  employee: PerformanceEmployeeSummary;
  reviewerUserId: string | null;
  reviewer: { id: string; name: string; email: string } | null;
  cycleName: string;
  periodStart: string;
  periodEnd: string;
  overallRating: number | null;
  status: ReviewStatus;
  strengths: string | null;
  areasForImprovement: string | null;
  comments: string | null;
  submittedAt: string | null;
  completedAt: string | null;
  feedbackCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateReviewInput {
  employeeId: string;
  cycleName: string;
  periodStart: string;
  periodEnd: string;
  overallRating?: number | null;
  strengths?: string | null;
  areasForImprovement?: string | null;
  comments?: string | null;
}

export interface UpdateReviewInput {
  cycleName?: string;
  periodStart?: string;
  periodEnd?: string;
  overallRating?: number | null;
  strengths?: string | null;
  areasForImprovement?: string | null;
  comments?: string | null;
}

export interface Goal {
  id: string;
  employeeId: string;
  employee: PerformanceEmployeeSummary;
  title: string;
  description: string | null;
  dueDate: string | null;
  status: GoalStatus;
  progress: number;
  createdByUserId: string | null;
  createdBy: { id: string; name: string; email: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateGoalInput {
  employeeId: string;
  title: string;
  description?: string | null;
  dueDate?: string | null;
  status?: GoalStatus;
  progress?: number;
}

export interface UpdateGoalInput {
  title?: string;
  description?: string | null;
  dueDate?: string | null;
  status?: GoalStatus;
  progress?: number;
}

export interface Feedback {
  id: string;
  employeeId: string;
  employee: PerformanceEmployeeSummary;
  authorUserId: string;
  author: { id: string; name: string; email: string };
  reviewId: string | null;
  review: { id: string; cycleName: string; status: ReviewStatus } | null;
  type: FeedbackType;
  content: string;
  createdAt: string;
}

export interface CreateFeedbackInput {
  employeeId: string;
  reviewId?: string | null;
  type?: FeedbackType;
  content: string;
}

export interface UpdateFeedbackInput {
  type?: FeedbackType;
  content?: string;
}

/* ------------------------------- Documents ------------------------------- */

export interface DocumentRecord {
  id: string;
  name: string;
  originalName: string;
  mimeType: string;
  extension: string;
  sizeBytes: number;
  category: DocumentCategory;
  visibility: DocumentVisibility;
  deliveryType: DeliveryType;
  resourceType: ResourceType;
  format: string | null;
  width: number | null;
  height: number | null;
  secureUrl: string | null;
  metadata: JsonValue;
  employeeId: string | null;
  employee: {
    id: string;
    firstName: string;
    lastName: string;
    employeeCode: string;
  } | null;
  applicantId: string | null;
  applicant: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  uploadedByUserId: string;
  uploadedBy: {
    id: string;
    name: string;
    email: string;
    role: Role;
  };
  createdAt: string;
  updatedAt: string;
}

export interface SignedDownloadLink {
  url: string;
  expiresAt: string;
}

export interface AvatarUpdatedResult {
  avatarUrl: string;
}

/* ----------------------------- Notifications ----------------------------- */

export interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  data: JsonValue;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

/* ------------------------------- Audit logs ------------------------------ */

export interface AuditLog {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: JsonValue;
  ip: string | null;
  userAgent: string | null;
  actorUserId: string | null;
  actor: {
    id: string;
    name: string;
    email: string;
    role: Role;
  } | null;
  createdAt: string;
}

/* ------------------------------- Analytics ------------------------------- */

export interface HeadcountSnapshot {
  totalEmployees: number;
  activeOnDate: number;
  byStatus: Record<string, number>;
  newHiresThisMonth: number;
  exitsThisMonth: number;
}

export interface PerformanceDashboardSnapshot {
  pendingReviews: number;
  activeGoals: number;
}

export interface DashboardMetrics {
  asOf: string;
  timezone: string;
  headcount: HeadcountSnapshot;
  attendanceToday: AttendanceTotals;
  pendingLeaveRequests: number;
  openJobOpenings: number | null;
  totalApplicants: number | null;
  payrollCurrentMonth: PayrollMonthSnapshot | null;
  performance: PerformanceDashboardSnapshot | null;
}

export interface HeadcountGrowthPoint {
  period: string;
  startDate: string;
  endDate: string;
  hires: number;
  exits: number;
  headcount: number;
}

export interface HeadcountGrowthAnalytics {
  from: string;
  to: string;
  openingHeadcount: number;
  closingHeadcount: number;
  totalHires: number;
  totalExits: number;
  series: HeadcountGrowthPoint[];
}

export interface LeaveAnalytics {
  from: string;
  to: string;
  year: number;
  requests: {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
    cancelled: number;
    totalDays: number;
  };
  utilization: Array<{
    leaveTypeId: string;
    leaveTypeName: string;
    leaveTypeCode: string;
    allocatedDays: number;
    usedDays: number;
    remainingDays: number;
    utilizationRate: number;
    approvedDays: number;
    requests: number;
  }>;
  byDepartment: Array<{
    departmentId: string | null;
    departmentName: string;
    requests: number;
    approvedDays: number;
  }>;
}

export interface PayrollCostPoint {
  year: number;
  month: number;
  period: string;
  status: PayrollRunStatus | null;
  currency: string | null;
  grossCents: number;
  deductionsCents: number;
  netCents: number;
  employeeCount: number;
}

export interface PayrollAnalytics {
  from: string;
  to: string;
  totals: PayrollSummaryTotals;
  byStatus: Record<PayrollRunStatus, number>;
  series: PayrollCostPoint[];
}

export interface RecruitmentAnalytics {
  from: string;
  to: string;
  openings: {
    total: number;
    open: number;
    closed: number;
    onHold: number;
  };
  applicants: {
    total: number;
    stages: HiringStages;
  };
  hires: number;
  hireRate: number;
  averageTimeToHireDays: number | null;
  byOpening: RecruitmentFunnel[];
}

export interface PerformanceAnalytics {
  from: string;
  to: string;
  reviews: {
    total: number;
    byStatus: Record<ReviewStatus, number>;
    completionRate: number;
    averageRating: number | null;
  };
  goals: {
    total: number;
    byStatus: Record<GoalStatus, number>;
    averageProgress: number | null;
  };
  feedback: {
    total: number;
    byType: Record<FeedbackType, number>;
  };
}

export interface HeadcountReport {
  asOf: string;
  totalEmployees: number;
  byStatus: Record<EmploymentStatus, number>;
  byEmploymentType: Record<EmploymentType, number>;
  byDepartment: Array<{
    departmentId: string | null;
    departmentName: string;
    count: number;
  }>;
  byDesignation: Array<{
    designationId: string | null;
    designationTitle: string;
    count: number;
  }>;
}

/* --------------------------- Request additions --------------------------- */

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  organizationName: string;
  locale?: SupportedLocale;
}
export interface LoginInput {
  email: string;
  password: string;
}
export type LoginResult = AuthResult;
export interface GoogleCallbackInput {
  code: string;
  state: string;
}
export interface AuthSentResultWithToken {
  sent: boolean;
  devToken?: string;
}
export interface LoggedOutResult {
  loggedOut: boolean;
}
export interface AuthVerifiedResult {
  verified: boolean;
}
export interface AuthResetResult {
  reset: boolean;
}
export interface RevokedResult {
  revoked: boolean;
}
export interface UnreadCountResult {
  unreadCount: number;
}
export interface UpdateOrganizationInput {
  name?: string;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  address?: string | null;
}
export type UpdateOrganizationSettingsInput = Partial<OrganizationSettings>;
export interface UpdateLocaleInput {
  locale: SupportedLocale;
}
export interface UpdateAttendanceFormInput {
  status?: AttendanceStatus;
  checkInAt?: string | null;
  checkOutAt?: string | null;
  shiftId?: string | null;
  notes?: string | null;
}
export interface ChangeApplicantStageInput {
  stage: HiringStage;
  note?: string | null;
}
export interface UpdateGoalProgressInput {
  progress: number;
}
export interface CheckoutSessionInput {
  planCode: string;
  billingCycle: BillingCycle;
  currency?: string;
}
export interface ChangePlanInput {
  planCode: string;
  billingCycle: BillingCycle;
  currency?: string;
}
export interface CancelSubscriptionInput {
  immediate?: boolean;
}
export interface CreatePayrollRunInput {
  month: number;
  year: number;
}
export interface InitializeBalancesInput {
  year: number;
}
export interface RevokeSessionResult {
  revoked: boolean;
}
export interface UpdateDocumentInput {
  name?: string;
  category?: DocumentCategory;
}
export interface DeletedFlag {
  deleted: boolean;
}
export interface UserRecord extends PublicUser {
  lastLoginAt?: string | null;
  employee?: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    department: EmployeeRef | null;
  } | null;
}
export interface NotificationListQuery {
  page?: number;
  limit?: number;
  unreadOnly?: boolean;
  type?: string;
  search?: string;
  from?: string;
  to?: string;
  sortBy?: "createdAt" | "type" | "readAt";
  sortOrder?: SortOrder;
}
export interface CreatePlanInputWithCode extends CreatePlanInput {
  code: string;
}
export type UpdatePlanFields = UpdatePlanInput;
export interface UpdatePriceFields {
  amountCents?: number;
  stripePriceId?: string | null;
  isActive?: boolean;
}
