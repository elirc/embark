// @vitest-environment node
/**
 * Milestone 11: the billing flag, the dev/test override and the entitlement matrix (SPEC 5.17),
 * plus the read-only session lookup the lock screen uses.
 */
import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { canAccess } from "@/lib/access/entitlement";
import {
  billingOverrideAllowed,
  isBillingEnabled,
  parseBillingOverride,
  resolveBillingEnabled,
} from "@/lib/access/flags";
import { lookupSessionUser } from "@/lib/access/session";
import { createSession, SESSION_MS } from "@/lib/auth/accounts";
import { openDb, type Db } from "@/lib/db/client";
import { sessions, users } from "@/lib/db/schema";

describe("isBillingEnabled", () => {
  it("is on only for the exact string true", () => {
    expect(isBillingEnabled({ BILLING_ENABLED: "true" })).toBe(true);
    for (const value of ["false", "FALSE", "0", "1", "yes", "True", " true", "", undefined]) {
      expect(isBillingEnabled({ BILLING_ENABLED: value })).toBe(false);
    }
    expect(isBillingEnabled({})).toBe(false);
  });

  it('BILLING_ENABLED="false" disables billing (no boolean coercion)', () => {
    expect(isBillingEnabled({ BILLING_ENABLED: "false" })).toBe(false);
    expect(resolveBillingEnabled(undefined, { BILLING_ENABLED: "false" })).toBe(false);
    expect(
      resolveBillingEnabled(undefined, { BILLING_ENABLED: "false", NODE_ENV: "production" }),
    ).toBe(false);
  });

  it("reads process.env by default", () => {
    const before = process.env.BILLING_ENABLED;
    try {
      process.env.BILLING_ENABLED = "true";
      expect(isBillingEnabled()).toBe(true);
      process.env.BILLING_ENABLED = "false";
      expect(isBillingEnabled()).toBe(false);
    } finally {
      if (before === undefined) delete process.env.BILLING_ENABLED;
      else process.env.BILLING_ENABLED = before;
    }
  });
});

describe("the billing override (dev and test only)", () => {
  it("parses only true and false", () => {
    expect(parseBillingOverride("true")).toBe(true);
    expect(parseBillingOverride("false")).toBe(false);
    for (const value of ["1", "0", "on", "TRUE", "", null, undefined]) {
      expect(parseBillingOverride(value)).toBeUndefined();
    }
  });

  it("is allowed in development and test, never in production or when NODE_ENV is unset", () => {
    expect(billingOverrideAllowed({ NODE_ENV: "development" })).toBe(true);
    expect(billingOverrideAllowed({ NODE_ENV: "test" })).toBe(true);
    expect(billingOverrideAllowed({ NODE_ENV: "production" })).toBe(false);
    expect(billingOverrideAllowed({ NODE_ENV: "production", HOIST_DEV_HARNESS: "1" })).toBe(false);
    expect(billingOverrideAllowed({})).toBe(false);
  });

  it("replaces BILLING_ENABLED in development, both ways", () => {
    const dev = { NODE_ENV: "development" };
    expect(resolveBillingEnabled("true", dev)).toBe(true);
    expect(resolveBillingEnabled("false", { ...dev, BILLING_ENABLED: "true" })).toBe(false);
    expect(resolveBillingEnabled("junk", { ...dev, BILLING_ENABLED: "true" })).toBe(true);
    expect(resolveBillingEnabled(undefined, dev)).toBe(false);
  });

  it("is ignored in production", () => {
    expect(resolveBillingEnabled("true", { NODE_ENV: "production" })).toBe(false);
    expect(
      resolveBillingEnabled("false", { NODE_ENV: "production", BILLING_ENABLED: "true" }),
    ).toBe(true);
    expect(resolveBillingEnabled("true", { NODE_ENV: "production", HOIST_DEV_HARNESS: "1" })).toBe(
      false,
    );
  });
});

describe("canAccess", () => {
  const free = { access: "free" as const };
  const pro = { access: "pro" as const };
  const freeUser = { plan: "free" as const };
  const proUser = { plan: "pro" as const };

  it.each([
    // billing, item, user, expected
    [false, free, null, true],
    [false, pro, null, true],
    [false, pro, freeUser, true],
    [false, pro, proUser, true],
    [true, free, null, true],
    [true, free, freeUser, true],
    [true, free, proUser, true],
    [true, pro, null, false],
    [true, pro, undefined, false],
    [true, pro, freeUser, false],
    [true, pro, proUser, true],
  ] as const)("billing %s, %o, user %o → %s", (billing, item, user, expected) => {
    expect(canAccess(item, user, billing)).toBe(expected);
  });

  it("defaults to BILLING_ENABLED", () => {
    const before = process.env.BILLING_ENABLED;
    try {
      delete process.env.BILLING_ENABLED;
      expect(canAccess(pro, null)).toBe(true);
      process.env.BILLING_ENABLED = "true";
      expect(canAccess(pro, null)).toBe(false);
      expect(canAccess(pro, proUser)).toBe(true);
    } finally {
      if (before === undefined) delete process.env.BILLING_ENABLED;
      else process.env.BILLING_ENABLED = before;
    }
  });
});

describe("lookupSessionUser", () => {
  let db: Db;
  let close: () => void;
  let userId: string;

  beforeEach(() => {
    const handle = openDb(":memory:");
    db = handle.db;
    close = () => handle.sqlite.close();
    userId = randomUUID();
    db.insert(users)
      .values({ id: userId, email: "ada@example.com", passwordHash: "x", displayName: "Ada" })
      .run();
  });
  afterEach(() => close());

  it("finds the user and plan behind a live session token", () => {
    const { token } = createSession(db, userId, 1_000);
    expect(lookupSessionUser(db, token, 2_000)).toEqual({
      id: userId,
      displayName: "Ada",
      plan: "free",
    });
    db.update(users).set({ plan: "pro" }).run();
    expect(lookupSessionUser(db, token, 2_000)?.plan).toBe("pro");
  });

  it("refuses missing, malformed, unknown and expired tokens", () => {
    const { token } = createSession(db, userId, 1_000);
    expect(lookupSessionUser(db, undefined)).toBeNull();
    expect(lookupSessionUser(db, "short")).toBeNull();
    expect(lookupSessionUser(db, "A".repeat(43))).toBeNull();
    expect(lookupSessionUser(db, token, 1_000 + SESSION_MS)).toBeNull();
  });

  it("never extends the session", () => {
    const { token, expiresAt } = createSession(db, userId, 1_000);
    // Late in the session's life, where validateSession would slide it forward.
    expect(lookupSessionUser(db, token, expiresAt - 1_000)).not.toBeNull();
    const row = db.select().from(sessions).get();
    expect(row!.expiresAt.getTime()).toBe(expiresAt);
  });
});
