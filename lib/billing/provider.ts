/**
 * Billing behind an interface (SPEC 5.17: "The checkout button calls a `BillingProvider`
 * interface whose default shows 'billing is not configured'").
 *
 * Extension point: to take payments, implement `BillingProvider` for a payment service (for
 * example `lib/billing/stripe.ts`: `startCheckout` creates a hosted checkout session for the
 * plan in `config/pricing.json` and returns its URL; a webhook route then calls `setPlan(db,
 * email, "pro")` from lib/auth/accounts.ts when the payment succeeds, and `"free"` when the
 * subscription ends), add a case for it to `getBillingProvider()` keyed on `BILLING_PROVIDER`,
 * and set `BILLING_ENABLED=true`. No provider exists yet, so every value of
 * `BILLING_PROVIDER` resolves to `NotConfiguredBillingProvider`.
 */
import type { Plan } from "@/lib/access/entitlement";

export interface BillingUser {
  id: string;
  email: string;
  displayName: string;
  plan: Plan;
}

export type CheckoutResult = { url: string } | { error: string };

export interface BillingProvider {
  /** Short id, such as "not-configured" or "stripe". */
  readonly id: string;
  /** False when checkout cannot work at all (no account is needed to learn that). */
  readonly configured: boolean;
  /**
   * Start a checkout for the Pro plan: a URL to send the learner to, or a message to show.
   * `user` is null for a guest; the checkout route only passes null while `configured` is
   * false (a configured provider always gets the signed-in account).
   */
  startCheckout(user: BillingUser | null): Promise<CheckoutResult>;
  /** Where a Pro learner manages or cancels the subscription, when the provider has a page. */
  manageSubscriptionUrl?(user: BillingUser): Promise<string | null>;
}

export const BILLING_NOT_CONFIGURED_MESSAGE =
  "Billing is not configured on this Hoist server yet, so Pro cannot be bought here. Everything marked free is still open to you.";

export class NotConfiguredBillingProvider implements BillingProvider {
  readonly id = "not-configured";
  readonly configured = false;

  async startCheckout(): Promise<CheckoutResult> {
    return { error: BILLING_NOT_CONFIGURED_MESSAGE };
  }
}

export function getBillingProvider(
  env: Record<string, string | undefined> = process.env,
): BillingProvider {
  const id = env.BILLING_PROVIDER?.trim();
  switch (id) {
    // case "stripe": return new StripeBillingProvider(env);
    case undefined:
    case "":
    case "none":
      return new NotConfiguredBillingProvider();
    default:
      console.warn(`[billing] unknown BILLING_PROVIDER "${id}"; billing is not configured.`);
      return new NotConfiguredBillingProvider();
  }
}
