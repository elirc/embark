"use client";

/**
 * The pricing page's checkout button (SPEC 5.17). Posts to `/api/billing/checkout`, which asks
 * the configured `BillingProvider`: a URL means "go and pay there"; anything else is shown
 * inline (by default "Billing is not configured..."). Learners already on Pro see that instead.
 */
import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/Button";
import { api, ApiError, useAuth } from "@/lib/auth/client";

const subscribeNothing = () => () => {};

export function CheckoutButton({ planName }: { planName: string }) {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  // Tests wait for this before clicking (a click before hydration does nothing).
  const hydrated = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );

  if (user?.plan === "pro") {
    return (
      <p className="font-medium" data-testid="checkout-already-pro">
        You are on {planName}: everything is unlocked.
      </p>
    );
  }

  const start = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const { url } = await api<{ url: string }>("/api/billing/checkout", {
        method: "POST",
        body: {},
      });
      window.location.assign(url);
    } catch (error) {
      setMessage(
        error instanceof ApiError ? error.message : "Checkout could not start. Try again.",
      );
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <Button
        variant="primary"
        size="md"
        className="w-full sm:w-auto"
        onClick={() => void start()}
        disabled={busy}
        aria-describedby={message ? "checkout-message" : undefined}
        data-testid="checkout-button"
        data-hydrated={hydrated ? "true" : "false"}
      >
        {busy ? "Starting checkout…" : `Get ${planName}`}
      </Button>
      <p
        id="checkout-message"
        role="status"
        className={message ? "rounded-card border border-border bg-background p-3 text-sm" : ""}
        data-testid="checkout-message"
      >
        {message}
      </p>
    </div>
  );
}
