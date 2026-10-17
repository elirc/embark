// @vitest-environment node
/** Auth building blocks (SPEC 5.16): passwords, tokens, sessions, resets, rate limits, origins. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  authenticate,
  consumeResetToken,
  createResetToken,
  createSession,
  createUser,
  deleteSessionByToken,
  deleteUser,
  deleteUserSessions,
  EmailTakenError,
  findUserByEmail,
  invalidateResetTokens,
  publicUser,
  RESET_TOKEN_MS,
  SESSION_MS,
  setDisplayName,
  setPassword,
  setPlan,
  validateSession,
} from "@/lib/auth/accounts";
import { COMMON_PASSWORDS, isCommonPassword } from "@/lib/auth/common-passwords";
import {
  hashPassword,
  MIN_PASSWORD_LENGTH,
  passwordProblem,
  verifyAgainstDummy,
  verifyPassword,
} from "@/lib/auth/password";
import { AUTH_RATE_LIMITS, authLimiter, createRateLimiter } from "@/lib/auth/rate-limit";
import { clientIp, expectedOrigin, isSameOrigin, safeRedirect } from "@/lib/auth/request";
import { DisplayNameSchema, LoginSchema, SignupSchema } from "@/lib/auth/schemas";
import { looksLikeToken, randomToken, safeEqual, sha256Hex } from "@/lib/auth/tokens";
import { openDb, type Db } from "@/lib/db/client";
import { completions, sessions } from "@/lib/db/schema";
import {
  ConsoleMailer,
  devMailEnabled,
  devOutbox,
  getMailer,
  NullMailer,
  setMailer,
} from "@/lib/mail";

describe("passwords", () => {
  it("hashes with argon2id and verifies", async () => {
    const hash = await hashPassword("correct horse battery");
    expect(hash).toMatch(/^\$argon2id\$/);
    expect(hash).not.toContain("correct horse");
    expect(await verifyPassword(hash, "correct horse battery")).toBe(true);
    expect(await verifyPassword(hash, "wrong horse battery")).toBe(false);
    expect(await verifyPassword("not a hash", "x")).toBe(false);
    expect(await verifyAgainstDummy("anything")).toBe(false);
  });

  it("requires 10 characters and refuses common and personal passwords", () => {
    expect(MIN_PASSWORD_LENGTH).toBe(10);
    expect(passwordProblem("short")).toMatch(/at least 10/);
    expect(passwordProblem("x".repeat(201))).toMatch(/at most/);
    expect(passwordProblem("password123")).toMatch(/too common/);
    expect(passwordProblem("QWERTYUIOP")).toMatch(/too common/);
    expect(passwordProblem("aaaaaaaaaaaa")).toMatch(/too common/);
    expect(passwordProblem("adalovelace", { email: "adalovelace@example.com" })).toMatch(/email/);
    expect(passwordProblem("ada@example.com", { email: "ada@example.com" })).toMatch(/email/);
    expect(passwordProblem("Grace Hopper", { displayName: "grace hopper" })).toMatch(/name/);
    expect(passwordProblem("lantern-otter-violet")).toBeNull();
  });

  it("bundles a list of about 500 common passwords", () => {
    expect(COMMON_PASSWORDS.size).toBeGreaterThanOrEqual(500);
    expect(isCommonPassword("1234567890")).toBe(true);
    expect(isCommonPassword("")).toBe(false);
  });
});

describe("tokens", () => {
  it("makes 256-bit url-safe tokens and hashes them", () => {
    const token = randomToken();
    expect(looksLikeToken(token)).toBe(true);
    expect(looksLikeToken("short")).toBe(false);
    expect(looksLikeToken(42)).toBe(false);
    expect(randomToken()).not.toBe(token);
    expect(sha256Hex("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });

  it("compares in constant time", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });
});

describe("rate limiter (token bucket)", () => {
  it("allows a burst, then refills one token per interval", () => {
    const limiter = createRateLimiter();
    const rule = { capacity: 3, refillMs: 1000 };
    for (let i = 0; i < 3; i++) expect(limiter.take("k", rule, 0).ok).toBe(true);
    const blocked = limiter.take("k", rule, 0);
    expect(blocked).toMatchObject({ ok: false, remaining: 0, retryAfterMs: 1000 });
    expect(limiter.take("k", rule, 500)).toMatchObject({ ok: false, retryAfterMs: 500 });
    expect(limiter.take("k", rule, 1000).ok).toBe(true);
    expect(limiter.take("other", rule, 0).ok).toBe(true);
    limiter.reset();
    expect(limiter.take("k", rule, 1000)).toMatchObject({ ok: true, remaining: 2 });
  });

  it("has a rule per auth route and one shared limiter", () => {
    expect(Object.keys(AUTH_RATE_LIMITS).sort()).toEqual(
      ["account", "login", "password", "reset-confirm", "reset-request", "signup"].sort(),
    );
    expect(authLimiter()).toBe(authLimiter());
  });

  it("forgets full buckets when it grows too large", () => {
    const limiter = createRateLimiter();
    const rule = { capacity: 1, refillMs: 1 };
    for (let i = 0; i < 50_002; i++) limiter.take(`k${i}`, rule, i < 50_001 ? 0 : 10);
    expect(limiter.take("k1", rule, 10).ok).toBe(true);
  });
});

describe("request checks", () => {
  const req = (headers: Record<string, string>, url = "http://localhost:3000/api/auth/login") =>
    new Request(url, { method: "POST", headers });

  it("accepts only a same-origin Origin header", () => {
    expect(isSameOrigin(req({ origin: "http://localhost:3000", host: "localhost:3000" }))).toBe(
      true,
    );
    expect(isSameOrigin(req({ origin: "http://evil.example", host: "localhost:3000" }))).toBe(
      false,
    );
    expect(isSameOrigin(req({ origin: "https://localhost:3000", host: "localhost:3000" }))).toBe(
      false,
    );
    expect(isSameOrigin(req({ host: "localhost:3000" }))).toBe(false);
    expect(isSameOrigin(req({ origin: "null" }))).toBe(false);
    expect(isSameOrigin(req({ origin: "::not a url" }))).toBe(false);
  });

  it("uses HOIST_PUBLIC_URL as the expected origin when set", () => {
    vi.stubEnv("HOIST_PUBLIC_URL", "https://hoist.example");
    expect(expectedOrigin(req({}))).toBe("https://hoist.example");
    expect(isSameOrigin(req({ origin: "https://hoist.example" }))).toBe(true);
    expect(isSameOrigin(req({ origin: "http://localhost:3000", host: "localhost:3000" }))).toBe(
      false,
    );
    vi.stubEnv("HOIST_PUBLIC_URL", "not a url");
    expect(expectedOrigin(req({ host: "localhost:3000" }))).toBe("http://localhost:3000");
    vi.unstubAllEnvs();
  });

  it("reads the client IP from X-Forwarded-For only when a proxy is trusted", () => {
    // Under NODE_ENV=test (like next dev and the dev harness) one hop is trusted: the right-most
    // entry, the one the nearest proxy appended.
    expect(clientIp(req({ "x-forwarded-for": "203.0.113.5, 10.0.0.1" }))).toBe("10.0.0.1");
    expect(clientIp(req({ "x-forwarded-for": "198.51.100.7" }))).toBe("198.51.100.7");
    expect(clientIp(req({ "x-real-ip": "198.51.100.7" }))).toBeNull();
    expect(clientIp(req({}))).toBeNull();
    const production = { NODE_ENV: "production" };
    expect(clientIp(req({ "x-forwarded-for": "198.51.100.7" }), production)).toBeNull();
  });

  it("allows only same-origin relative redirects", () => {
    expect(safeRedirect("/projects/constellation-map/build?x=1#top")).toBe(
      "/projects/constellation-map/build?x=1#top",
    );
    expect(safeRedirect(null)).toBe("/dashboard");
    expect(safeRedirect("https://evil.example/")).toBe("/dashboard");
    expect(safeRedirect("//evil.example/")).toBe("/dashboard");
    expect(safeRedirect("/\\evil.example")).toBe("/dashboard");
    expect(safeRedirect("/a\\b")).toBe("/dashboard");
    expect(safeRedirect("/\tevil")).toBe("/dashboard");
    expect(safeRedirect("javascript:alert(1)")).toBe("/dashboard");
    expect(safeRedirect("/login?redirect=/x")).toBe("/dashboard");
    expect(safeRedirect("/signup")).toBe("/dashboard");
    expect(safeRedirect("/settings", "/")).toBe("/settings");
  });
});

describe("request schemas", () => {
  it("normalises emails and checks fields", () => {
    expect(LoginSchema.parse({ email: "  Ada@Example.COM ", password: "x" }).email).toBe(
      "ada@example.com",
    );
    expect(SignupSchema.safeParse({ email: "nope", password: "x", displayName: "A" }).success).toBe(
      false,
    );
    expect(DisplayNameSchema.safeParse("   ").success).toBe(false);
    expect(DisplayNameSchema.safeParse("bad\u0007name").success).toBe(false);
    expect(DisplayNameSchema.parse("  Ada  ")).toBe("Ada");
  });
});

describe("accounts in the database", () => {
  let db: Db;
  beforeEach(() => {
    db = openDb(":memory:").db;
  });

  it("creates users with unique, lower-cased emails and authenticates them", async () => {
    const user = await createUser(db, {
      email: "Ada@Example.com",
      password: "lantern-otter-violet",
      displayName: " Ada ",
    });
    expect(user).toMatchObject({ email: "ada@example.com", displayName: "Ada", plan: "free" });
    expect(user.passwordHash).toMatch(/^\$argon2id\$/);
    await expect(
      createUser(db, { email: "ada@example.com", password: "x", displayName: "B" }),
    ).rejects.toBeInstanceOf(EmailTakenError);
    expect((await authenticate(db, "ADA@example.com", "lantern-otter-violet"))?.id).toBe(user.id);
    expect(await authenticate(db, "ada@example.com", "wrong-password!")).toBeNull();
    expect(await authenticate(db, "nobody@example.com", "lantern-otter-violet")).toBeNull();
    expect(publicUser(user)).toEqual({
      id: user.id,
      email: "ada@example.com",
      displayName: "Ada",
      plan: "free",
      createdAt: user.createdAt.getTime(),
    });
    expect(Object.keys(publicUser(user))).not.toContain("passwordHash");
    expect(setDisplayName(db, user.id, " Countess ")!.displayName).toBe("Countess");
    expect(setPlan(db, "ADA@example.com", "pro")!.plan).toBe("pro");
    expect(setPlan(db, "nobody@example.com", "pro")).toBeUndefined();
  });

  it("keeps sessions as hashes, expires them after 30 days and slides them", async () => {
    const user = await createUser(db, {
      email: "s@example.com",
      password: "lantern-otter-violet",
      displayName: "S",
    });
    const t0 = Date.UTC(2026, 0, 1);
    const { token, expiresAt } = createSession(db, user.id, t0);
    expect(expiresAt).toBe(t0 + SESSION_MS);
    const row = db.select().from(sessions).get()!;
    expect(row.id).toBe(sha256Hex(token));
    expect(row.id).not.toBe(token);
    // Early in its life: no renewal.
    expect(validateSession(db, token, t0 + 86_400_000)!.renewedUntil).toBeUndefined();
    // Past half-life: renewed to 30 days from now.
    const later = t0 + 20 * 86_400_000;
    expect(validateSession(db, token, later)).toMatchObject({ renewedUntil: later + SESSION_MS });
    // Expired: refused and removed.
    expect(validateSession(db, token, later + SESSION_MS + 1)).toBeNull();
    expect(db.select().from(sessions).all()).toHaveLength(0);
    expect(validateSession(db, "garbage", t0)).toBeNull();
    expect(validateSession(db, randomToken(), t0)).toBeNull();
  });

  it("ends sessions on log-out, password change and account deletion", async () => {
    const user = await createUser(db, {
      email: "e@example.com",
      password: "lantern-otter-violet",
      displayName: "E",
    });
    const a = createSession(db, user.id);
    const b = createSession(db, user.id);
    deleteSessionByToken(db, a.token);
    deleteSessionByToken(db, "not-a-token");
    expect(validateSession(db, a.token)).toBeNull();
    expect(validateSession(db, b.token)).not.toBeNull();
    const c = createSession(db, user.id);
    deleteUserSessions(db, user.id, validateSession(db, c.token)!.sessionId);
    expect(validateSession(db, b.token)).toBeNull();
    expect(validateSession(db, c.token)).not.toBeNull();
    await setPassword(db, user.id, "new-lantern-otter");
    deleteUserSessions(db, user.id);
    expect(validateSession(db, c.token)).toBeNull();
    expect(await authenticate(db, "e@example.com", "new-lantern-otter")).not.toBeNull();
    const d = createSession(db, user.id);
    db.insert(completions)
      .values({ userId: user.id, itemType: "task", itemId: "p/t", xp: 10, completedAt: new Date() })
      .run();
    deleteUser(db, user.id);
    expect(validateSession(db, d.token)).toBeNull();
    expect(findUserByEmail(db, "e@example.com")).toBeUndefined();
    expect(db.select().from(completions).all()).toHaveLength(0);
  });

  it("uses reset tokens once, within an hour", async () => {
    const user = await createUser(db, {
      email: "r@example.com",
      password: "lantern-otter-violet",
      displayName: "R",
    });
    const t0 = Date.UTC(2026, 0, 1);
    const token = createResetToken(db, user.id, t0);
    expect(consumeResetToken(db, "nope", t0)).toBeNull();
    expect(consumeResetToken(db, token, t0 + 1000)).toBe(user.id);
    expect(consumeResetToken(db, token, t0 + 2000)).toBeNull();
    const old = createResetToken(db, user.id, t0);
    expect(consumeResetToken(db, old, t0 + RESET_TOKEN_MS + 1)).toBeNull();
    const other = createResetToken(db, user.id, t0);
    invalidateResetTokens(db, user.id, t0);
    expect(consumeResetToken(db, other, t0 + 1)).toBeNull();
  });
});

describe("mailer", () => {
  it("logs to the console in development and keeps a dev outbox", async () => {
    const lines: string[] = [];
    await new ConsoleMailer((l) => lines.push(l)).send({
      to: "a@example.com",
      subject: "Hi",
      text: "Body",
    });
    expect(lines[0]).toContain("To: a@example.com");
    expect(lines[0]).toContain("Body");
    const warnings: string[] = [];
    await new NullMailer((l) => warnings.push(l)).send({
      to: "a@example.com",
      subject: "Reset",
      text: "secret link",
    });
    expect(warnings[0]).not.toContain("secret link");
    expect(devMailEnabled({ NODE_ENV: "development" })).toBe(true);
    expect(devMailEnabled({ NODE_ENV: "production" })).toBe(false);
    expect(devMailEnabled({ NODE_ENV: "production", HOIST_DEV_HARNESS: "1" })).toBe(true);
    expect(getMailer({ NODE_ENV: "production" })).toBeInstanceOf(NullMailer);
    expect(getMailer({ NODE_ENV: "production", HOIST_MAILER: "console" })).toBeInstanceOf(
      ConsoleMailer,
    );
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    await getMailer({ NODE_ENV: "test" }).send({ to: "B@example.com", subject: "S", text: "T" });
    expect(devOutbox().get("b@example.com")).toMatchObject({ subject: "S", text: "T" });
    expect(info).toHaveBeenCalled();
    const custom = { send: vi.fn(async () => {}) };
    setMailer(custom);
    expect(getMailer()).toBe(custom);
    setMailer(undefined);
  });
});
