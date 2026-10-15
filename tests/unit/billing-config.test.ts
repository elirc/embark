// @vitest-environment node
/**
 * Milestone 11: the pricing config file, the BillingProvider default and the checkout route
 * (SPEC 5.17).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.HOIST_DB_PATH = ":memory:";
});

import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import raw from "@/config/pricing.json";
import { POST as checkout } from "@/app/api/billing/checkout/route";
import { createSession } from "@/lib/auth/accounts";
import { SESSION_COOKIE } from "@/lib/auth/api";
import { formatPlanPrice, formatPrice, parsePricingConfig, pricing } from "@/lib/billing/config";
import {
  BILLING_NOT_CONFIGURED_MESSAGE,
  type BillingProvider,
  getBillingProvider,
  NotConfiguredBillingProvider,
} from "@/lib/billing/provider";
import { getDb } from "@/lib/db/client";
import { users } from "@/lib/db/schema";

describe("pricing config", () => {
  it("loads config/pricing.json: one yearly plan at 199 with a 14-day refund window", () => {
    expect(pricing.plan.price).toEqual({ amount: 199, currency: "USD", interval: "year" });
    expect(pricing.plan.guarantee.refundDays).toBe(14);
    expect(pricing.plan.includes.length).toBeGreaterThan(0);
    expect(pricing.freeTier).toMatch(/first track/);
    expect(parsePricingConfig(raw)).toEqual(pricing);
  });

  it("formats prices", () => {
    expect(formatPrice(pricing.plan.price)).toBe("$199");
    expect(formatPlanPrice(pricing.plan.price)).toBe("$199 a year");
    expect(formatPrice({ amount: 9.5, currency: "EUR", interval: "month" })).toBe("€9.50");
    expect(formatPlanPrice({ amount: 12, currency: "GBP", interval: "month" })).toBe("£12 a month");
  });

  it("rejects a broken config with the path of each problem", () => {
    const broken = structuredClone(raw) as Record<string, unknown> & typeof raw;
    (broken.plan.price as { amount: unknown }).amount = "199";
    (broken.plan.price as { currency: unknown }).currency = "dollars";
    expect(() => parsePricingConfig(broken)).toThrow(/plan\.price\.amount.*plan\.price\.currency/);
    expect(() => parsePricingConfig({})).toThrow(/config\/pricing\.json is invalid/);
    const noIncludes = structuredClone(raw);
    noIncludes.plan.includes = [];
    expect(() => parsePricingConfig(noIncludes)).toThrow(/plan\.includes/);
    const negativeRefund = structuredClone(raw);
    negativeRefund.plan.guarantee.refundDays = -1;
    expect(() => parsePricingConfig(negativeRefund)).toThrow(/refundDays/);
  });
});

describe("BillingProvider", () => {
  it("defaults to the not-configured provider", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const env of [{}, { BILLING_PROVIDER: "" }, { BILLING_PROVIDER: "none" }]) {
      const provider = getBillingProvider(env);
      expect(provider).toBeInstanceOf(NotConfiguredBillingProvider);
      expect(provider.configured).toBe(false);
    }
    // Unknown names fall back too (with a warning), until a provider is added.
    expect(getBillingProvider({ BILLING_PROVIDER: "stripe" }).id).toBe("not-configured");
    expect(console.warn).toHaveBeenCalledWith(expect.stringMatching(/unknown BILLING_PROVIDER/));
  });

  it("answers checkout with 'Billing is not configured'", async () => {
    const provider: BillingProvider = new NotConfiguredBillingProvider();
    const result = await provider.startCheckout(null);
    expect(result).toEqual({ error: BILLING_NOT_CONFIGURED_MESSAGE });
    expect(BILLING_NOT_CONFIGURED_MESSAGE).toMatch(/^Billing is not configured/);
  });
});

describe("POST /api/billing/checkout", () => {
  const BASE = "http://localhost:3000";
  const saved = { billing: process.env.BILLING_ENABLED, provider: process.env.BILLING_PROVIDER };

  beforeEach(() => {
    delete process.env.BILLING_ENABLED;
    delete process.env.BILLING_PROVIDER;
  });
  afterEach(() => {
    if (saved.billing === undefined) delete process.env.BILLING_ENABLED;
    else process.env.BILLING_ENABLED = saved.billing;
    if (saved.provider === undefined) delete process.env.BILLING_PROVIDER;
    else process.env.BILLING_PROVIDER = saved.provider;
  });

  function post(init: { origin?: string | null; cookie?: string } = {}) {
    const headers: Record<string, string> = { host: "localhost:3000" };
    if (init.origin !== null) headers.origin = init.origin ?? BASE;
    if (init.cookie) headers.cookie = init.cookie;
    return checkout(
      new NextRequest(`${BASE}/api/billing/checkout`, { method: "POST", headers, body: "{}" }),
    );
  }

  it("refuses a foreign origin", async () => {
    process.env.BILLING_ENABLED = "true";
    expect((await post({ origin: "https://evil.example" })).status).toBe(403);
    expect((await post({ origin: null })).status).toBe(403);
  });

  it("has nothing to sell while billing is off", async () => {
    const response = await post();
    expect(response.status).toBe(409);
    expect((await response.json()).error.code).toBe("billing_disabled");
  });

  it("says billing is not configured, for guests and accounts alike", async () => {
    process.env.BILLING_ENABLED = "true";
    const guest = await post();
    expect(guest.status).toBe(503);
    const body = await guest.json();
    expect(body.error.code).toBe("billing_not_configured");
    expect(body.error.message).toMatch(/^Billing is not configured/);

    const db = getDb();
    const id = randomUUID();
    db.insert(users)
      .values({ id, email: `${id}@example.com`, passwordHash: "x", displayName: "Grace" })
      .run();
    const { token } = createSession(db, id);
    const signedIn = await post({ cookie: `${SESSION_COOKIE}=${token}` });
    expect(signedIn.status).toBe(503);
    expect((await signedIn.json()).error.message).toMatch(/^Billing is not configured/);
  });

  it("follows the dev/test override cookie", async () => {
    const on = await post({ cookie: "hoist-billing-override=true" });
    expect(on.status).toBe(503);
    process.env.BILLING_ENABLED = "true";
    const off = await post({ cookie: "hoist-billing-override=false" });
    expect(off.status).toBe(409);
  });
});
