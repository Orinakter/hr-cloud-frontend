import { execFile } from "node:child_process";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

interface MockBehavior {
  failPlans?: boolean;
}

interface SmokeResult {
  code: number;
  stdout: string;
  stderr: string;
}

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolveBody) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
    request.on("end", () => resolveBody(Buffer.concat(chunks).toString("utf8")));
  });
}

function sendJson(
  response: ServerResponse,
  status: number,
  body: unknown,
  headers: Record<string, string | string[]> = {},
): void {
  response.writeHead(status, { "Content-Type": "application/json", ...headers });
  response.end(JSON.stringify(body));
}

async function withMockServer(
  behavior: MockBehavior,
  run: (baseUrl: string, requests: string[]) => Promise<void>,
): Promise<void> {
  const requests: string[] = [];
  const server = createServer(async (request, response) => {
    const url = request.url ?? "/";
    requests.push(`${request.method ?? "GET"} ${url}`);
    const method = request.method ?? "GET";
    const bodyText = await readBody(request);

    if (method === "GET" && url === "/health") {
      sendJson(response, 200, {
        success: true,
        statusCode: 200,
        message: "Service is healthy",
        code: "HEALTHY",
        data: { status: "ok", service: "hr-cloud-backend" },
      });
      return;
    }

    if (method === "GET" && url === "/api/v1/plans") {
      if (behavior.failPlans) {
        sendJson(response, 500, {
          success: false,
          statusCode: 500,
          code: "INTERNAL_ERROR",
          message: "Simulated failure",
        });
        return;
      }
      sendJson(response, 200, {
        success: true,
        statusCode: 200,
        message: "Plans retrieved",
        code: "PLANS_RETRIEVED",
        data: [
          {
            id: "plan_free",
            code: "FREE",
            name: "Free",
            description: "",
            maxEmployees: 10,
            maxStorageMb: 100,
            maxAdminSeats: 2,
            features: ["core_hr"],
            contactSales: false,
            sortOrder: 0,
            prices: [],
          },
        ],
      });
      return;
    }

    if (method === "POST" && url === "/api/v1/auth/login") {
      const parsed = JSON.parse(bodyText) as { email?: string; password?: string };
      if (parsed.email !== "owner@example.com" || parsed.password !== "super-secret-pass") {
        sendJson(response, 401, {
          success: false,
          statusCode: 401,
          code: "INVALID_CREDENTIALS",
          message: "Invalid credentials",
        });
        return;
      }
      sendJson(
        response,
        200,
        {
          success: true,
          statusCode: 200,
          message: "Login successful",
          code: "AUTH_LOGGED_IN",
          data: {
            user: { id: "user_1" },
            accessToken: "token-should-not-be-printed",
            expiresInSeconds: 900,
          },
        },
        {
          "Set-Cookie": [
            "hcr_access=smoke-cookie-secret; Path=/; HttpOnly",
            "hcr_refresh=smoke-refresh-secret; Path=/; HttpOnly",
          ],
        },
      );
      return;
    }

    if (method === "GET" && url === "/api/v1/auth/me") {
      if (!(request.headers.cookie ?? "").includes("hcr_access=smoke-cookie-secret")) {
        sendJson(response, 401, {
          success: false,
          statusCode: 401,
          code: "AUTH_REQUIRED",
          message: "Authentication required",
        });
        return;
      }
      sendJson(response, 200, {
        success: true,
        statusCode: 200,
        message: "Current user retrieved",
        code: "AUTH_ME",
        data: {
          user: { id: "user_1" },
          permissions: ["org:read", "platform:manage"],
          organization: null,
        },
      });
      return;
    }

    if (method === "POST" && url === "/api/v1/auth/logout") {
      if (!(request.headers.cookie ?? "").includes("hcr_access=smoke-cookie-secret")) {
        sendJson(response, 401, {
          success: false,
          statusCode: 401,
          code: "AUTH_REQUIRED",
          message: "Authentication required",
        });
        return;
      }
      sendJson(response, 200, {
        success: true,
        statusCode: 200,
        message: "Logged out",
        code: "AUTH_LOGGED_OUT",
        data: { loggedOut: true },
      });
      return;
    }

    sendJson(response, 404, {
      success: false,
      statusCode: 404,
      code: "NOT_FOUND",
      message: "Not found",
    });
  });

  await new Promise<void>((resolveListen) => {
    server.listen(0, "127.0.0.1", resolveListen);
  });
  const address = server.address();
  if (!address || typeof address === "string") {
    await new Promise<void>((resolveClose) => server.close(() => resolveClose()));
    throw new Error("Mock server did not expose a TCP address");
  }
  try {
    await run(`http://127.0.0.1:${address.port}`, requests);
  } finally {
    await new Promise<void>((resolveClose) => server.close(() => resolveClose()));
  }
}

