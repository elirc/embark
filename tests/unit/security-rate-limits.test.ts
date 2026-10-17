// @vitest-environment node
/**
 * Follow-up FC (pre-launch hardening): where the rate limiter gets the client address
 * (`HOIST_TRUST_PROXY`), the per-email log-in and reset buckets, the per-account buckets
 * (`PATCH /api/account`, password change, account deletion), and malformed cookies.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.HOIST_DB_PATH = ":memory:";
});

import { NextRequest } from "next/server";
import { PATCH as patchAccount } from "@/app/api/account/route";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as changePassword } from "@/app/api/auth/password/route";
import { POST as resetRequest } from "@/app/api/auth/reset-request/route";
import { GET as session } from "@/app/api/auth/session/route";
import { POST as checkout } from "@/app/api/billing/checkout/route";
import { POST as manageBilling } from "@/app/api/billing/manage/route";
import { BILLING_OVERRIDE_COOKIE } from "@/lib/access/flags";
import { createSession, createUser } from "@/lib/auth/accounts";
import { SESSION_COOKIE } from "@/lib/auth/api";
import {
  AUTH_RATE_LIMITS,
  authLimiter,
  createRateLimiter,
  SUBJECT_RATE_LIMITS,
} from "@/lib/auth/rate-limit";
import { clientIp, readCookie, trustedProxyHops } from "@/lib/auth/request";
import { getDb } from "@/lib/db/client";
import { setMailer, type MailMessage } from "@/lib/mail";

const BASE = "http://localhost:3000";
const PASSWORD = "lantern-otter-violet";
let ipCounter = 0;
const nextIp = () => `198.51.100.${(++ipCounter % 250) + 1}`;

beforeEach(() => {
  authLimiter().reset();
  vi.spyOn(console, "info").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  setMailer(undefined);
});

/** Production without a trusted proxy (the default for `next start`). */
function untrustedProduction() {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("HOIST_DEV_HARNESS", "");
  vi.stubEnv("HOIST_TRUST_PROXY", "");
  vi.spyOn(console, "warn").mockImplementation(() => {});
}

function post(
  path: string,
  body: unknown,
  {
    xff = nextIp(),
    cookie,
    method = "POST",
  }: { xff?: string; cookie?: string; method?: string } = {},
) {
  const headers: Record<string, string> = {
    host: "localhost:3000",
    origin: BASE,
    "content-type": "application/json",
    "x-forwarded-for": xff,
  };
  if (cookie) headers.cookie = cookie;
  return new NextRequest(`${BASE}${path}`, { method, headers, body: JSON.stringify(body) });
}

/** A 429 body with the wait (the only timing-dependent part) masked. */
const shape = (body: { error: { code: string; message: string } }) => ({
  code: body.error.code,
  message: body.error.message.replace(/\d+ (second|minute)s?/, "N $1s"),
});

let n = 0;
async function account() {
  const email = `hardening${++n}@example.com`;
  const user = await createUser(getDb(), { email, password: PASSWORD, displayName: `H ${n}` });
  const cookie = `${SESSION_COOKIE}=${createSession(getDb(), user.id).token}`;
  return { email, cookie, id: user.id };
}

// -----------------------------------------------------------------------------------------------
// Where the client address comes from
// -----------------------------------------------------------------------------------------------

describe("trusted proxy hops", () => {
  it("trusts no forwarded header in production unless HOIST_TRUST_PROXY names a hop count", () => {
    expect(trustedProxyHops({ NODE_ENV: "production" })).toBe(0);
    expect(trustedProxyHops({ NODE_ENV: "production", HOIST_TRUST_PROXY: "1" })).toBe(1);
    expect(trustedProxyHops({ NODE_ENV: "production", HOIST_TRUST_PROXY: " 2 " })).toBe(2);
    for (const value of ["true", "yes", "0", "11", "-1", "1.5", ""]) {
      expect(trustedProxyHops({ NODE_ENV: "production", HOIST_TRUST_PROXY: value }), value).toBe(0);
    }
  });

  it("trusts one hop in development, test and under the dev harness (the e2e buckets)", () => {
    expect(trustedProxyHops({ NODE_ENV: "development" })).toBe(1);
    expect(trustedProxyHops({ NODE_ENV: "test" })).toBe(1);
    expect(trustedProxyHops({ NODE_ENV: "production", HOIST_DEV_HARNESS: "1" })).toBe(1);
  });
});

