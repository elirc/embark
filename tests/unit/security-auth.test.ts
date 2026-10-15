// @vitest-environment node
/**
 * Milestone 12 security review: a matrix over the `/api` routes and the auth library.
 *
 * - every mutating route refuses a missing, `null` or foreign Origin before doing anything;
 * - every user route answers 401 when logged out (no cookie, or a well-formed unknown token);
 * - every rate-limited route answers 429 with `Retry-After` once its bucket is empty;
 * - request bodies are capped (413) before they are parsed;
 * - the reset request never reveals whether an account exists;
 * - the session cookie is HttpOnly, SameSite=Lax, Path=/, and Secure in production;
 * - passwords are argon2id with OWASP's baseline; session and reset tokens are stored hashed;
 * - deleting the account needs the password; logging out invalidates the session server-side;
 * - the dev harness (`/dev/*`, `/api/dev/*`) is a 404 in production unless HOIST_DEV_HARNESS=1.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.HOIST_DB_PATH = ":memory:";
});

import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { DELETE as deleteAccount, PATCH as patchAccount } from "@/app/api/account/route";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as logout } from "@/app/api/auth/logout/route";
import { POST as changePassword } from "@/app/api/auth/password/route";
import { POST as resetConfirm } from "@/app/api/auth/reset-confirm/route";
import { POST as resetRequest } from "@/app/api/auth/reset-request/route";
import { GET as session } from "@/app/api/auth/session/route";
import { POST as signup } from "@/app/api/auth/signup/route";
import { POST as checkout } from "@/app/api/billing/checkout/route";
import { POST as manageBilling } from "@/app/api/billing/manage/route";
import { GET as listCertificates } from "@/app/api/certificates/route";
import {
  DELETE as deleteCode,
  GET as getCode,
  PUT as putCode,
} from "@/app/api/code/[scope]/[id]/route";
import { GET as outbox } from "@/app/api/dev/outbox/route";
import { GET as getProgress } from "@/app/api/progress/route";
import { POST as postSync } from "@/app/api/progress/sync/route";
import SandboxHarnessPage from "@/app/dev/sandbox/page";
import CheckHarnessPage from "@/app/dev/check/page";
import ExercisesHarnessPage from "@/app/dev/exercises/page";
import VisualizerHarnessPage from "@/app/dev/visualizer/page";
import { BILLING_OVERRIDE_COOKIE } from "@/lib/access/flags";
import { clearSessionCookie, SESSION_COOKIE, setSessionCookie } from "@/lib/auth/api";
import { hashPassword } from "@/lib/auth/password";
import { AUTH_RATE_LIMITS, authLimiter, type AuthRoute } from "@/lib/auth/rate-limit";
import { randomToken, sha256Hex } from "@/lib/auth/tokens";
import { getDb } from "@/lib/db/client";
import { passwordResets, sessions, users } from "@/lib/db/schema";
import { devMailEnabled, devOutbox } from "@/lib/mail";

const BASE = "http://localhost:3000";
let ip = 0;
let currentIp = "";

beforeEach(() => {
  authLimiter().reset();
  currentIp = `203.0.113.${++ip}`;
  vi.spyOn(console, "info").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
});

interface Init {
  method?: string;
  body?: unknown;
  rawBody?: string;
  cookie?: string;
  origin?: string | null;
  headers?: Record<string, string>;
}

function request(path: string, init: Init = {}) {
  const headers: Record<string, string> = {
    host: "localhost:3000",
    "x-forwarded-for": currentIp,
    ...init.headers,
  };
  if (init.origin !== null) headers.origin = init.origin ?? BASE;
  if (init.cookie) headers.cookie = init.cookie;
  const body = init.rawBody ?? (init.body === undefined ? undefined : JSON.stringify(init.body));
  if (body !== undefined) headers["content-type"] = "application/json";
  return new NextRequest(`${BASE}${path}`, {
    method: init.method ?? (body === undefined ? "GET" : "POST"),
    headers,
    body,
  });
}

const params = <T>(value: T) => ({ params: Promise.resolve(value) });
const codeParams = params({ scope: "project", id: "p1" });

function cookieOf(response: Response): string {
  return (response.headers.get("set-cookie") ?? "").split(";")[0]!;
}

let n = 0;
const PASSWORD = "lantern-otter-violet";
async function newAccount() {
  const email = `matrix${++n}@example.com`;
  const response = await signup(
    request("/api/auth/signup", { body: { email, password: PASSWORD, displayName: `M ${n}` } }),
  );
  expect(response.status).toBe(201);
  const cookie = cookieOf(response);
  return { email, cookie, token: cookie.split("=")[1]!, body: await response.json() };
}

// -----------------------------------------------------------------------------------------------
// The route matrix
// -----------------------------------------------------------------------------------------------

interface Route {
  name: string;
  method: string;
  path: string;
  call(req: NextRequest): Promise<Response>;
  body?: unknown;
  /** Needs a session (401 when logged out). */
  user: boolean;
  /** Refuses foreign origins (every state change). */
  mutating: boolean;
  limit?: AuthRoute;
}