function smokeEnv(overrides: Record<string, string> = {}): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env };
  delete env.SMOKE_API_URL;
  delete env.SMOKE_EMAIL;
  delete env.SMOKE_PASSWORD;
  delete env.SMOKE_TIMEOUT_MS;
  return { ...env, SMOKE_TIMEOUT_MS: "5000", ...overrides };
}

function runSmoke(env: NodeJS.ProcessEnv): Promise<SmokeResult> {
  const scriptPath = resolve(process.cwd(), "scripts", "smoke-api.mjs");
  return new Promise((resolveRun, rejectRun) => {
    execFile(
      process.execPath,
      [scriptPath],
      { cwd: process.cwd(), env, timeout: 15000 },
      (error, stdout, stderr) => {
        if (error && typeof error.code !== "number") {
          rejectRun(error);
          return;
        }
        resolveRun({
          code: error && typeof error.code === "number" ? error.code : 0,
          stdout,
          stderr,
        });
      },
    );
  });
}

describe("live API smoke script", () => {
  it("passes public health and plans checks and skips auth without credentials", async () => {
    await withMockServer({}, async (baseUrl, requests) => {
      const result = await runSmoke({ ...smokeEnv(), SMOKE_API_URL: `${baseUrl}/api/v1/` });

      expect(result.code).toBe(0);
      expect(result.stdout).toContain("PASS GET /health - code=HEALTHY status=ok");
      expect(result.stdout).toContain("PASS GET /api/v1/plans - 1 plan(s)");
      expect(result.stdout).toContain("SKIP authenticated smoke");
      expect(result.stdout).toContain("Smoke summary: 2/2 passed");
      expect(requests).toEqual(["GET /health", "GET /api/v1/plans"]);
    });
  });

  it("runs optional login, me and logout checks without printing secrets", async () => {
    await withMockServer({}, async (baseUrl, requests) => {
      const result = await runSmoke({
        ...smokeEnv(),
        SMOKE_API_URL: baseUrl,
        SMOKE_EMAIL: "owner@example.com",
        SMOKE_PASSWORD: "super-secret-pass",
      });

      expect(result.code).toBe(0);
      expect(result.stdout).toContain("PASS POST /api/v1/auth/login - 2 session cookie(s) set");
      expect(result.stdout).toContain("PASS GET /api/v1/auth/me - permissions=2");
      expect(result.stdout).toContain("PASS POST /api/v1/auth/logout - session closed");
      expect(result.stdout).toContain("Smoke summary: 5/5 passed");
      expect(result.stdout).not.toContain("super-secret-pass");
      expect(result.stdout).not.toContain("token-should-not-be-printed");
      expect(result.stdout).not.toContain("smoke-cookie-secret");
      expect(result.stderr).not.toContain("super-secret-pass");
      expect(requests).toEqual([
        "GET /health",
        "GET /api/v1/plans",
        "POST /api/v1/auth/login",
        "GET /api/v1/auth/me",
        "POST /api/v1/auth/logout",
      ]);
    });
  });

  it("exits non-zero with a clear failure when a check fails", async () => {
    await withMockServer({ failPlans: true }, async (baseUrl) => {
      const result = await runSmoke({ ...smokeEnv(), SMOKE_API_URL: baseUrl });

      expect(result.code).toBe(1);
      expect(result.stderr).toContain("FAIL GET /api/v1/plans");
      expect(result.stderr).toContain("expected HTTP 200, got 500 (INTERNAL_ERROR)");
      expect(result.stdout).toContain("PASS GET /health");
      expect(result.stdout).toContain("Smoke summary: 1/2 passed");
    });
  });
});
