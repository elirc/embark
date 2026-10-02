/**
 * Access flags (SPEC 5.17). `BILLING_ENABLED` defaults to false: all content is open and Pro
 * badges are hidden. Only the exact string "true" turns billing on; "1", "yes" or "false" do not
 * (`z.coerce.boolean()` would read "false" as true, so it is deliberately not used).
 *
 * Read on the server only (the variable is not `NEXT_PUBLIC_`): pages compute the flag and pass
 * it to client components as a prop. Static pages read it at build time. Milestone 11 extends
 * this file with the entitlement check.
 */
export function isBillingEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.BILLING_ENABLED === "true";
}
