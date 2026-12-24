#!/usr/bin/env node
/**
 * Optional live API smoke test for HR Cloud.
 *
 * Environment:
 * - SMOKE_API_URL: backend base URL or full /api/v1 URL (default http://localhost:5000/api/v1)
 * - SMOKE_EMAIL / SMOKE_PASSWORD: optional credentials for authenticated /auth/me check
 * - SMOKE_TIMEOUT_MS: per-request timeout in milliseconds (default 10000)
 *
 * Secrets are never printed. The script exits with code 1 when any check fails.
 */

const DEFAULT_API_BASE_URL = "http://localhost:5000/api/v1";
const { SMOKE_API_URL, SMOKE_EMAIL, SMOKE_PASSWORD, SMOKE_TIMEOUT_MS } = process.env;
const REQUEST_TIMEOUT_MS = Number(SMOKE_TIMEOUT_MS) > 0 ? Number(SMOKE_TIMEOUT_MS) : 10000;

function trimTrailingSlash(value) {
  return value.replace(/\/+$/, "");
}

function normalizeApiBaseUrl(raw) {
  const trimmed = trimTrailingSlash((raw ?? "").trim() || DEFAULT_API_BASE_URL);
  return trimmed.endsWith("/api/v1") ? trimmed : `${trimmed}/api/v1`;
}

function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function request(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    const text = await response.text();
    let body;
    if (text.length > 0) {
      try {
        body = JSON.parse(text);
      } catch {
        body = undefined;
      }
    }
    return { response, body };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error(`Request timed out after ${REQUEST_TIMEOUT_MS}ms`);
    }
    const message = error instanceof Error ? error.message : "unknown error";
    throw new Error(`Request failed: ${message}`);
  } finally {
    clearTimeout(timer);
  }
}

function assertSuccessEnvelope(result, label, expectedStatus = 200) {
  const { response, body } = result;
  if (response.status !== expectedStatus) {
    const code = isRecord(body) && typeof body.code === "string" ? ` (${body.code})` : "";
    throw new Error(`${label}: expected HTTP ${expectedStatus}, got ${response.status}${code}`);
  }
  if (
    !isRecord(body) ||
    body.success !== true ||
    typeof body.message !== "string" ||
    !("data" in body)
  ) {
    throw new Error(`${label}: response was not a valid success envelope`);
  }
  return body;
}

const apiBaseUrl = normalizeApiBaseUrl(SMOKE_API_URL);
const origin = apiBaseUrl.replace(/\/api\/v1$/, "");
const checks = [];

async function runCheck(name, fn) {
  try {
    const detail = await fn();
    checks.push({ name, ok: true });
    console.log(`PASS ${name}${detail ? ` - ${detail}` : ""}`);
  } catch (error) {
    checks.push({ name, ok: false });
    const message = error instanceof Error ? error.message : "unknown error";
    console.error(`FAIL ${name} - ${message}`);
  }
}

async function main() {
  console.log(`HR Cloud API smoke test against ${apiBaseUrl}`);

  await runCheck("GET /health", async () => {
    const result = await request(`${origin}/health`, {
      headers: { Accept: "application/json" },
    });
    const body = assertSuccessEnvelope(result, "/health");
    if (!isRecord(body.data) || typeof body.data.status !== "string") {
      throw new Error("/health: missing data.status");
    }
    return `code=${typeof body.code === "string" ? body.code : "UNKNOWN"} status=${body.data.status}`;
  });

  await runCheck("GET /api/v1/plans", async () => {
    const result = await request(`${apiBaseUrl}/plans`, {
      headers: { Accept: "application/json" },
    });
    const body = assertSuccessEnvelope(result, "/plans");
    if (!Array.isArray(body.data)) {
      throw new Error("/plans: data must be an array");
    }
    for (const [index, plan] of body.data.entries()) {
      if (
        !isRecord(plan) ||
        typeof plan.id !== "string" ||
        typeof plan.code !== "string" ||
        typeof plan.name !== "string" ||
        !Array.isArray(plan.prices)
      ) {
        throw new Error(`/plans: plan at index ${index} does not match the public plan contract`);
      }
    }
    return `${body.data.length} plan(s)`;
  });

  const email = SMOKE_EMAIL?.trim();
  const password = SMOKE_PASSWORD;
  if (!email || !password) {
    console.log("SKIP authenticated smoke - set SMOKE_EMAIL and SMOKE_PASSWORD to enable");
  } else {
    let cookies = [];

    await runCheck("POST /api/v1/auth/login", async () => {
      const result = await request(`${apiBaseUrl}/auth/login`, {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const body = assertSuccessEnvelope(result, "/auth/login");
      if (!isRecord(body.data) || !isRecord(body.data.user) || typeof body.data.user.id !== "string") {
        throw new Error("/auth/login: missing data.user");
      }
      const setCookies =
        typeof result.response.headers.getSetCookie === "function"
          ? result.response.headers.getSetCookie()
          : [];
      cookies = setCookies
        .map((cookie) => cookie.split(";")[0]?.trim() ?? "")
        .filter((cookie) => cookie.length > 0);
      if (cookies.length === 0) {
        throw new Error("/auth/login: no session cookies were set");
      }
      return `${cookies.length} session cookie(s) set`;
    });

    if (cookies.length > 0) {
      await runCheck("GET /api/v1/auth/me", async () => {
        const result = await request(`${apiBaseUrl}/auth/me`, {
          headers: { Accept: "application/json", Cookie: cookies.join("; ") },
        });
        const body = assertSuccessEnvelope(result, "/auth/me");
        if (
          !isRecord(body.data) ||
          !isRecord(body.data.user) ||
          typeof body.data.user.id !== "string" ||
          !Array.isArray(body.data.permissions)
        ) {
          throw new Error("/auth/me: response does not match MeData");
        }
        return `permissions=${body.data.permissions.length}`;
      });

      await runCheck("POST /api/v1/auth/logout", async () => {
        const result = await request(`${apiBaseUrl}/auth/logout`, {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            Cookie: cookies.join("; "),
          },
          body: JSON.stringify({}),
        });
        const body = assertSuccessEnvelope(result, "/auth/logout");
        if (!isRecord(body.data) || body.data.loggedOut !== true) {
          throw new Error("/auth/logout: expected data.loggedOut=true");
        }
        return "session closed";
      });
    }
  }

  const failed = checks.filter((check) => !check.ok);
  console.log(`Smoke summary: ${checks.length - failed.length}/${checks.length} passed`);
  if (failed.length > 0) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : "unknown error";
  console.error(`Smoke test crashed: ${message}`);
  process.exitCode = 1;
});