const ROUTES: Route[] = [
  {
    name: "POST /api/auth/signup",
    method: "POST",
    path: "/api/auth/signup",
    call: (r) => signup(r),
    body: {},
    user: false,
    mutating: true,
    limit: "signup",
  },
  {
    name: "POST /api/auth/login",
    method: "POST",
    path: "/api/auth/login",
    call: (r) => login(r),
    body: {},
    user: false,
    mutating: true,
    limit: "login",
  },
  {
    name: "POST /api/auth/logout",
    method: "POST",
    path: "/api/auth/logout",
    call: (r) => logout(r),
    body: {},
    user: false,
    mutating: true,
  },
  {
    name: "POST /api/auth/password",
    method: "POST",
    path: "/api/auth/password",
    call: (r) => changePassword(r),
    body: {},
    user: true,
    mutating: true,
    limit: "password",
  },
  {
    name: "POST /api/auth/reset-request",
    method: "POST",
    path: "/api/auth/reset-request",
    call: (r) => resetRequest(r),
    body: {},
    user: false,
    mutating: true,
    limit: "reset-request",
  },
  {
    name: "POST /api/auth/reset-confirm",
    method: "POST",
    path: "/api/auth/reset-confirm",
    call: (r) => resetConfirm(r),
    body: {},
    user: false,
    mutating: true,
    limit: "reset-confirm",
  },
  {
    name: "PATCH /api/account",
    method: "PATCH",
    path: "/api/account",
    call: (r) => patchAccount(r),
    body: {},
    user: true,
    mutating: true,
  },
  {
    name: "DELETE /api/account",
    method: "DELETE",
    path: "/api/account",
    call: (r) => deleteAccount(r),
    body: {},
    user: true,
    mutating: true,
    limit: "account",
  },
  {
    name: "POST /api/billing/checkout",
    method: "POST",
    path: "/api/billing/checkout",
    call: (r) => checkout(r),
    body: {},
    user: false,
    mutating: true,
  },
  {
    // 409 billing_disabled before the session check while billing is off, so not a "user" row.
    name: "POST /api/billing/manage",
    method: "POST",
    path: "/api/billing/manage",
    call: (r) => manageBilling(r),
    body: {},
    user: false,
    mutating: true,
  },
  {
    name: "POST /api/progress/sync",
    method: "POST",
    path: "/api/progress/sync",
    call: (r) => postSync(r),
    body: {},
    user: true,
    mutating: true,
  },
  {
    name: "PUT /api/code",
    method: "PUT",
    path: "/api/code/project/p1",
    call: (r) => putCode(r, codeParams),
    body: {},
    user: true,
    mutating: true,
  },
  {
    name: "DELETE /api/code",
    method: "DELETE",
    path: "/api/code/project/p1",
    call: (r) => deleteCode(r, codeParams),
    user: true,
    mutating: true,
  },
  {
    name: "GET /api/code",
    method: "GET",
    path: "/api/code/project/p1",
    call: (r) => getCode(r, codeParams),
    user: true,
    mutating: false,
  },
  {
    name: "GET /api/progress",
    method: "GET",
    path: "/api/progress",
    call: (r) => getProgress(r),
    user: true,
    mutating: false,
  },
  {
    name: "GET /api/certificates",
    method: "GET",
    path: "/api/certificates",
    call: (r) => listCertificates(r),
    user: true,
    mutating: false,
  },
];

const mutating = ROUTES.filter((r) => r.mutating);
const userRoutes = ROUTES.filter((r) => r.user);
const limited = ROUTES.filter((r) => r.limit);