describe("clientIp", () => {
  const req = (xff?: string) =>
    new Request(`${BASE}/api/auth/login`, {
      method: "POST",
      headers: xff === undefined ? {} : { "x-forwarded-for": xff },
    });
  const prod = (hops?: string) => ({ NODE_ENV: "production", HOIST_TRUST_PROXY: hops });

  it("is null without a trusted proxy, whatever the client sends", () => {
    expect(clientIp(req("203.0.113.9"), prod())).toBeNull();
    expect(clientIp(req("203.0.113.9, 10.0.0.1"), prod("true"))).toBeNull();
  });

  it("takes the right-most entry behind one proxy, ignoring what the client prepended", () => {
    expect(clientIp(req("1.2.3.4, 203.0.113.9"), prod("1"))).toBe("203.0.113.9");
    expect(clientIp(req(" 203.0.113.9 "), prod("1"))).toBe("203.0.113.9");
    expect(clientIp(req("evil, , 203.0.113.9"), prod("1"))).toBe("203.0.113.9");
  });

  it("counts N hops from the right behind N proxies, and gives up on a short header", () => {
    expect(clientIp(req("1.2.3.4, 203.0.113.9, 10.0.0.2"), prod("2"))).toBe("203.0.113.9");
    expect(clientIp(req("203.0.113.9"), prod("2"))).toBeNull();
    expect(clientIp(req(), prod("1"))).toBeNull();
    expect(clientIp(req("x".repeat(200)), prod("1"))).toHaveLength(64);
  });
});

describe("the per-IP bucket key", () => {
  it("cannot be rotated with X-Forwarded-For behind a trusted proxy", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("HOIST_TRUST_PROXY", "1");
    // The proxy appends the real address; the client rotates the part it controls.
    const statuses: number[] = [];
    for (let i = 0; i <= AUTH_RATE_LIMITS.login.capacity; i++) {
      const response = await login(
        post("/api/auth/login", {}, { xff: `${nextIp()}, 203.0.113.7` }),
      );
      statuses.push(response.status);
    }
    expect(statuses.slice(0, -1).every((s) => s === 400)).toBe(true);
    expect(statuses.at(-1)).toBe(429);
    // A different real address has its own bucket.
    expect((await login(post("/api/auth/login", {}, { xff: "203.0.113.8" }))).status).toBe(400);
  });

  it("is not used at all without a trusted proxy (a spoofed header cannot lock out a victim)", async () => {
    untrustedProduction();
    for (let i = 0; i <= AUTH_RATE_LIMITS.login.capacity + 2; i++) {
      // Same header every time: in the old design this emptied 203.0.113.7's bucket.
      const response = await login(post("/api/auth/login", {}, { xff: "203.0.113.7" }));
      expect(response.status, `attempt ${i + 1}`).toBe(400);
    }
    expect(console.warn).toHaveBeenCalledTimes(1);
  });

  it("is used under the dev harness so the e2e suite can isolate browser contexts", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("HOIST_DEV_HARNESS", "1");
    for (let i = 0; i < AUTH_RATE_LIMITS.login.capacity; i++) {
      await login(post("/api/auth/login", {}, { xff: "10.1.1.1" }));
    }
    expect((await login(post("/api/auth/login", {}, { xff: "10.1.1.1" }))).status).toBe(429);
    expect((await login(post("/api/auth/login", {}, { xff: "10.1.1.2" }))).status).toBe(400);
  });
});

// -----------------------------------------------------------------------------------------------
// Per-email buckets
// -----------------------------------------------------------------------------------------------

