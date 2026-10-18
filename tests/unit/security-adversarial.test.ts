// @vitest-environment node
/**
 * Adversarial pass over the follow-up FC hardening (security tester, T3): forwarded-address
 * parsing (ports, IPv6), limiter eviction under a flood of same-rule keys, streamed bodies
 * without a Content-Length, the contact address in a mailto href, email normalisation of the
 * per-email buckets, and a malformed-cookie sweep over every API route handler.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.HOIST_DB_PATH = ":memory:";
});

import { NextRequest } from "next/server";
import { z } from "zod";
import * as accountRoute from "@/app/api/account/route";
import * as loginRoute from "@/app/api/auth/login/route";
import * as logoutRoute from "@/app/api/auth/logout/route";
import * as passwordRoute from "@/app/api/auth/password/route";
import * as resetConfirmRoute from "@/app/api/auth/reset-confirm/route";
import * as resetRequestRoute from "@/app/api/auth/reset-request/route";
import * as sessionRoute from "@/app/api/auth/session/route";
import * as signupRoute from "@/app/api/auth/signup/route";
import * as checkoutRoute from "@/app/api/billing/checkout/route";
import * as manageRoute from "@/app/api/billing/manage/route";
import * as certificateRoute from "@/app/api/certificates/[id]/route";
import * as certificatesRoute from "@/app/api/certificates/route";
import * as codeRoute from "@/app/api/code/[scope]/[id]/route";
import * as outboxRoute from "@/app/api/dev/outbox/route";
import * as progressRoute from "@/app/api/progress/route";
import * as syncRoute from "@/app/api/progress/sync/route";
import { BILLING_OVERRIDE_COOKIE } from "@/lib/access/flags";
import { createSession, createUser } from "@/lib/auth/accounts";
import { readBody, SESSION_COOKIE } from "@/lib/auth/api";
import {
  AUTH_RATE_LIMITS,
  authLimiter,
  createRateLimiter,
  SUBJECT_RATE_LIMITS,
} from "@/lib/auth/rate-limit";
import { clientIp, ipKey, trustedProxyHops } from "@/lib/auth/request";
import { contactEmail } from "@/lib/contact";
import { getDb } from "@/lib/db/client";
import { setMailer, type MailMessage } from "@/lib/mail";

const BASE = "http://localhost:3000";
const PASSWORD = "lantern-otter-violet";

beforeEach(() => {
  authLimiter().reset();
  vi.spyOn(console, "info").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  setMailer(undefined);
});

function req(
  path: string,
  {
    method = "POST",
    body,
    xff,
    cookie,
  }: { method?: string; body?: unknown; xff?: string; cookie?: string } = {},
) {
  const headers: Record<string, string> = { host: "localhost:3000", origin: BASE };
  if (body !== undefined) headers["content-type"] = "application/json";
  if (xff !== undefined) headers["x-forwarded-for"] = xff;
  if (cookie !== undefined) headers.cookie = cookie;
  return new NextRequest(`${BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

let n = 0;
async function account() {
  const email = `adversary${++n}@example.com`;
  const user = await createUser(getDb(), { email, password: PASSWORD, displayName: `A ${n}` });
  const token = createSession(getDb(), user.id).token;
  return { email, token, cookie: `${SESSION_COOKIE}=${token}`, id: user.id };
}

// -----------------------------------------------------------------------------------------------
// HOIST_TRUST_PROXY and the forwarded address
// -----------------------------------------------------------------------------------------------

describe("HOIST_TRUST_PROXY values", () => {
  const prod = (value?: string) => ({ NODE_ENV: "production", HOIST_TRUST_PROXY: value });
  it("accepts 1 to 10 only (leading zeros and padding allowed), else no trust in production", () => {
    expect(trustedProxyHops(prod("10"))).toBe(10);
    expect(trustedProxyHops(prod("01"))).toBe(1);
    expect(trustedProxyHops(prod("\t3\n"))).toBe(3);
    for (const value of ["0", "00", "11", "abc", "1e1", "+1", "0x1", "１", "2,3"]) {
      expect(trustedProxyHops(prod(value)), value).toBe(0);
    }
  });

  it("in development an invalid value falls back to the one-hop default, not to 0", () => {
    expect(trustedProxyHops({ NODE_ENV: "development", HOIST_TRUST_PROXY: "0" })).toBe(1);
    expect(trustedProxyHops({ NODE_ENV: "development", HOIST_TRUST_PROXY: "3" })).toBe(3);
    // The harness flag only applies with the exact value "1".
    expect(trustedProxyHops({ NODE_ENV: "production", HOIST_DEV_HARNESS: "true" })).toBe(0);
  });
});

describe("clientIp keys", () => {
  const at = (xff: string, hops = "1") =>
    clientIp(new Request(BASE, { headers: { "x-forwarded-for": xff } }), {
      NODE_ENV: "production",
      HOIST_TRUST_PROXY: hops,
    });

  it("drops the port a proxy may append, so new source ports are not new buckets", () => {
    // Some platforms (Azure App Service, for one) append "address:port".
    expect(at("203.0.113.9:51234")).toBe("203.0.113.9");
    expect(at("203.0.113.9:51235")).toBe(at("203.0.113.9:51234"));
    expect(at("[2001:db8::1]:443")).toBe(at("2001:db8::1"));
  });

  it("keys IPv6 by its /64, case-insensitively, and IPv4-mapped IPv6 as IPv4", () => {
    // One subscriber's /64 holds 2^64 addresses; rotating within it must not buy buckets.
    expect(at("2001:db8:1:2::1")).toBe(at("2001:DB8:1:2:ffff:ffff:ffff:fffe"));
    expect(at("2001:db8:1:2::1")).not.toBe(at("2001:db8:1:3::1"));
    expect(at("::ffff:203.0.113.9")).toBe("203.0.113.9");
    expect(at("fe80::1%eth0")).toBe(at("fe80::2"));
  });

  it("still uses the Nth entry from the right with spaces, empty entries and spoofed lefts", () => {
    expect(at(" 1.1.1.1 ,, 2001:db8::7 , 10.0.0.2 ", "2")).toBe(at("2001:db8::7"));
    expect(at("spoof, also-spoof,203.0.113.9")).toBe("203.0.113.9");
    expect(at(",,,")).toBeNull();
    // Garbage is still a key (the proxy wrote it), bounded in length.
    expect(ipKey("x".repeat(500))).toHaveLength(64);
  });
});

describe("the untrusted-proxy warning", () => {
  it("is logged once per process, not per request or per route", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("HOIST_DEV_HARNESS", "");
    vi.stubEnv("HOIST_TRUST_PROXY", "");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const before = warn.mock.calls.length;
    for (let i = 0; i < 5; i++) {
      await loginRoute.POST(req("/api/auth/login", { body: {}, xff: `198.51.100.${i}` }));
      await signupRoute.POST(req("/api/auth/signup", { body: {}, xff: `198.51.100.${i}` }));
    }
    // At most one (none if an earlier test in this process already warned).
    expect(warn.mock.calls.length - before).toBeLessThanOrEqual(1);
  });
});

// -----------------------------------------------------------------------------------------------
// The limiter under a flood of fresh keys with the victim's own rule
// -----------------------------------------------------------------------------------------------

describe("limiter overflow", () => {
  it("a flood of fresh same-rule keys cannot reset a victim's spent bucket", () => {
    const limiter = createRateLimiter();
    const rule = SUBJECT_RATE_LIMITS.email["reset-request"];
    for (let i = 0; i < rule.capacity; i++) limiter.take("victim", rule, 0);
    expect(limiter.take("victim", rule, 0).ok).toBe(false);
    // 60,000 never-seen emails, one request each, all within the refill window.
    for (let i = 0; i < 60_000; i++) limiter.take(`flood${i}`, rule, 1 + i);
    expect(limiter.take("victim", rule, 60_001).ok).toBe(false);
    expect(limiter.size()).toBeLessThanOrEqual(50_000);
  });

  it("stays bounded whatever the keys", () => {
    const limiter = createRateLimiter();
    const rule = { capacity: 2, refillMs: 3_600_000 };
    for (let i = 0; i < 120_000; i++) limiter.take(`k${i}`, rule, i);
    expect(limiter.size()).toBeLessThanOrEqual(50_000);
    expect(limiter.size()).toBeGreaterThan(25_000);
  });
});

// -----------------------------------------------------------------------------------------------
// Bodies without a Content-Length
// -----------------------------------------------------------------------------------------------

describe("streamed bodies", () => {
  it("stops reading a chunked body at the cap instead of buffering all of it", async () => {
    let pulled = 0;
    const chunk = new TextEncoder().encode("x".repeat(64 * 1024));
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled += chunk.byteLength;
        // An endless body: a reader without a cap never returns.
        controller.enqueue(chunk);
      },
    });
    const request = new Request(`${BASE}/api/auth/login`, {
      method: "POST",
      body: stream,
      // @ts-expect-error Node's fetch needs this for a stream body.
      duplex: "half",
    });
    const result = await readBody(request, z.object({}), 16 * 1024);
    expect("response" in result && result.response.status).toBe(413);
    expect(pulled).toBeLessThan(1024 * 1024);
  });

  it("still reads a normal streamed body under the cap", async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"a":'));
        controller.enqueue(new TextEncoder().encode('"é"}'));
        controller.close();
      },
    });
    const request = new Request(BASE, {
      method: "POST",
      body: stream,
      // @ts-expect-error Node's fetch needs this for a stream body.
      duplex: "half",
    });
    const result = await readBody(request, z.object({ a: z.string() }));
    expect(result).toEqual({ data: { a: "é" } });
  });
});

// -----------------------------------------------------------------------------------------------
// HOIST_CONTACT_EMAIL in a mailto href
// -----------------------------------------------------------------------------------------------

describe("contactEmail cannot inject into the mailto href", () => {
  it.each([
    "help@example.com?cc=boss%40evil.example",
    "help@example.com?subject=Refund&body=Click",
    "help@example.com%0D%0ABcc:x",
    "help@example.com#fragment",
    "help@example.com,other@example.com",
    "help@example.com;x",
    "help@example.com\r\nBcc: x@evil.example",
    "a@b.c\r\nBcc:",
    "javascript:alert(1)//@example.com",
    "help@exa/mple.com",
    "help@example.com\\",
    "help@.example.com",
    "help@example..com",
  ])("rejects %j", (value) => {
    expect(contactEmail({ HOIST_CONTACT_EMAIL: value })).toBeNull();
  });

  it("accepts ordinary addresses, including plus and dotted local parts and subdomains", () => {
    for (const value of [
      "help@hoist.example",
      "first.last+plans@mail.hoist.example",
      "Support_Team-1@hoist-app.co.uk",
    ]) {
      expect(contactEmail({ HOIST_CONTACT_EMAIL: value }), value).toBe(value);
    }
    expect(contactEmail({ HOIST_CONTACT_EMAIL: "\r\nhelp@hoist.example\r\n" })).toBe(
      "help@hoist.example",
    );
  });
});

// -----------------------------------------------------------------------------------------------
// Per-email buckets: what counts as the same email
// -----------------------------------------------------------------------------------------------

describe("per-email bucket identity", () => {
  function untrusted() {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("HOIST_DEV_HARNESS", "");
    vi.stubEnv("HOIST_TRUST_PROXY", "");
    vi.spyOn(console, "warn").mockImplementation(() => {});
  }
  const resetFor = (email: unknown) =>
    resetRequestRoute.POST(req("/api/auth/reset-request", { body: { email } }));

  it("plus-addressed emails are separate accounts and separate buckets; case is not", async () => {
    untrusted();
    const rule = SUBJECT_RATE_LIMITS.email["reset-request"];
    for (let i = 0; i < rule.capacity; i++)
      expect((await resetFor("Pat@Example.com")).status).toBe(200);
    expect((await resetFor(" pat@example.com ")).status).toBe(429);
    // The Kelvin sign lower-cases to an ASCII "k": same bucket as the account it would reach.
    for (let i = 0; i < rule.capacity; i++)
      expect((await resetFor("k@example.com")).status).toBe(200);
    expect((await resetFor("K@example.com")).status).toBe(429);
    // "pat+x@" is a different account (emails are matched exactly), so its own bucket.
    expect((await resetFor("pat+x@example.com")).status).toBe(200);
  });

  it("invalid reset bodies never spend the email bucket", async () => {
    untrusted();
    for (const body of [{}, { email: "" }, { email: "pat" }, { email: 42 }, { email: "a b@x.y" }]) {
      for (let i = 0; i < 5; i++) {
        expect(
          (await resetRequestRoute.POST(req("/api/auth/reset-request", { body }))).status,
        ).toBe(400);
      }
    }
    expect((await resetFor("a@x.example")).status).toBe(200);
  });

  it("mails a known account at most `capacity` times across rotating addresses", async () => {
    const sent: MailMessage[] = [];
    setMailer({ send: async (message) => void sent.push(message) });
    const { email } = await account();
    for (let i = 0; i < 20; i++) {
      await resetRequestRoute.POST(
        req("/api/auth/reset-request", { body: { email }, xff: `203.0.113.${i + 1}` }),
      );
    }
    expect(sent.filter((m) => m.to === email)).toHaveLength(
      SUBJECT_RATE_LIMITS.email["reset-request"].capacity,
    );
  });

  it("Retry-After agrees with the wait in the message", async () => {
    untrusted();
    const email = "wait@example.com";
    let last: Response | undefined;
    for (let i = 0; i <= SUBJECT_RATE_LIMITS.email.login.capacity; i++) {
      last = await loginRoute.POST(
        req("/api/auth/login", { body: { email, password: "nope-nope-1" } }),
      );
    }
    expect(last!.status).toBe(429);
    const retry = Number(last!.headers.get("retry-after"));
    expect(Number.isInteger(retry)).toBe(true);
    expect((await last!.json()).error.message).toBe(
      `Too many attempts. Try again in ${retry} seconds.`,
    );
    expect(last!.headers.get("cache-control")).toBe("no-store");
  });
});

// -----------------------------------------------------------------------------------------------
// Per-account buckets
// -----------------------------------------------------------------------------------------------

describe("per-account buckets", () => {
  it(
    "account deletion is limited per account across rotating addresses",
    { timeout: 60_000 },
    async () => {
      const { cookie } = await account();
      const rule = SUBJECT_RATE_LIMITS.user.account;
      for (let i = 0; i < rule.capacity; i++) {
        const r = await accountRoute.DELETE(
          req("/api/account", {
            method: "DELETE",
            body: { password: "wrong-wrong-1" },
            cookie,
            xff: `10.9.0.${i + 1}`,
          }),
        );
        expect(r.status).toBe(400);
      }
      const blocked = await accountRoute.DELETE(
        req("/api/account", {
          method: "DELETE",
          body: { password: PASSWORD },
          cookie,
          xff: "10.9.1.1",
        }),
      );
      expect(blocked.status).toBe(429);
      expect(blocked.headers.get("retry-after")).not.toBeNull();
    },
  );

  it(
    "the password bucket survives the new session a password change hands out",
    { timeout: 60_000 },
    async () => {
      const { cookie } = await account();
      const rule = SUBJECT_RATE_LIMITS.user.password;
      for (let i = 0; i < rule.capacity - 1; i++) {
        await passwordRoute.POST(
          req("/api/auth/password", {
            body: { currentPassword: "wrong-wrong-1", newPassword: "x" },
            cookie,
            xff: `10.8.0.${i + 1}`,
          }),
        );
      }
      const changed = await passwordRoute.POST(
        req("/api/auth/password", {
          body: { currentPassword: PASSWORD, newPassword: "fresh-heron-maple-42" },
          cookie,
          xff: "10.8.1.1",
        }),
      );
      expect(changed.status).toBe(200);
      const fresh = /hoist_session=([^;]+)/.exec(changed.headers.get("set-cookie") ?? "")![1]!;
      const next = await passwordRoute.POST(
        req("/api/auth/password", {
          body: { currentPassword: "wrong", newPassword: "x" },
          cookie: `${SESSION_COOKIE}=${fresh}`,
          xff: "10.8.1.2",
        }),
      );
      expect(next.status).toBe(429);
    },
  );

  it("guests get 401 from every per-account route before any bucket, and buckets do not leak", async () => {
    for (let i = 0; i < 25; i++) {
      expect(
        (await passwordRoute.POST(req("/api/auth/password", { body: {}, xff: `10.7.0.${i}` })))
          .status,
      ).toBe(401);
      expect(
        (
          await accountRoute.DELETE(
            req("/api/account", { method: "DELETE", body: {}, xff: `10.7.1.${i}` }),
          )
        ).status,
      ).toBe(401);
      expect(
        (await accountRoute.PATCH(req("/api/account", { method: "PATCH", body: {} }))).status,
      ).toBe(401);
    }
    const a = await account();
    const b = await account();
    for (let i = 0; i < SUBJECT_RATE_LIMITS.user.profile.capacity + 1; i++) {
      await accountRoute.PATCH(
        req("/api/account", { method: "PATCH", body: { displayName: `A${i}` }, cookie: a.cookie }),
      );
    }
    const other = await accountRoute.PATCH(
      req("/api/account", { method: "PATCH", body: { displayName: "B" }, cookie: b.cookie }),
    );
    expect(other.status).toBe(200);
  });
});

// -----------------------------------------------------------------------------------------------
// Malformed, oversized and duplicated cookies on every API route
// -----------------------------------------------------------------------------------------------

describe("cookie sweep over every API route", () => {
  type Handler = (request: NextRequest, context: never) => Promise<Response>;
  const params = (value: Record<string, string>) => ({ params: Promise.resolve(value) }) as never;
  const ROUTES: [string, string, Handler, (() => never) | undefined, unknown][] = [
    ["PATCH", "/api/account", accountRoute.PATCH, undefined, { displayName: "Cookie" }],
    ["DELETE", "/api/account", accountRoute.DELETE, undefined, { password: "wrong-wrong-1" }],
    ["POST", "/api/auth/login", loginRoute.POST, undefined, { email: "c@x.example" }],
    [
      "POST",
      "/api/auth/password",
      passwordRoute.POST,
      undefined,
      { currentPassword: "a", newPassword: "b" },
    ],
    [
      "POST",
      "/api/auth/reset-confirm",
      resetConfirmRoute.POST,
      undefined,
      { token: "t", password: "p" },
    ],
    [
      "POST",
      "/api/auth/reset-request",
      resetRequestRoute.POST,
      undefined,
      { email: "c@x.example" },
    ],
    ["GET", "/api/auth/session", sessionRoute.GET, undefined, undefined],
    ["POST", "/api/auth/signup", signupRoute.POST, undefined, { email: "bad" }],
    ["POST", "/api/billing/checkout", checkoutRoute.POST, undefined, {}],
    ["POST", "/api/billing/manage", manageRoute.POST, undefined, {}],
    ["GET", "/api/certificates", certificatesRoute.GET, undefined, undefined],
    [
      "GET",
      "/api/certificates/x",
      certificateRoute.GET as Handler,
      () => params({ id: "x" }),
      undefined,
    ],
    [
      "GET",
      "/api/code/project/x",
      codeRoute.GET as Handler,
      () => params({ scope: "project", id: "x" }),
      undefined,
    ],
    [
      "PUT",
      "/api/code/project/x",
      codeRoute.PUT as Handler,
      () => params({ scope: "project", id: "x" }),
      { files: {} },
    ],
    [
      "DELETE",
      "/api/code/project/x",
      codeRoute.DELETE as Handler,
      () => params({ scope: "project", id: "x" }),
      undefined,
    ],
    ["GET", "/api/dev/outbox?to=a@b.c", outboxRoute.GET, undefined, undefined],
    ["GET", "/api/progress", progressRoute.GET, undefined, undefined],
    ["POST", "/api/progress/sync", syncRoute.POST, undefined, { events: [] }],
    // Last: it ends the session the valid-token cookie names.
    ["POST", "/api/auth/logout", logoutRoute.POST, undefined, {}],
  ];

  it(
    "never answers 500, and a junk cookie never reads as signed in",
    { timeout: 600_000 },
    async () => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      vi.spyOn(console, "error").mockImplementation(() => {});
      const s = SESSION_COOKIE;
      const o = BILLING_OVERRIDE_COOKIE;
      const cookies = (token: string): [string, boolean][] => [
        [`${s}=%E0%A4%A`, false],
        [`${s}=%`, false],
        [`${s}=${"A".repeat(43)}`, false],
        [`${s}=${"A".repeat(8000)}`, false],
        [`${s}`, false],
        [`=; ;;${s}==; =${s}`, false],
        [`${s}=${token}%`, false],
        [`${s}="${token}"`, false],
        [`${s}=${encodeURIComponent(token + "\u0000")}`, false],
        [`${s}=junk; ${s}=${token}`, false],
        [`${s}=${token}; ${s}=junk`, true],
        [`${o}=%; ${o}=true; ${s}=%zz`, false],
        [`${o}=${"t".repeat(8000)}`, false],
        [`${o}=true; ${o}=true; ${o}=false`, false],
        [`${s}=ÿþ`, false],
      ];
      let ip = 0;
      for (const billing of ["false", "true"]) {
        vi.stubEnv("BILLING_ENABLED", billing);
        for (const [cookie, signedIn] of cookies((await account()).token)) {
          for (const [method, path, handler, context, body] of ROUTES) {
            // With billing off only the billing routes behave differently.
            if (billing === "false" && !path.startsWith("/api/billing")) continue;
            authLimiter().reset();
            const response = await handler(
              req(path, { method, body, cookie, xff: `172.16.${ip % 250}.${(ip++ % 200) + 1}` }),
              (context?.() ?? (undefined as never)) as never,
            );
            const label = `${method} ${path} with ${cookie.slice(0, 60)}`;
            expect(response.status, label).not.toBe(500);
            if (response.status >= 500) {
              // Only the designed "billing is not configured" answers (no provider in tests).
              const { error } = (await response.clone().json()) as { error: { code: string } };
              expect(["billing_not_configured", "manage_not_configured"], label).toContain(
                error.code,
              );
            }
            if (path === "/api/auth/session") {
              const who = (await response.json()) as { user: unknown };
              expect(who.user !== null, cookie.slice(0, 60)).toBe(signedIn);
            }
          }
        }
      }
    },
  );
});

// Keep AUTH_RATE_LIMITS referenced so a rename of a per-IP rule shows up here too.
it("per-IP rules exist for every guarded route", () => {
  expect(Object.keys(AUTH_RATE_LIMITS).sort()).toEqual(
    ["account", "login", "password", "reset-confirm", "reset-request", "signup"].sort(),
  );
});