describe("Origin check on every mutating route", () => {
  it.each(mutating.map((r) => [r.name, r] as const))(
    "%s refuses missing, null and foreign origins",
    async (_name, route) => {
      const { cookie } = await newAccount();
      for (const origin of [
        null,
        "null",
        "https://evil.example",
        "http://localhost:3001",
        "http://evil.localhost:3000",
      ]) {
        const response = await route.call(
          request(route.path, { method: route.method, body: route.body, origin, cookie }),
        );
        expect(response.status, `${route.name} with origin ${String(origin)}`).toBe(403);
        expect((await response.json()).error.code).toBe("forbidden_origin");
        expect(response.headers.get("set-cookie")).toBeNull();
      }
    },
  );

  it("accepts the site's own origin even when HOIST_PUBLIC_URL names it differently cased", async () => {
    vi.stubEnv("HOIST_PUBLIC_URL", "http://LOCALHOST:3000");
    const response = await resetRequest(
      request("/api/auth/reset-request", { body: { email: "nobody@example.com" } }),
    );
    expect(response.status).toBe(200);
  });
});

describe("401 on every user route when logged out", () => {
  it.each(userRoutes.map((r) => [r.name, r] as const))("%s", async (_name, route) => {
    const unknown = randomToken();
    for (const cookie of [
      undefined,
      `${SESSION_COOKIE}=${unknown}`,
      `${SESSION_COOKIE}=garbage`,
      `${SESSION_COOKIE}=`,
    ]) {
      const response = await route.call(
        request(route.path, { method: route.method, body: route.body, cookie }),
      );
      expect(response.status, `${route.name} with cookie ${String(cookie)}`).toBe(401);
      expect((await response.json()).error.code).toBe("unauthorized");
    }
  });

  it("does not identify a guest to /api/auth/session or /api/billing/checkout", async () => {
    expect(await (await session(request("/api/auth/session"))).json()).toEqual({ user: null });
    const response = await checkout(request("/api/billing/checkout", { body: {} }));
    // Billing is off in tests: nothing to buy, and nothing about accounts is revealed.
    expect(response.status).toBe(409);
  });
});

describe("rate limits", () => {
  it.each(limited.map((r) => [r.name, r] as const))(
    "%s answers 429 with Retry-After once the bucket is empty",
    async (_name, route) => {
      const rule = AUTH_RATE_LIMITS[route.limit!];
      for (let i = 0; i < rule.capacity; i++) {
        const response = await route.call(request(route.path, { method: route.method, body: {} }));
        expect(response.status, `attempt ${i + 1}`).not.toBe(429);
      }
      const blocked = await route.call(request(route.path, { method: route.method, body: {} }));
      expect(blocked.status).toBe(429);
      const retry = Number(blocked.headers.get("retry-after"));
      expect(retry).toBeGreaterThanOrEqual(1);
      expect(retry).toBeLessThanOrEqual(Math.ceil(rule.refillMs / 1000));
      expect((await blocked.json()).error.code).toBe("rate_limited");
      // Another client is unaffected.
      currentIp = `203.0.113.${++ip}`;
      const other = await route.call(request(route.path, { method: route.method, body: {} }));
      expect(other.status).not.toBe(429);
    },
  );

  it("buckets are per route: exhausting log-in leaves sign-up alone", async () => {
    for (let i = 0; i <= AUTH_RATE_LIMITS.login.capacity; i++) {
      await login(request("/api/auth/login", { body: {} }));
    }
    expect((await login(request("/api/auth/login", { body: {} }))).status).toBe(429);
    expect((await signup(request("/api/auth/signup", { body: {} }))).status).toBe(400);
  });
});

describe("body caps", () => {
  it("refuses an oversized body before parsing it", async () => {
    const big = JSON.stringify({ email: "a@example.com", password: "x".repeat(17 * 1024) });
    const response = await login(request("/api/auth/login", { rawBody: big }));
    expect(response.status).toBe(413);
    expect((await response.json()).error.code).toBe("payload_too_large");
    const declared = await login(
      request("/api/auth/login", { body: {}, headers: { "content-length": String(1024 * 1024) } }),
    );
    expect(declared.status).toBe(413);
  });

  it("gives sync its larger cap and still refuses more", { timeout: 60_000 }, async () => {
    const { cookie } = await newAccount();
    const medium = JSON.stringify({ events: [], pad: "x".repeat(100 * 1024) });
    const response = await postSync(request("/api/progress/sync", { rawBody: medium, cookie }));
    expect(response.status).not.toBe(413);
    const declared = await postSync(
      request("/api/progress/sync", {
        body: {},
        cookie,
        headers: { "content-length": String(9 * 1024 * 1024) },
      }),
    );
    expect(declared.status).toBe(413);
  });
});

