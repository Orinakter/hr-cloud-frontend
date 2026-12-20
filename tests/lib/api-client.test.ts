import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AUTH_UNAUTHORIZED_EVENT,
  apiGet,
  apiGetWithMeta,
  apiRequest,
  buildQueryString,
  buildUrl,
} from "@/lib/api/client";
import { ApiError, NetworkError } from "@/lib/api/errors";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function success<T>(data: T, meta?: unknown): Response {
  return jsonResponse({
    success: true,
    statusCode: 200,
    message: "OK",
    code: "OK",
    data,
    ...(meta ? { meta } : {}),
  });
}

function failure(status: number, code: string, message: string, errors?: unknown): Response {
  return jsonResponse(
    { success: false, statusCode: status, code, message, ...(errors ? { errors } : {}) },
    status,
  );
}

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("API client URL helpers", () => {
  it("serializes query parameters omitting empty values", () => {
    expect(
      buildQueryString({ page: 2, search: "", status: undefined, isActive: true, empty: null }),
    ).toBe("?page=2&isActive=true");
  });

  it("encodes special characters", () => {
    expect(buildQueryString({ search: "a b&c" })).toBe("?search=a+b%26c");
  });

  it("builds versioned API urls", () => {
    expect(buildUrl("/plans")).toMatch(/\/api\/v1\/plans$/);
    expect(buildUrl("plans", { page: 1 })).toMatch(/\/api\/v1\/plans\?page=1$/);
  });
});

describe("API client requests", () => {
  it("parses success envelopes and includes credentials", async () => {
    fetchMock.mockResolvedValueOnce(success({ id: "u1", name: "Ayesha" }));
    const data = await apiGet<{ id: string; name: string }>("/users/u1");
    expect(data).toEqual({ id: "u1", name: "Ayesha" });
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(String(url)).toMatch(/\/api\/v1\/users\/u1$/);
    expect(init?.credentials).toBe("include");
    expect(init?.method).toBe("GET");
  });

  it("returns pagination metadata with apiGetWithMeta", async () => {
    const meta = { page: 2, limit: 20, total: 45, totalPages: 3 };
    fetchMock.mockResolvedValueOnce(success([{ id: "e1" }], meta));
    const result = await apiGetWithMeta<Array<{ id: string }>>("/employees", { page: 2 });
    expect(result.data).toEqual([{ id: "e1" }]);
    expect(result.meta).toEqual(meta);
  });

  it("throws ApiError from error envelopes", async () => {
    fetchMock.mockResolvedValueOnce(
      failure(409, "EMAIL_EXISTS", "Email already exists", [{ path: "email", message: "Taken" }]),
    );
    await expect(apiGet("/users", undefined)).rejects.toMatchObject({
      status: 409,
      code: "EMAIL_EXISTS",
      message: "Email already exists",
    });
    try {
      fetchMock.mockResolvedValueOnce(failure(400, "VALIDATION", "Invalid input"));
      await apiRequest("/departments", { method: "POST", body: { name: "" } });
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).code).toBe("VALIDATION");
    }
  });

  it("throws ApiError on malformed success payloads", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ hello: "world" }));
    await expect(apiGet("/plans")).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  });

  it("throws NetworkError when fetch rejects", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("failed to fetch"));
    await expect(apiGet("/plans")).rejects.toBeInstanceOf(NetworkError);
  });

  it("serializes JSON bodies for POST requests", async () => {
    fetchMock.mockResolvedValueOnce(success({ id: "d1" }));
    await apiRequest("/departments", { method: "POST", body: { name: "Engineering" } });
    const [, init] = fetchMock.mock.calls[0] ?? [];
    expect(init?.body).toBe(JSON.stringify({ name: "Engineering" }));
    expect((init?.headers as Record<string, string>)["Content-Type"]).toBe("application/json");
  });
});

describe("API client session refresh", () => {
  it("refreshes once on 401 and retries the original request", async () => {
    fetchMock
      .mockResolvedValueOnce(failure(401, "TOKEN_EXPIRED", "Access token expired"))
      .mockResolvedValueOnce(success({ refreshed: true }))
      .mockResolvedValueOnce(success([{ id: "emp1" }]));

    const data = await apiGet<Array<{ id: string }>>("/employees");
    expect(data).toEqual([{ id: "emp1" }]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const refreshCall = fetchMock.mock.calls[1];
    expect(String(refreshCall?.[0])).toMatch(/\/api\/v1\/auth\/refresh$/);
    expect(refreshCall?.[1]?.method).toBe("POST");
    expect(refreshCall?.[1]?.credentials).toBe("include");
  });

  it("uses a single refresh request for concurrent 401 responses", async () => {
    let refreshCalls = 0;
    let firstAttempts = 0;
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/auth/refresh")) {
        refreshCalls += 1;
        return success({ refreshed: true });
      }
      const attemptKey = url;
      // Track by call order per endpoint via a simple map on the URL using async local in closure
      const seen = attemptCounts.get(attemptKey) ?? 0;
      attemptCounts.set(attemptKey, seen + 1);
      firstAttempts += 1;
      if (seen === 0) {
        return failure(401, "TOKEN_EXPIRED", "Access token expired");
      }
      return success({ ok: attemptKey });
    });
    const attemptCounts = new Map<string, number>();

    const [a, b] = await Promise.all([
      apiGet<{ ok: string }>("/employees/a"),
      apiGet<{ ok: string }>("/employees/b"),
    ]);
    expect(a).toEqual({ ok: expect.stringContaining("/employees/a") });
    expect(b).toEqual({ ok: expect.stringContaining("/employees/b") });
    expect(refreshCalls).toBe(1);
    expect(firstAttempts).toBe(4);
  });

  it("emits unauthorized when refresh fails", async () => {
    const listener = vi.fn();
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, listener);
    fetchMock
      .mockResolvedValueOnce(failure(401, "TOKEN_EXPIRED", "Access token expired"))
      .mockResolvedValueOnce(failure(401, "REFRESH_INVALID", "Refresh token invalid"));

    await expect(apiGet("/employees")).rejects.toMatchObject({ status: 401 });
    expect(listener).toHaveBeenCalledTimes(1);
    window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, listener);
  });

  it("emits unauthorized and stops retrying when the refreshed request still returns 401", async () => {
    const listener = vi.fn();
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, listener);
    fetchMock
      .mockResolvedValueOnce(failure(401, "TOKEN_EXPIRED", "Access token expired"))
      .mockResolvedValueOnce(success({ refreshed: true }))
      .mockResolvedValueOnce(failure(401, "AUTH_REQUIRED", "Authentication is required"));

    await expect(apiGet("/employees")).rejects.toMatchObject({ status: 401 });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(listener).toHaveBeenCalledTimes(1);
    window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, listener);
  });

  it("does not attempt refresh for auth endpoints", async () => {
    fetchMock.mockResolvedValueOnce(failure(401, "INVALID_CREDENTIALS", "Invalid credentials"));
    await expect(
      apiRequest("/auth/login", { method: "POST", body: { email: "a@b.com", password: "x" } }),
    ).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
