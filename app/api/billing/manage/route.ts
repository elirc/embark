/**
 * `POST /api/billing/manage` (Milestone 12): where a Pro learner manages or cancels the
 * subscription, from the Plan section of Settings. Asks the `BillingProvider` for
 * `manageSubscriptionUrl(user)` at click time (provider portal links usually expire).
 *
 * - 403 for a foreign Origin (like every mutation).
 * - 409 `billing_disabled` while `BILLING_ENABLED` is off: there is no subscription to manage.
 * - 401 for a guest; 409 `not_pro` for a free account.
 * - 200 `{ url }` to send the learner to, or 503 `manage_not_configured` when the provider has
 *   no management page (the default provider never has one) or returns none for this account.
 */
import { NextResponse } from "next/server";
import { currentSession, guardMutation, ok, unauthorized, withSession } from "@/lib/auth/api";
import { BILLING_OVERRIDE_COOKIE, resolveBillingEnabled } from "@/lib/access/flags";
import { getBillingProvider, type BillingUser } from "@/lib/billing/provider";

/** Shown in Settings when the provider has no management page. */
const MANAGE_NOT_CONFIGURED_MESSAGE = "Subscription management is not configured yet.";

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
      "Everything on Hoist is free right now, so there is no subscription to manage.",
    );
  }
  const session = currentSession(request);
  if (!session) return unauthorized();
  const user: BillingUser = {
    id: session.user.id,
    email: session.user.email,
    displayName: session.user.displayName,
    plan: session.user.plan,
  };
  let response: NextResponse;
  if (user.plan !== "pro") {
    response = billingError(409, "not_pro", "This account is on the Free plan.");
  } else {
    const provider = getBillingProvider();
    let url: string | null = null;
    try {
      url = (await provider.manageSubscriptionUrl?.(user)) ?? null;
    } catch {
      url = null;
    }
    response = url
      ? ok({ url })
      : billingError(503, "manage_not_configured", MANAGE_NOT_CONFIGURED_MESSAGE);
  }
  return withSession(response, session, request);
}