describe("per-email log-in bucket", () => {
  it("holds across rotating addresses without a trusted proxy", { timeout: 60_000 }, async () => {
    untrustedProduction();
    const { email } = await account();
    const rule = SUBJECT_RATE_LIMITS.email.login;
    for (let i = 0; i < rule.capacity; i++) {
      const response = await login(post("/api/auth/login", { email, password: "wrong-guess-1" }));
      expect(response.status, `attempt ${i + 1}`).toBe(401);
    }
    // Even the right password waits now: the bucket counts attempts, not failures.
    const blocked = await login(post("/api/auth/login", { email, password: PASSWORD }));
    expect(blocked.status).toBe(429);
    const retry = Number(blocked.headers.get("retry-after"));
    expect(retry).toBeGreaterThanOrEqual(1);
    expect(retry).toBeLessThanOrEqual(rule.refillMs / 1000);
    // The email is normalised (trimmed, lower-cased) before it keys the bucket.
    const shouted = await login(
      post("/api/auth/login", { email: `  ${email.toUpperCase()} `, password: PASSWORD }),
    );
    expect(shouted.status).toBe(429);
    // Another account is unaffected.
    const other = await account();
    const fine = await login(post("/api/auth/login", { email: other.email, password: PASSWORD }));
    expect(fine.status).toBe(200);
  });

  it("answers the same 429 for an existing and an unknown email", { timeout: 60_000 }, async () => {
    const { email: known } = await account();
    const unknown = `nobody-${n}@example.com`;
    const exhaust = async (email: string) => {
      let last: Response | undefined;
      for (let i = 0; i <= SUBJECT_RATE_LIMITS.email.login.capacity; i++) {
        last = await login(post("/api/auth/login", { email, password: "wrong-guess-1" }));
      }
      return last!;
    };
    const a = await exhaust(known);
    const b = await exhaust(unknown);
    expect(a.status).toBe(429);
    expect(b.status).toBe(429);
    // Same body apart from the wait, which depends only on timing (continuous refill).
    expect(shape(await a.json())).toEqual(shape(await b.json()));
    for (const r of [a, b]) {
      expect(Number(r.headers.get("retry-after"))).toBeGreaterThanOrEqual(1);
      expect(Number(r.headers.get("retry-after"))).toBeLessThanOrEqual(60);
    }
    expect(a.headers.get("set-cookie")).toBeNull();
  });

  it("does not spend the email bucket on bodies that fail validation", async () => {
    untrustedProduction();
    for (let i = 0; i < 20; i++) {
      await login(post("/api/auth/login", { email: "victim@example.com" }));
    }
    const response = await login(
      post("/api/auth/login", { email: "victim@example.com", password: "wrong-guess-1" }),
    );
    expect(response.status).toBe(401);
  });
});

describe("per-email reset bucket", () => {
  it("limits reset emails to one address across rotating IPs, known or not", async () => {
    const sent: MailMessage[] = [];
    setMailer({ send: async (message) => void sent.push(message) });
    const { email } = await account();
    const unknown = `ghost-${n}@example.com`;
    const rule = SUBJECT_RATE_LIMITS.email["reset-request"];
    const responses: Record<string, Response[]> = { [email]: [], [unknown]: [] };
    for (const target of [email, unknown]) {
      for (let i = 0; i <= rule.capacity; i++) {
        responses[target]!.push(
          await resetRequest(post("/api/auth/reset-request", { email: target })),
        );
      }
    }
    for (const target of [email, unknown]) {
      const statuses = responses[target]!.map((r) => r.status);
      expect(statuses).toEqual([...Array(rule.capacity).fill(200), 429]);
    }
    // Only the allowed requests mailed the account; the 429s are indistinguishable.
    expect(sent.filter((m) => m.to === email)).toHaveLength(rule.capacity);
    const [knownBlocked, unknownBlocked] = [responses[email]!.at(-1)!, responses[unknown]!.at(-1)!];
    expect(shape(await knownBlocked.json())).toEqual(shape(await unknownBlocked.json()));
    expect(knownBlocked.headers.has("retry-after")).toBe(true);
    expect(unknownBlocked.headers.has("retry-after")).toBe(true);
  });

  it("phrases a long wait in minutes", async () => {
    const email = "minutes@example.com";
    let last: Response | undefined;
    for (let i = 0; i <= SUBJECT_RATE_LIMITS.email["reset-request"].capacity; i++) {
      last = await resetRequest(post("/api/auth/reset-request", { email }));
    }
    expect((await last!.json()).error.message).toMatch(/Try again in 15 minutes\./);
  });
});

// -----------------------------------------------------------------------------------------------
// Per-account buckets
// -----------------------------------------------------------------------------------------------

