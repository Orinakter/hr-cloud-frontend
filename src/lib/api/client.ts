import type { ApiEnvelope, ApiErrorEnvelope, PaginationMeta } from "@/types/api";
import { getApiBaseUrl } from "@/lib/utils/env";
import { ApiError, NetworkError } from "./errors";

export type QueryValue = string | number | boolean | null | undefined;
export type QueryParams = Record<string, QueryValue>;

export interface ApiResult<T, M = PaginationMeta> {
  data: T;
  meta?: M;
  message: string;
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  query?: QueryParams;
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

export const AUTH_UNAUTHORIZED_EVENT = "hr-cloud:unauthorized";

const AUTH_NO_REFRESH_PREFIXES = [
  "/auth/refresh",
  "/auth/login",
  "/auth/register",
  "/auth/logout",
  "/auth/google",
  "/auth/verify-email",
  "/auth/resend-verification",
  "/auth/forgot-password",
  "/auth/reset-password",
] as const;

export function buildQueryString(query?: QueryParams): string {
  if (!query) {
    return "";
  }
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    search.append(key, String(value));
  }
  const serialized = search.toString();
  return serialized.length > 0 ? `?${serialized}` : "";
}

export function buildUrl(path: string, query?: QueryParams): string {
  const base = getApiBaseUrl();
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${base}${normalizedPath}${buildQueryString(query)}`;
}

function shouldAttemptRefresh(path: string): boolean {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return !AUTH_NO_REFRESH_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`) || normalized.startsWith(`${prefix}?`),
  );
}

function notifyUnauthorized(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(AUTH_UNAUTHORIZED_EVENT));
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSuccessEnvelope<T>(value: unknown): value is ApiEnvelope<T> {
  return (
    isRecord(value) &&
    value.success === true &&
    "data" in value &&
    typeof value.message === "string"
  );
}

function isErrorEnvelope(value: unknown): value is ApiErrorEnvelope {
  return (
    isRecord(value) &&
    value.success === false &&
    typeof value.message === "string" &&
    typeof value.statusCode === "number"
  );
}

async function parseResponseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function toApiError(response: Response, body: unknown): ApiError {
  if (isErrorEnvelope(body)) {
    return new ApiError({
      status: body.statusCode,
      code: body.code,
      message: body.message,
      errors: body.errors,
      requestId: body.requestId,
    });
  }
  return new ApiError({
    status: response.status,
    code: `HTTP_${response.status}`,
    message: response.statusText || "Request failed",
  });
}

let refreshPromise: Promise<boolean> | null = null;

