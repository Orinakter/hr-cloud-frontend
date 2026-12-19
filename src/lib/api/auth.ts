import type {
  AuthResetResult,
  AuthSentResult,
  AuthVerifiedResult,
  GoogleAuthResult,
  GoogleCallbackInput,
  GoogleStartResult,
  LoggedOutResult,
  LoginInput,
  LoginResult,
  MeData,
  RegisterInput,
  RegisterResult,
  RevokeSessionResult,
  SessionInfo,
  SupportedLocale,
  UpdateLocaleInput,
} from "@/types/api";
import { apiDelete, apiGet, apiPost, apiPatch, apiRequest } from "./client";

export function login(input: LoginInput): Promise<LoginResult> {
  return apiPost<LoginResult>("/auth/login", input);
}

export function register(input: RegisterInput): Promise<RegisterResult> {
  return apiPost<RegisterResult>("/auth/register", input);
}

export function getMe(): Promise<MeData> {
  return apiGet<MeData>("/auth/me");
}

export function logout(allDevices = false): Promise<LoggedOutResult> {
  return apiPost<LoggedOutResult>("/auth/logout", allDevices ? { allDevices: true } : {});
}

export function verifyEmail(token: string): Promise<AuthVerifiedResult> {
  return apiPost<AuthVerifiedResult>("/auth/verify-email", { token });
}

export function resendVerification(email: string): Promise<AuthSentResult> {
  return apiPost<AuthSentResult>("/auth/resend-verification", { email });
}

export function forgotPassword(email: string): Promise<AuthSentResult> {
  return apiPost<AuthSentResult>("/auth/forgot-password", { email });
}

export function resetPassword(token: string, password: string): Promise<AuthResetResult> {
  return apiPost<AuthResetResult>("/auth/reset-password", { token, password });
}

export function googleCallback(input: GoogleCallbackInput): Promise<GoogleAuthResult> {
  return apiPost<GoogleAuthResult>("/auth/google/callback", input);
}

/** Returns the backend-generated Google authorization URL (mode=json). */
export function startGoogleOAuth(options?: {
  redirect?: string;
  organizationName?: string;
}): Promise<GoogleStartResult> {
  const query: Record<string, string> = { mode: "json" };
  if (options?.redirect) {
    query.redirect = options.redirect;
  }
  if (options?.organizationName) {
    query.organizationName = options.organizationName;
  }
  return apiGet<GoogleStartResult>("/auth/google", query);
}

export function getSessions(): Promise<SessionInfo[]> {
  return apiGet<SessionInfo[]>("/auth/sessions");
}

export function revokeSession(familyId: string): Promise<RevokeSessionResult> {
  return apiDelete<RevokeSessionResult>(`/auth/sessions/${encodeURIComponent(familyId)}`);
}

export function updateLocale(locale: SupportedLocale): Promise<MeData["user"]> {
  const input: UpdateLocaleInput = { locale };
  return apiPatch<MeData["user"]>("/users/me/locale", input);
}

/** Fetches a raw session-refresh attempt using the shared api client result. */
export async function refreshAuthToken(): Promise<MeData["user"] | null> {
  const result = await apiRequest<{ user: MeData["user"] }>("/auth/refresh", { method: "POST" });
  return result.data?.user ?? null;
}
