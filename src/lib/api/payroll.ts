import type {
  CreatePayrollRunInput,
  CreateSalaryComponentInput,
  DeletedFlag,
  EmployeeSalary,
  PaginationMeta,
  PayrollRun,
  PayrollRunDetail,
  PayrollRunStatus,
  PayrollSummary,
  Payslip,
  PayslipStatus,
  SalaryComponent,
  SalaryComponentType,
  SortOrder,
  UpsertSalaryInput,
} from "@/types/api";
import { apiDelete, apiGet, apiGetWithMeta, apiPatch, apiPost, apiPut } from "./client";

export function getPayrollSummary(year?: number): Promise<PayrollSummary> {
  return apiGet<PayrollSummary>("/payroll/summary", { year });
}

export interface SalaryComponentListQuery {
  page?: number;
  limit?: number;
  search?: string;
  type?: SalaryComponentType;
  isActive?: boolean;
  sortBy?: "name" | "type" | "createdAt" | "updatedAt";
  sortOrder?: SortOrder;
}

export function getSalaryComponents(
  query?: SalaryComponentListQuery,
): Promise<{ data: SalaryComponent[]; meta: PaginationMeta }> {
  return apiGetWithMeta<SalaryComponent[]>(
    "/payroll/components",
    query as Record<string, string | number | boolean | undefined>,
  );
}

export function getSalaryComponent(id: string): Promise<SalaryComponent> {
  return apiGet<SalaryComponent>(`/payroll/components/${encodeURIComponent(id)}`);
}

export function createSalaryComponent(input: CreateSalaryComponentInput): Promise<SalaryComponent> {
  return apiPost<SalaryComponent>("/payroll/components", input);
}

export function updateSalaryComponent(
  id: string,
  input: Partial<CreateSalaryComponentInput>,
): Promise<SalaryComponent> {
  return apiPatch<SalaryComponent>(`/payroll/components/${encodeURIComponent(id)}`, input);
}

export function deleteSalaryComponent(id: string): Promise<DeletedFlag> {
  return apiDelete<DeletedFlag>(`/payroll/components/${encodeURIComponent(id)}`);
}

export interface SalaryListQuery {
  page?: number;
  limit?: number;
  search?: string;
  departmentId?: string;
  isActive?: boolean;
  sortBy?: "baseSalaryCents" | "effectiveFrom" | "createdAt" | "updatedAt";
  sortOrder?: SortOrder;
}

export function getMySalary(): Promise<EmployeeSalary> {
  return apiGet<EmployeeSalary>("/payroll/salaries/me");
}

export function getSalaries(
  query?: SalaryListQuery,
): Promise<{ data: EmployeeSalary[]; meta: PaginationMeta }> {
  return apiGetWithMeta<EmployeeSalary[]>(
    "/payroll/salaries",
    query as Record<string, string | number | boolean | undefined>,
  );
}

export function getEmployeeSalary(employeeId: string): Promise<EmployeeSalary> {
  return apiGet<EmployeeSalary>(`/payroll/salaries/${encodeURIComponent(employeeId)}`);
}

export function upsertEmployeeSalary(
  employeeId: string,
  input: UpsertSalaryInput,
): Promise<EmployeeSalary> {
  return apiPut<EmployeeSalary>(`/payroll/salaries/${encodeURIComponent(employeeId)}`, input);
}

export interface PayrollRunListQuery {
  page?: number;
  limit?: number;
  year?: number;
  month?: number;
  status?: PayrollRunStatus;
  sortBy?: "year" | "month" | "createdAt" | "totalNetCents";
  sortOrder?: SortOrder;
}

export function getPayrollRuns(
  query?: PayrollRunListQuery,
): Promise<{ data: PayrollRun[]; meta: PaginationMeta }> {
  return apiGetWithMeta<PayrollRun[]>(
    "/payroll/runs",
    query as Record<string, string | number | boolean | undefined>,
  );
}

export function createPayrollRun(input: CreatePayrollRunInput): Promise<PayrollRunDetail> {
  return apiPost<PayrollRunDetail>("/payroll/runs", input);
}

export function getPayrollRun(id: string): Promise<PayrollRunDetail> {
  return apiGet<PayrollRunDetail>(`/payroll/runs/${encodeURIComponent(id)}`);
}

export function processPayrollRun(id: string): Promise<PayrollRunDetail> {
  return apiPost<PayrollRunDetail>(`/payroll/runs/${encodeURIComponent(id)}/process`);
}

export function payPayrollRun(id: string): Promise<PayrollRunDetail> {
  return apiPost<PayrollRunDetail>(`/payroll/runs/${encodeURIComponent(id)}/pay`);
}

export function cancelPayrollRun(id: string): Promise<PayrollRunDetail> {
  return apiPost<PayrollRunDetail>(`/payroll/runs/${encodeURIComponent(id)}/cancel`);
}

export interface MyPayslipsQuery {
  page?: number;
  limit?: number;
  year?: number;
  month?: number;
}

export function getMyPayslips(
  query?: MyPayslipsQuery,
): Promise<{ data: Payslip[]; meta: PaginationMeta }> {
  return apiGetWithMeta<Payslip[]>(
    "/payroll/payslips/me",
    query as Record<string, string | number | boolean | undefined>,
  );
}

export interface PayslipListQuery {
  page?: number;
  limit?: number;
  employeeId?: string;
  payrollRunId?: string;
  year?: number;
  month?: number;
  status?: PayslipStatus;
  sortBy?: "createdAt" | "netSalaryCents" | "grossSalaryCents";
  sortOrder?: SortOrder;
}

export function getPayslips(
  query?: PayslipListQuery,
): Promise<{ data: Payslip[]; meta: PaginationMeta }> {
  return apiGetWithMeta<Payslip[]>(
    "/payroll/payslips",
    query as Record<string, string | number | boolean | undefined>,
  );
}

export function getPayslip(id: string): Promise<Payslip> {
  return apiGet<Payslip>(`/payroll/payslips/${encodeURIComponent(id)}`);
}