/** Single-flight refresh; resolves true when the backend rotated session cookies. */
export function refreshSession(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = fetch(buildUrl("/auth/refresh"), {
      method: "POST",
      credentials: "include",
      headers: { Accept: "application/json" },
    })
      .then(async (response) => {
        if (response.ok) {
          return true;
        }
        await response.text().catch(() => "");
        return false;
      })
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

async function performRequest(path: string, options: RequestOptions): Promise<Response> {
  const { method = "GET", body, query, signal, headers } = options;
  const requestHeaders: Record<string, string> = {
    Accept: "application/json",
    ...headers,
  };
  let requestBody: BodyInit | undefined;
  if (body !== undefined) {
    if (body instanceof FormData) {
      requestBody = body;
    } else {
      requestHeaders["Content-Type"] = "application/json";
      requestBody = JSON.stringify(body);
    }
  }

  try {
    return await fetch(buildUrl(path, query), {
      method,
      credentials: "include",
      headers: requestHeaders,
      body: requestBody,
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    throw new NetworkError();
  }
}

/** Core request helper returning the full success envelope data + meta. */
export async function apiRequest<T, M = PaginationMeta>(
  path: string,
  options: RequestOptions = {},
): Promise<ApiResult<T, M>> {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  let response = await performRequest(normalizedPath, options);

  if (response.status === 401 && shouldAttemptRefresh(normalizedPath)) {
    const refreshed = await refreshSession();
    if (refreshed) {
      response = await performRequest(normalizedPath, options);
    }
    if (!refreshed || response.status === 401) {
      notifyUnauthorized();
    }
  }

  const payload = await parseResponseBody(response);

  if (!response.ok) {
    throw toApiError(response, payload);
  }

  if (response.status === 204) {
    return { data: undefined as T, message: "" };
  }

  if (payload === undefined) {
    return { data: undefined as T, message: "" };
  }

  if (isRecord(payload) && payload.success === true && "data" in payload && typeof payload.message === "string") {
    return {
      data: payload.data as T,
      meta: payload.meta as M | undefined,
      message: payload.message,
    };
  }

  throw new ApiError({
    status: response.status,
    code: "INVALID_RESPONSE",
    message: "The server returned an unexpected response format.",
  });
}

export async function apiGet<T>(
  path: string,
  query?: QueryParams,
  signal?: AbortSignal,
): Promise<T> {
  const result = await apiRequest<T>(path, { method: "GET", query, signal });
  return result.data;
}

export async function apiGetWithMeta<T>(
  path: string,
  query?: QueryParams,
  signal?: AbortSignal,
): Promise<{ data: T; meta: PaginationMeta }> {
  const result = await apiRequest<T>(path, { method: "GET", query, signal });
  return {
    data: result.data,
    meta: result.meta ?? {
      page: 1,
      limit: Array.isArray(result.data) ? result.data.length : 0,
      total: Array.isArray(result.data) ? result.data.length : 0,
      totalPages: 1,
    },
  };
}

export async function apiPost<T>(path: string, body?: unknown, query?: QueryParams): Promise<T> {
  const result = await apiRequest<T>(path, { method: "POST", body, query });
  return result.data;
}

export async function apiPatch<T>(path: string, body?: unknown): Promise<T> {
  const result = await apiRequest<T>(path, { method: "PATCH", body });
  return result.data;
}

export async function apiPut<T>(path: string, body?: unknown): Promise<T> {
  const result = await apiRequest<T>(path, { method: "PUT", body });
  return result.data;
}

export async function apiDelete<T = { deleted: boolean }>(path: string): Promise<T> {
  const result = await apiRequest<T>(path, { method: "DELETE" });
  return result.data;
}

export interface ApiUploadOptions {
  method?: "POST" | "PUT";
  file: File;
  fieldName?: string;
  fields?: Record<string, string>;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}

/**
 * Multipart upload using XMLHttpRequest to surface upload progress.
 * Refreshes the session once on 401 and retries.
 */
export async function apiUpload<T>(path: string, options: ApiUploadOptions): Promise<T> {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const attempt = (): Promise<{ status: number; body: unknown }> =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open(options.method ?? "POST", buildUrl(normalizedPath), true);
      xhr.withCredentials = true;
      xhr.setRequestHeader("Accept", "application/json");
      if (options.signal) {
        options.signal.addEventListener("abort", () => xhr.abort(), { once: true });
      }
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && options.onProgress) {
          options.onProgress(Math.round((event.loaded / event.total) * 100));
        }
      };
      xhr.onerror = () => reject(new NetworkError());
      xhr.onabort = () => reject(new DOMException("Upload aborted", "AbortError"));
      xhr.onload = () => {
        let parsed: unknown = undefined;
        if (xhr.responseText.length > 0) {
          try {
            parsed = JSON.parse(xhr.responseText) as unknown;
          } catch {
            parsed = xhr.responseText;
          }
        }
        resolve({ status: xhr.status, body: parsed });
      };
      const form = new FormData();
      if (options.fields) {
        for (const [key, value] of Object.entries(options.fields)) {
          form.append(key, value);
        }
      }
      form.append(options.fieldName ?? "file", options.file);
      xhr.send(form);
    });

  let result = await attempt();
  if (result.status === 401 && shouldAttemptRefresh(normalizedPath)) {
    const refreshed = await refreshSession();
    if (refreshed) {
      result = await attempt();
    }
    if (!refreshed || result.status === 401) {
      notifyUnauthorized();
    }
  }

  if (result.status < 200 || result.status >= 300) {
    const fakeResponse = new Response(null, { status: result.status });
    throw toApiError(fakeResponse, result.body);
  }
  if (isSuccessEnvelope<T>(result.body)) {
    return result.body.data;
  }
  throw new ApiError({
    status: result.status,
    code: "INVALID_RESPONSE",
    message: "The server returned an unexpected response format.",
  });
}
