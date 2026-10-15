/**
 * `POST /api/billing/checkout` (SPEC 5.17): start a Pro checkout through the `BillingProvider`.
 *
 * - 403 for a foreign Origin (like every mutation).
 * - 409 `billing_disabled` while `BILLING_ENABLED` is off: everything is free.
 * - 401 for a guest when the provider is configured (the plan is attached to an account).
 * - 200 `{ url }` to redirect to, or 503 `billing_not_configured` / 502 `checkout_failed` with
 *   the provider's message. The default provider always answers "Billing is not configured",
 *   signed in or not.
 */
import { NextResponse } from "next/server";
import { currentSession, guardMutation, ok, unauthorized, withSession } from "@/lib/auth/api";
import { BILLING_OVERRIDE_COOKIE, resolveBillingEnabled } from "@/lib/access/flags";
import { getBillingProvider, type BillingUser } from "@/lib/billing/provider";

function cookieValue(request: Request, name: string): string | undefined {
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return undefined;
}

function billingError(status: number, code: string, message: string) {
  return NextResponse.json(
    { error: { code, message } },
    { status, headers: { "cache-control": "no-store" } },
  );
}

export async function POST(request: Request) {
  const blocked = guardMutation(request);
  if (blocked) return blocked;
  if (!resolveBillingEnabled(cookieValue(request, BILLING_OVERRIDE_COOKIE))) {
    return billingError(
      409,
      "billing_disabled",
      "Everything on Hoist is free right now, so there is nothing to buy.",
    );
  }
  const provider = getBillingProvider();
  const session = currentSession(request);
  if (provider.configured && !session) return unauthorized();
  const user: BillingUser | null = session
    ? {
        id: session.user.id,
        email: session.user.email,
        displayName: session.user.displayName,
        plan: session.user.plan,
      }
    : null;
  const result = await provider.startCheckout(user);
  const response =
    "url" in result
      ? ok({ url: result.url })
      : billingError(
          provider.configured ? 502 : 503,
          provider.configured ? "checkout_failed" : "billing_not_configured",
          result.error,
        );
  return session ? withSession(response, session, request) : response;
}
