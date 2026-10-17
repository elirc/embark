"use client";

/**
 * The Plan section of Settings (Milestone 12, extracted from SettingsView).
 *
 * - Billing off: the plan and "every lesson, project and challenge is open to everyone".
 * - Billing on, Free (or a guest): the plan and a "See plans" link to the pricing page.
 * - Billing on, Pro, and the BillingProvider has `manageSubscriptionUrl`: a "Manage
 *   subscription" button that posts to `/api/billing/manage` and goes to the URL it returns
 *   (the provider's page, where the learner can cancel); a failure is shown inline.
 * - Billing on, Pro, no `manageSubscriptionUrl`: how to change or cancel anyway, with a link to
 *   the terms; no dead button. It used to read "Subscription management is not configured yet.",
 *   which is developer talk (audit progress-13), and then "contact us" with no way to (follow-up
 *   pass). Now, as the pricing FAQ and the terms do: with a contact address (`contact`, the
 *   server's `contactEmail()`; this client component cannot read the environment itself) a
 *   mailto link; without one, the export and deletion tools at SETTINGS_DATA_HREF.
 */
import Link from "next/link";
import { useState } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import type { Plan } from "@/lib/access/entitlement";
import { api, ApiError } from "@/lib/auth/client";
import { SETTINGS_DATA_HREF } from "@/lib/contact";

/** The first sentence of the no-provider-page copy; what to do instead follows it. */
export const MANAGE_NOT_CONFIGURED = "Managing your subscription here is not available yet.";

const TEXT_LINK = "underline underline-offset-2";

async function fetchManageUrl(): Promise<string> {
  const { url } = await api<{ url: string }>("/api/billing/manage", { method: "POST", body: {} });
  return url;
}

export function PlanStatus({
  plan,
  billingEnabled,
  manageAvailable,
  contact = null,
  requestManageUrl = fetchManageUrl,
  navigate = (url) => window.location.assign(url),
}: {
  /** The account's plan, or null for a guest (shown as Free). */
  plan: Plan | null;
  billingEnabled: boolean;
  /** Whether the BillingProvider implements `manageSubscriptionUrl`. */
  manageAvailable: boolean;
  /**
   * Where a Pro learner can write about their plan: the server's `contactEmail()`
   * (lib/contact.ts), or null when none is configured.
   */
  contact?: string | null;
  /** Test seams: where the manage URL comes from and how the page goes there. */
  requestManageUrl?: () => Promise<string>;
  navigate?: (url: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const pro = plan === "pro";

  const manage = async () => {
    setBusy(true);
    setMessage(null);
    try {
      navigate(await requestManageUrl());
    } catch (error) {
      setMessage(
        error instanceof ApiError
          ? error.message
          : "Subscription management could not open. Try again.",
      );
      setBusy(false);
    }
  };

  return (
    <>
      <p className="text-sm" data-testid="plan-status">
        <span className="font-medium">{pro ? "Pro" : "Free"}</span>
        <span className="text-muted">
          {pro
            ? ": everything is unlocked."
            : billingEnabled
              ? ": free lessons, projects and challenges."
              : ": every lesson, project and challenge is open to everyone right now."}
        </span>
      </p>
      {billingEnabled && !pro ? (
        <div>
          <Link href="/pricing" className={buttonClasses("secondary", "md")}>
            See plans
          </Link>
        </div>
      ) : null}
      {billingEnabled && pro && manageAvailable ? (
        <div className="space-y-2">
          <p className="text-sm text-muted" id="manage-subscription-help">
            Change your payment details or cancel on the payment provider&apos;s page.
          </p>
          <Button
            variant="secondary"
            size="md"
            onClick={() => void manage()}
            disabled={busy}
            aria-describedby="manage-subscription-help"
            data-testid="manage-subscription"
          >
            {busy ? "Opening…" : "Manage subscription"}
          </Button>
          <p role="status" className="text-sm" data-testid="manage-subscription-message">
            {message}
          </p>
        </div>
      ) : null}
      {billingEnabled && pro && !manageAvailable ? (
        <p className="text-sm text-muted" data-testid="manage-not-configured">
          {MANAGE_NOT_CONFIGURED}{" "}
          {contact ? (
            <>
              To change your payment details or cancel, email{" "}
              <a href={`mailto:${contact}`} className={TEXT_LINK} data-testid="plan-contact-email">
                {contact}
              </a>{" "}
              and we will do it for you. Pro stays on until the end of the period you paid for.
            </>
          ) : (
            <>
              To stop paying, use the tools on this page instead: export your data under{" "}
              <Link href={SETTINGS_DATA_HREF} className={TEXT_LINK}>
                Your data
              </Link>
              , then delete your account, which ends Pro at once along with everything Hoist stores
              for you.
            </>
          )}{" "}
          <Link href="/terms" className={TEXT_LINK}>
            Read the terms
          </Link>
          .
        </p>
      ) : null}
    </>
  );
}
