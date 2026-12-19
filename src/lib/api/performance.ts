import type {
  CreateFeedbackInput,
  CreateGoalInput,
  CreateReviewInput,
  DeletedFlag,
  Feedback,
  FeedbackType,
  Goal,
  GoalStatus,
  PaginationMeta,
  PerformanceReview,
  ReviewStatus,
  SortOrder,
  UpdateFeedbackInput,
  UpdateGoalInput,
  UpdateGoalProgressInput,
  UpdateReviewInput,
} from "@/types/api";
import { apiDelete, apiGet, apiGetWithMeta, apiPatch, apiPost } from "./client";

export interface ReviewListQuery {
  page?: number;
  limit?: number;
  employeeId?: string;
  departmentId?: string;
  cycleName?: string;
  status?: ReviewStatus;
  year?: number;
  sortBy?: "cycleName" | "periodStart" | "overallRating" | "status" | "createdAt";
  sortOrder?: SortOrder;
}

export function getMyReviews(query?: {
  page?: number;
  limit?: number;
  status?: ReviewStatus;
  cycleName?: string;
  year?: number;
}): Promise<{ data: PerformanceReview[]; meta: PaginationMeta }> {
  return apiGetWithMeta<PerformanceReview[]>(
    "/performance/reviews/me",
    query as Record<string, string | number | boolean | undefined>,
  );
}

export function getReviews(
  query?: ReviewListQuery,
): Promise<{ data: PerformanceReview[]; meta: PaginationMeta }> {
  return apiGetWithMeta<PerformanceReview[]>(
    "/performance/reviews",
    query as Record<string, string | number | boolean | undefined>,
  );
}

export function getReview(id: string): Promise<PerformanceReview> {
  return apiGet<PerformanceReview>(`/performance/reviews/${encodeURIComponent(id)}`);
}

export function createReview(input: CreateReviewInput): Promise<PerformanceReview> {
  return apiPost<PerformanceReview>("/performance/reviews", input);
}

export function updateReview(
  id: string,
  input: Partial<UpdateReviewInput>,
): Promise<PerformanceReview> {
  return apiPatch<PerformanceReview>(`/performance/reviews/${encodeURIComponent(id)}`, input);
}

export function deleteReview(id: string): Promise<DeletedFlag> {
  return apiDelete<DeletedFlag>(`/performance/reviews/${encodeURIComponent(id)}`);
}

export function submitReview(id: string): Promise<PerformanceReview> {
  return apiPost<PerformanceReview>(`/performance/reviews/${encodeURIComponent(id)}/submit`);
}

export function completeReview(id: string): Promise<PerformanceReview> {
  return apiPost<PerformanceReview>(`/performance/reviews/${encodeURIComponent(id)}/complete`);
}

export interface GoalListQuery {
  page?: number;
  limit?: number;
  employeeId?: string;
  departmentId?: string;
  status?: GoalStatus;
  search?: string;
  sortBy?: "title" | "dueDate" | "status" | "progress" | "createdAt";
  sortOrder?: SortOrder;
}

export function getMyGoals(query?: {
  page?: number;
  limit?: number;
  status?: GoalStatus;
  search?: string;
}): Promise<{ data: Goal[]; meta: PaginationMeta }> {
  return apiGetWithMeta<Goal[]>(
    "/performance/goals/me",
    query as Record<string, string | number | boolean | undefined>,
  );
}

export function getGoals(
  query?: GoalListQuery,
): Promise<{ data: Goal[]; meta: PaginationMeta }> {
  return apiGetWithMeta<Goal[]>(
    "/performance/goals",
    query as Record<string, string | number | boolean | undefined>,
  );
}

export function getGoal(id: string): Promise<Goal> {
  return apiGet<Goal>(`/performance/goals/${encodeURIComponent(id)}`);
}

export function createGoal(input: CreateGoalInput): Promise<Goal> {
  return apiPost<Goal>("/performance/goals", input);
}

export function updateGoal(id: string, input: UpdateGoalInput): Promise<Goal> {
  return apiPatch<Goal>(`/performance/goals/${encodeURIComponent(id)}`, input);
}

export function deleteGoal(id: string): Promise<DeletedFlag> {
  return apiDelete<DeletedFlag>(`/performance/goals/${encodeURIComponent(id)}`);
}

export function updateGoalProgress(id: string, input: UpdateGoalProgressInput): Promise<Goal> {
  return apiPatch<Goal>(`/performance/goals/${encodeURIComponent(id)}/progress`, input);
}

export interface FeedbackListQuery {
  page?: number;
  limit?: number;
  employeeId?: string;
  departmentId?: string;
  reviewId?: string;
  type?: FeedbackType;
  sortBy?: "createdAt" | "type";
  sortOrder?: SortOrder;
}

export function getMyFeedback(query?: {
  page?: number;
  limit?: number;
  type?: FeedbackType;
}): Promise<{ data: Feedback[]; meta: PaginationMeta }> {
  return apiGetWithMeta<Feedback[]>(
    "/performance/feedback/me",
    query as Record<string, string | number | boolean | undefined>,
  );
}

export function getFeedbackList(
  query?: FeedbackListQuery,
): Promise<{ data: Feedback[]; meta: PaginationMeta }> {
  return apiGetWithMeta<Feedback[]>(
    "/performance/feedback",
    query as Record<string, string | number | boolean | undefined>,
  );
}

export function getFeedback(id: string): Promise<Feedback> {
  return apiGet<Feedback>(`/performance/feedback/${encodeURIComponent(id)}`);
}

export function createFeedback(input: CreateFeedbackInput): Promise<Feedback> {
  return apiPost<Feedback>("/performance/feedback", input);
}

export function updateFeedback(id: string, input: UpdateFeedbackInput): Promise<Feedback> {
  return apiPatch<Feedback>(`/performance/feedback/${encodeURIComponent(id)}`, input);
}

export function deleteFeedback(id: string): Promise<DeletedFlag> {
  return apiDelete<DeletedFlag>(`/performance/feedback/${encodeURIComponent(id)}`);
}
