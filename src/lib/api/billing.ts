import type {
  AssignSubscriptionInput,
  ChangePlanInput,
  CheckoutSessionInput,
  CheckoutSessionView,
  PaginationMeta,
  PlatformPlan,
  PlatformPlanPrice,
  PlatformSubscription,
  PortalSessionView,
  PublicPlan,
  SubscriptionOverview,
  SubscriptionStatus,
  CancelSubscriptionInput,
  CreatePlanInput,
  CreatePriceInput,
  UpdatePlanInput,
  UpdatePriceInput,
} from "@/types/api";
import { apiDelete, apiGet, apiGetWithMeta, apiPatch, apiPost } from "./client";

/* --------------------------------- Plans -------------------------------- */

export function getPlans(): Promise<PublicPlan[]> {
  return apiGet<PublicPlan[]>("/plans");
}

export function getPlan(code: string): Promise<PublicPlan> {
  return apiGet<PublicPlan>(`/plans/${encodeURIComponent(code)}`);
}

/* ----------------------------- Subscription ----------------------------- */

export function getSubscription(): Promise<SubscriptionOverview> {
  return apiGet<SubscriptionOverview>("/subscription");
}

/* -------------------------------- Billing ------------------------------- */

export function createCheckoutSession(input: CheckoutSessionInput): Promise<CheckoutSessionView> {
  return apiPost<CheckoutSessionView>("/billing/checkout", input);
}

export function createPortalSession(): Promise<PortalSessionView> {
  return apiPost<PortalSessionView>("/billing/portal");
}

export function changePlan(input: ChangePlanInput): Promise<SubscriptionOverview> {
  return apiPost<SubscriptionOverview>("/billing/change-plan", input);
}

export function cancelSubscription(input: CancelSubscriptionInput = {}): Promise<SubscriptionOverview> {
  return apiPost<SubscriptionOverview>("/billing/cancel", input);
}

export function resumeSubscription(): Promise<SubscriptionOverview> {
  return apiPost<SubscriptionOverview>("/billing/resume");
}

/* ------------------------------- Platform ------------------------------- */

export function getPlatformPlans(): Promise<PlatformPlan[]> {
  return apiGet<PlatformPlan[]>("/platform/plans");
}

export function createPlatformPlan(input: CreatePlanInput): Promise<PlatformPlan> {
  return apiPost<PlatformPlan>("/platform/plans", input);
}

export function updatePlatformPlan(id: string, input: UpdatePlanInput): Promise<PlatformPlan> {
  return apiPatch<PlatformPlan>(`/platform/plans/${encodeURIComponent(id)}`, input);
}

export function deletePlatformPlan(id: string): Promise<DeletedPlanResult> {
  return apiDelete<DeletedPlanResult>(`/platform/plans/${encodeURIComponent(id)}`);
}

export function createPlatformPrice(
  planId: string,
  input: CreatePriceInput,
): Promise<PlatformPlanPrice> {
  return apiPost<PlatformPlanPrice>(
    `/platform/plans/${encodeURIComponent(planId)}/prices`,
    input,
  );
}

export function updatePlatformPrice(
  id: string,
  input: UpdatePriceInput,
): Promise<PlatformPlanPrice> {
  return apiPatch<PlatformPlanPrice>(`/platform/prices/${encodeURIComponent(id)}`, input);
}

export function deletePlatformPrice(id: string): Promise<DeletedPriceResult> {
  return apiDelete<DeletedPriceResult>(`/platform/prices/${encodeURIComponent(id)}`);
}

export interface PlatformSubscriptionQuery {
  page?: number;
  limit?: number;
  status?: SubscriptionStatus;
  planCode?: string;
}

export function getPlatformSubscriptions(
  query?: PlatformSubscriptionQuery,
): Promise<{ data: PlatformSubscription[]; meta: PaginationMeta }> {
  return apiGetWithMeta<PlatformSubscription[]>(
    "/platform/subscriptions",
    query as Record<string, string | number | boolean | undefined>,
  );
}

export function assignOrganizationSubscription(
  organizationId: string,
  input: AssignSubscriptionInput,
): Promise<SubscriptionOverview> {
  return apiPatch<SubscriptionOverview>(
    `/platform/organizations/${encodeURIComponent(organizationId)}/subscription`,
    input,
  );
}

export interface DeletedPlanResult {
  deleted: boolean;
}
export interface DeletedPriceResult {
  deleted: boolean;
}

