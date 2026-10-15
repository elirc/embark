/**
 * Server-component side of access gating (SPEC 5.17).
 *
 * - `billingEnabled()`: `BILLING_ENABLED`, or in development/test the override cookie (see
 *   flags.ts). In production it never touches `cookies()`, so pages that do not need the
 *   learner stay static.
 * - `checkAccess(item)`: reads the session only for a Pro item while billing is on, so free
 *   items (and everything while billing is off) stay static too. A Pro page with billing on
 *   is rendered per request.
 */
import "server-only";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/auth/api";
import type { Access } from "@/lib/content/schemas";
import { getDb } from "@/lib/db/client";
import { canAccess } from "./entitlement";
import {
  BILLING_OVERRIDE_COOKIE,
  billingOverrideAllowed,
  isBillingEnabled,
  resolveBillingEnabled,
} from "./flags";
import { lookupSessionUser, type SessionUser } from "./session";

export async function billingEnabled(): Promise<boolean> {
  if (!billingOverrideAllowed()) return isBillingEnabled();
  const store = await cookies();
  return resolveBillingEnabled(store.get(BILLING_OVERRIDE_COOKIE)?.value);
}

/** The signed-in learner, or null for a guest (read-only; never extends the session). */
export async function currentUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    return lookupSessionUser(getDb(), token);
  } catch (error) {
    console.error("[access] session lookup failed:", error);
    return null;
  }
}

export interface AccessCheck {
  billing: boolean;
  allowed: boolean;
  /** Only looked up for a Pro item while billing is on. */
  user: SessionUser | null;
}

export async function checkAccess(item: { access: Access }): Promise<AccessCheck> {
  const billing = await billingEnabled();
  if (!billing || item.access !== "pro") return { billing, allowed: true, user: null };
  const user = await currentUser();
  return { billing, allowed: canAccess(item, user, billing), user };
}
