// @vitest-environment node
/**
 * Milestone 12: `POST /api/billing/manage`, behind the Settings "Manage subscription" button.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type * as ProviderModule from "@/lib/billing/provider";

vi.hoisted(() => {
  process.env.HOIST_DB_PATH = ":memory:";
});

const providerState = vi.hoisted(() => ({
  manage: undefined as undefined | ((user: { email: string }) => Promise<string | null>),
}));

vi.mock("@/lib/billing/provider", async (importOriginal) => {
  const actual = await importOriginal<typeof ProviderModule>();
  return {
    ...actual,
    getBillingProvider: () => {
      const base = new actual.NotConfiguredBillingProvider();
      if (!providerState.manage) return base;
      return Object.assign(base, { manageSubscriptionUrl: providerState.manage });
    },
  };
});

import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { POST as manage } from "@/app/api/billing/manage/route";
import { createSession, setPlan } from "@/lib/auth/accounts";
import { SESSION_COOKIE } from "@/lib/auth/api";
import { getDb } from "@/lib/db/client";
import { users } from "@/lib/db/schema";

const BASE = "http://localhost:3000";
const saved = process.env.BILLING_ENABLED;

beforeEach(() => {
  process.env.BILLING_ENABLED = "true";
  providerState.manage = undefined;
});
afterEach(() => {
  if (saved === undefined) delete process.env.BILLING_ENABLED;
  else process.env.BILLING_ENABLED = saved;
});

function account(plan: "free" | "pro") {
  const db = getDb();
  const id = randomUUID();
  const email = `${id}@example.com`;
  db.insert(users).values({ id, email, passwordHash: "x", displayName: "Grace" }).run();
  if (plan === "pro") setPlan(db, email, "pro");
  return { cookie: `${SESSION_COOKIE}=${createSession(db, id).token}`, email };
}

function post(init: { origin?: string | null; cookie?: string } = {}) {
  const headers: Record<string, string> = { host: "localhost:3000" };
  if (init.origin !== null) headers.origin = init.origin ?? BASE;
  if (init.cookie) headers.cookie = init.cookie;
  return manage(
    new NextRequest(`${BASE}/api/billing/manage`, { method: "POST", headers, body: "{}" }),
  );
}

describe("POST /api/billing/manage", () => {
  it("refuses a foreign origin", async () => {
    expect((await post({ origin: "https://evil.example" })).status).toBe(403);
  });

  it("has nothing to manage while billing is off", async () => {
    delete process.env.BILLING_ENABLED;
    const response = await post({ cookie: account("pro").cookie });
    expect(response.status).toBe(409);
    expect((await response.json()).error.code).toBe("billing_disabled");
  });

  it("needs a signed-in Pro account", async () => {
    expect((await post()).status).toBe(401);
    const free = await post({ cookie: account("free").cookie });
    expect(free.status).toBe(409);
    expect((await free.json()).error.code).toBe("not_pro");
  });

  it("says management is not configured with the default provider", async () => {
    const response = await post({ cookie: account("pro").cookie });
    expect(response.status).toBe(503);
    expect((await response.json()).error).toEqual({
      code: "manage_not_configured",
      message: "Subscription management is not configured yet.",
    });
  });

  it("returns the provider's URL for the signed-in Pro account", async () => {
    const seen: string[] = [];
    providerState.manage = async (user) => {
      seen.push(user.email);
      return "https://billing.example/portal/xyz";
    };
    const { cookie, email } = account("pro");
    const response = await post({ cookie });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ url: "https://billing.example/portal/xyz" });
    expect(seen).toEqual([email]);
  });

  it("treats a provider with no page for this account (or a failure) as not configured", async () => {
    providerState.manage = async () => null;
    expect((await post({ cookie: account("pro").cookie })).status).toBe(503);
    providerState.manage = async () => {
      throw new Error("provider down");
    };
    expect((await post({ cookie: account("pro").cookie })).status).toBe(503);
  });
});