describe("PATCH /api/account", () => {
  it("is limited per account: 10 renames, then 429 with Retry-After", async () => {
    const { cookie } = await account();
    const rule = SUBJECT_RATE_LIMITS.user.profile;
    for (let i = 0; i < rule.capacity; i++) {
      const response = await patchAccount(
        post("/api/account", { displayName: `Name ${i}` }, { cookie, method: "PATCH" }),
      );
      expect(response.status, `rename ${i + 1}`).toBe(200);
    }
    const blocked = await patchAccount(
      post("/api/account", { displayName: "One more" }, { cookie, method: "PATCH" }),
    );
    expect(blocked.status).toBe(429);
    expect((await blocked.json()).error.code).toBe("rate_limited");
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThanOrEqual(1);
    // Another account is unaffected.
    const other = await account();
    const fine = await patchAccount(
      post("/api/account", { displayName: "Fine" }, { cookie: other.cookie, method: "PATCH" }),
    );
    expect(fine.status).toBe(200);
  });

  it("still answers 401 to guests before any bucket", async () => {
    for (let i = 0; i < 15; i++) {
      const response = await patchAccount(
        post("/api/account", { displayName: "X" }, { method: "PATCH" }),
      );
      expect(response.status).toBe(401);
    }
  });
});

describe("password change", () => {
  it("is limited per account across rotating addresses", { timeout: 60_000 }, async () => {
    const { cookie } = await account();
    const rule = SUBJECT_RATE_LIMITS.user.password;
    const body = { currentPassword: "not-the-password", newPassword: "another-passphrase-9" };
    for (let i = 0; i < rule.capacity; i++) {
      expect((await changePassword(post("/api/auth/password", body, { cookie }))).status).toBe(400);
    }
    expect((await changePassword(post("/api/auth/password", body, { cookie }))).status).toBe(429);
  });
});

// -----------------------------------------------------------------------------------------------
// Malformed cookies
// -----------------------------------------------------------------------------------------------

describe("malformed cookies", () => {
  const MALFORMED = ["%E0%A4%A", "%", "%zz", "tr%ue"];

  it("readCookie treats an undecodable value as absent", () => {
    const req = (cookie: string) => new Request(BASE, { headers: { cookie } });
    expect(readCookie(req("a=1; b=hello%20world"), "b")).toBe("hello world");
    expect(readCookie(req("a=%E0%A4%A; b=2"), "a")).toBeUndefined();
    expect(readCookie(req("a=%E0%A4%A; b=2"), "b")).toBe("2");
    expect(readCookie(req("a=x=y"), "a")).toBe("x=y");
    expect(readCookie(new Request(BASE), "a")).toBeUndefined();
  });

  it.each([
    ["checkout", checkout, "/api/billing/checkout"],
    ["manage", manageBilling, "/api/billing/manage"],
  ] as const)("%s answers as if the override cookie were unset", async (_name, route, path) => {
    for (const value of MALFORMED) {
      vi.stubEnv("BILLING_ENABLED", "false");
      const off = await route(post(path, {}, { cookie: `${BILLING_OVERRIDE_COOKIE}=${value}` }));
      expect(off.status, value).toBe(409);
      expect((await off.json()).error.code).toBe("billing_disabled");
      vi.stubEnv("BILLING_ENABLED", "true");
      const on = await route(post(path, {}, { cookie: `${BILLING_OVERRIDE_COOKIE}=${value}` }));
      // Billing on, no session: past the flag (503 not configured for checkout, 401 for manage).
      expect([401, 503], value).toContain(on.status);
    }
  });

  it("a malformed session cookie reads as logged out, not a 500", async () => {
    const cookie = `${SESSION_COOKIE}=%E0%A4%A`;
    const who = await session(new NextRequest(`${BASE}/api/auth/session`, { headers: { cookie } }));
    expect(who.status).toBe(200);
    expect(await who.json()).toEqual({ user: null });
    const patch = await patchAccount(
      post("/api/account", { displayName: "X" }, { cookie, method: "PATCH" }),
    );
    expect(patch.status).toBe(401);
  });
});

// -----------------------------------------------------------------------------------------------
// The limiter under a flood of keys
// -----------------------------------------------------------------------------------------------

describe("limiter pruning", () => {
  it("judges each bucket by its own rule, so a flood of fast keys cannot reset a slow one", () => {
    const limiter = createRateLimiter();
    const slow = { capacity: 1, refillMs: 3_600_000 };
    const fast = { capacity: 1, refillMs: 1 };
    expect(limiter.take("victim", slow, 0).ok).toBe(true);
    expect(limiter.take("victim", slow, 0).ok).toBe(false);
    // Each flood bucket is full again a millisecond later, so pruning drops those, not the victim.
    for (let i = 0; i < 50_001; i++) limiter.take(`flood${i}`, fast, 10 + i);
    expect(limiter.take("victim", slow, 60_000).ok).toBe(false);
  });
});