describe("no account enumeration on the reset request", () => {
  it("answers the same for a known and an unknown email", async () => {
    const { email } = await newAccount();
    const known = await resetRequest(request("/api/auth/reset-request", { body: { email } }));
    const unknown = await resetRequest(
      request("/api/auth/reset-request", { body: { email: `nobody-${n}@example.com` } }),
    );
    expect(known.status).toBe(200);
    expect(unknown.status).toBe(200);
    expect(await known.json()).toEqual(await unknown.json());
    expect(known.headers.get("set-cookie")).toBeNull();
    expect(unknown.headers.get("set-cookie")).toBeNull();
    expect(devOutbox().has(email)).toBe(true);
    expect(devOutbox().has(`nobody-${n}@example.com`)).toBe(false);
  });
});

describe("session cookie", () => {
  it("is HttpOnly, SameSite=Lax, Path=/ with an expiry, and not Secure outside production", async () => {
    const response = await signup(
      request("/api/auth/signup", {
        body: { email: `cookie${++n}@example.com`, password: PASSWORD, displayName: "C" },
      }),
    );
    const header = response.headers.get("set-cookie")!.toLowerCase();
    expect(header).toMatch(new RegExp(`^${SESSION_COOKIE}=[a-z0-9_-]{43};`));
    expect(header).toContain("httponly");
    expect(header).toContain("samesite=lax");
    expect(header).toContain("path=/");
    expect(header).toContain("expires=");
    expect(header).not.toContain("secure");
  });

  it("is Secure in production and cleared with Max-Age=0", () => {
    vi.stubEnv("NODE_ENV", "production");
    const response = NextResponse.json({});
    setSessionCookie(response, randomToken(), Date.now() + 1000);
    expect(response.headers.get("set-cookie")!.toLowerCase()).toContain("secure");
    const cleared = NextResponse.json({});
    clearSessionCookie(cleared);
    const header = cleared.headers.get("set-cookie")!.toLowerCase();
    expect(header).toContain("max-age=0");
    expect(header).toContain("httponly");
    expect(header).toContain("secure");
  });
});

describe("secrets at rest", () => {
  it("hashes passwords with argon2id at OWASP's baseline and never stores the password", async () => {
    const hash = await hashPassword(PASSWORD);
    // argon2 encodes the parameters as m=…,p=…,t=…; check each one rather than the order.
    const [, algorithm, version, parameters] = hash.split("$");
    expect(algorithm).toBe("argon2id");
    expect(version).toBe("v=19");
    expect(parameters!.split(",").sort()).toEqual(["m=19456", "p=1", "t=2"]);
    const { email } = await newAccount();
    const row = getDb().select().from(users).where(eq(users.email, email)).get()!;
    expect(row.passwordHash.startsWith("$argon2id$")).toBe(true);
    expect(JSON.stringify(row)).not.toContain(PASSWORD);
  });

  it("stores only the SHA-256 of session and reset tokens", async () => {
    const { email, token } = await newAccount();
    const ids = getDb()
      .select({ id: sessions.id })
      .from(sessions)
      .all()
      .map((s) => s.id);
    expect(ids).toContain(sha256Hex(token));
    expect(ids).not.toContain(token);
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{64}$/);

    await resetRequest(request("/api/auth/reset-request", { body: { email } }));
    const link = devOutbox()
      .get(email)!
      .text.match(/token=([^\s&]+)/)![1]!;
    const resetToken = decodeURIComponent(link);
    const hashes = getDb()
      .select({ h: passwordResets.tokenHash })
      .from(passwordResets)
      .all()
      .map((r) => r.h);
    expect(hashes).toContain(sha256Hex(resetToken));
    expect(hashes).not.toContain(resetToken);
  });
});

