import type {
  Applicant,
  ChangeApplicantStageInput,
  CreateApplicantInput,
  CreateJobOpeningInput,
  DeletedFlag,
  EmploymentType,
  HiringStage,
  JobOpening,
  JobStatus,
  PaginationMeta,
  RecruitmentFunnel,
  SortOrder,
  UpdateApplicantInput,
  UpdateJobOpeningInput,
} from "@/types/api";
import { apiDelete, apiGet, apiGetWithMeta, apiPatch, apiPost } from "./client";

export interface JobOpeningListQuery {
  page?: number;
  limit?: number;
  search?: string;
  departmentId?: string;
  designationId?: string;
  status?: JobStatus;
  employmentType?: EmploymentType;
  sortBy?: "title" | "closingDate" | "createdAt" | "updatedAt";
  sortOrder?: SortOrder;
}

export function getJobOpenings(
  query?: JobOpeningListQuery,
): Promise<{ data: JobOpening[]; meta: PaginationMeta }> {
  return apiGetWithMeta<JobOpening[]>(
    "/recruitment/jobs",
    query as Record<string, string | number | boolean | undefined>,
  );
}

export function getJobOpening(id: string): Promise<JobOpening> {
  return apiGet<JobOpening>(`/recruitment/jobs/${encodeURIComponent(id)}`);
}

export function getJobFunnel(id: string): Promise<RecruitmentFunnel> {
  return apiGet<RecruitmentFunnel>(`/recruitment/jobs/${encodeURIComponent(id)}/funnel`);
}

export function createJobOpening(input: CreateJobOpeningInput): Promise<JobOpening> {
  return apiPost<JobOpening>("/recruitment/jobs", input);
}

export function updateJobOpening(
  id: string,
  input: Partial<UpdateJobOpeningInput>,
): Promise<JobOpening> {
  return apiPatch<JobOpening>(`/recruitment/jobs/${encodeURIComponent(id)}`, input);
}

export function deleteJobOpening(id: string): Promise<DeletedFlag> {
  return apiDelete<DeletedFlag>(`/recruitment/jobs/${encodeURIComponent(id)}`);
}

export interface ApplicantListQuery {
  page?: number;
  limit?: number;
  jobOpeningId?: string;
  stage?: HiringStage;
  source?: string;
  search?: string;
  sortBy?: "firstName" | "lastName" | "appliedAt" | "rating" | "stage" | "createdAt";
  sortOrder?: SortOrder;
}

export function getApplicants(
  query?: ApplicantListQuery,
): Promise<{ data: Applicant[]; meta: PaginationMeta }> {
  return apiGetWithMeta<Applicant[]>(
    "/recruitment/applicants",
    query as Record<string, string | number | boolean | undefined>,
  );
}

export function getApplicant(id: string): Promise<Applicant> {
  return apiGet<Applicant>(`/recruitment/applicants/${encodeURIComponent(id)}`);
}

export function createApplicant(input: CreateApplicantInput): Promise<Applicant> {
  return apiPost<Applicant>("/recruitment/applicants", input);
}

export function updateApplicant(
  id: string,
  input: UpdateApplicantInput,
): Promise<Applicant> {
  return apiPatch<Applicant>(`/recruitment/applicants/${encodeURIComponent(id)}`, input);
}

export function deleteApplicant(id: string): Promise<DeletedFlag> {
  return apiDelete<DeletedFlag>(`/recruitment/applicants/${encodeURIComponent(id)}`);
}

export function changeApplicantStage(
  id: string,
  input: ChangeApplicantStageInput,
): Promise<Applicant> {
  return apiPatch<Applicant>(`/recruitment/applicants/${encodeURIComponent(id)}/stage`, input);
}
