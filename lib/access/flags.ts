/**
 * Access flags (SPEC 5.17). `BILLING_ENABLED` defaults to false: all content is open and Pro
 * badges are hidden. Only the exact string "true" turns billing on; "1", "yes" or "false" do not
 * (`z.coerce.boolean()` would read "false" as true, so it is deliberately not used).
 *
 * Read on the server only (the variable is not `NEXT_PUBLIC_`): pages compute the flag and pass
 * it to client components as a prop. Static pages read it at build time. Server components call
 * `billingEnabled()` from `lib/access/server.ts`, which adds the dev/test override below.
 */
type Env = Record<string, string | undefined>;

export function isBillingEnabled(env: Env = process.env): boolean {
  return env.BILLING_ENABLED === "true";
}

/**
 * DEV/TEST ONLY: the `hoist-billing-override` cookie (`true` or `false`) replaces
 * `BILLING_ENABLED` for one request, so end-to-end tests can lock and unlock Pro items against
 * the one shared `next dev` server (Next refuses a second dev server in the same folder).
 *
 * Honoured only when `NODE_ENV` is exactly "development" or "test". A production build
 * (`next build` / `next start` set NODE_ENV=production) ignores it, even with
 * `HOIST_DEV_HARNESS=1`: unlike the other harness features it would be a paywall bypass.
 */
export const BILLING_OVERRIDE_COOKIE = "hoist-billing-override";

export function billingOverrideAllowed(env: Env = process.env): boolean {
  return env.NODE_ENV === "development" || env.NODE_ENV === "test";
}

/** `"true"` → true, `"false"` → false, anything else (or nothing) → no override. */
export function parseBillingOverride(value: string | undefined | null): boolean | undefined {
  if (value === "true") return true;
  if (value === "false") return false;
  return undefined;
}

/** The flag for one request: the override cookie where allowed, otherwise `BILLING_ENABLED`. */
export function resolveBillingEnabled(
  overrideCookie: string | undefined | null,
  env: Env = process.env,
): boolean {
  if (billingOverrideAllowed(env)) {
    const override = parseBillingOverride(overrideCookie);
    if (override !== undefined) return override;
  }
  return isBillingEnabled(env);
}