describe("destructive actions", () => {
  it("deletes the account only with the right password, and clears the cookie", async () => {
    const { email, cookie } = await newAccount();
    const missing = await deleteAccount(
      request("/api/account", { method: "DELETE", body: {}, cookie }),
    );
    expect(missing.status).toBe(400);
    const wrong = await deleteAccount(
      request("/api/account", {
        method: "DELETE",
        body: { password: "not-the-password-1" },
        cookie,
      }),
    );
    expect(wrong.status).toBe(400);
    expect((await wrong.json()).error.code).toBe("invalid_credentials");
    expect(getDb().select().from(users).where(eq(users.email, email)).get()).toBeDefined();

    const right = await deleteAccount(
      request("/api/account", { method: "DELETE", body: { password: PASSWORD }, cookie }),
    );
    expect(right.status).toBe(200);
    expect(right.headers.get("set-cookie")!.toLowerCase()).toContain("max-age=0");
    expect(getDb().select().from(users).where(eq(users.email, email)).get()).toBeUndefined();
    expect(await (await session(request("/api/auth/session", { cookie }))).json()).toEqual({
      user: null,
    });
  });

  it("logging out deletes the session row, so the old cookie is useless afterwards", async () => {
    const { cookie, token } = await newAccount();
    const response = await logout(request("/api/auth/logout", { body: {}, cookie }));
    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")!.toLowerCase()).toContain("max-age=0");
    const rows = getDb()
      .select()
      .from(sessions)
      .where(eq(sessions.id, sha256Hex(token)))
      .all();
    expect(rows).toEqual([]);
    expect((await getProgress(request("/api/progress", { cookie }))).status).toBe(401);
  });
});

describe("dev harness gating", () => {
  it.each([
    ["production", undefined, false],
    ["production", "0", false],
    ["production", "1", true],
    ["development", undefined, true],
    ["test", undefined, true],
  ] as const)("NODE_ENV=%s HOIST_DEV_HARNESS=%s -> enabled %s", (nodeEnv, flag, enabled) => {
    expect(devMailEnabled({ NODE_ENV: nodeEnv, HOIST_DEV_HARNESS: flag })).toBe(enabled);
  });

  it("GET /api/dev/outbox is a 404 in production unless HOIST_DEV_HARNESS=1", async () => {
    const { email } = await newAccount();
    await resetRequest(request("/api/auth/reset-request", { body: { email } }));
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("HOIST_DEV_HARNESS", "");
    const hidden = await outbox(request(`/api/dev/outbox?to=${encodeURIComponent(email)}`));
    expect(hidden.status).toBe(404);
    expect(JSON.stringify(await hidden.json())).not.toContain("token=");
    vi.stubEnv("HOIST_DEV_HARNESS", "1");
    const shown = await outbox(request(`/api/dev/outbox?to=${encodeURIComponent(email)}`));
    expect(shown.status).toBe(200);
  });

  it("the /dev/* harness pages call notFound() in production unless HOIST_DEV_HARNESS=1", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("HOIST_DEV_HARNESS", "");
    for (const page of [SandboxHarnessPage, CheckHarnessPage]) {
      let digest = "";
      try {
        page();
      } catch (error) {
        digest = String((error as { digest?: string }).digest ?? error);
      }
      expect(digest).toMatch(/404|NOT_FOUND/);
    }
    vi.stubEnv("HOIST_DEV_HARNESS", "1");
    expect(SandboxHarnessPage()).toBeTruthy();
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("HOIST_DEV_HARNESS", "");
    expect(SandboxHarnessPage()).toBeTruthy();
  });

  it("the async /dev/exercises and /dev/visualizer pages are 404s in production too", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("HOIST_DEV_HARNESS", "");
    const pages = [
      () => ExercisesHarnessPage(),
      () => VisualizerHarnessPage({ searchParams: Promise.resolve({}) }),
    ];
    for (const page of pages) {
      let digest = "";
      try {
        await page();
      } catch (error) {
        digest = String((error as { digest?: string }).digest ?? error);
      }
      expect(digest).toMatch(/404|NOT_FOUND/);
    }
  });
});

describe("billing override cookie (dev and test only)", () => {
  const routes = [
    ["checkout", checkout, "/api/billing/checkout"],
    ["manage", manageBilling, "/api/billing/manage"],
  ] as const;

  it.each(routes)("%s ignores the override cookie in production", async (_name, route, path) => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("HOIST_DEV_HARNESS", "1");
    vi.stubEnv("BILLING_ENABLED", "false");
    const response = await route(
      request(path, { body: {}, cookie: `${BILLING_OVERRIDE_COOKIE}=true` }),
    );
    expect(response.status).toBe(409);
    expect((await response.json()).error.code).toBe("billing_disabled");
  });

  it.each(routes)("%s honours it under NODE_ENV=test", async (_name, route, path) => {
    vi.stubEnv("BILLING_ENABLED", "false");
    const response = await route(
      request(path, { body: {}, cookie: `${BILLING_OVERRIDE_COOKIE}=true` }),
    );
    // Billing is on for this request, so the route moves past the flag (no provider / no session).
    expect(response.status).not.toBe(409);
  });
});
