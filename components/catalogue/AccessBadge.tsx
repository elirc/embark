import type { Access } from "@/lib/content/schemas";

/**
 * Free or Pro badge (SPEC 5.5, 5.17). Renders nothing unless billing is enabled: with
 * `BILLING_ENABLED` off everything is open, so the badge would only be noise. Pages read
 * `isBillingEnabled()` on the server and pass it down as `billing`.
 */
export function AccessBadge({ access, billing }: { access: Access; billing: boolean }) {
  if (!billing) return null;
  return access === "pro" ? (
    <span
      className="inline-flex items-center rounded-pill bg-accent px-2 py-0.5 text-xs font-semibold text-on-accent"
      data-testid="access-badge"
      data-access="pro"
    >
      Pro
    </span>
  ) : (
    <span
      className="inline-flex items-center rounded-pill border border-control-border px-2 py-0.5 text-xs font-medium"
      data-testid="access-badge"
      data-access="free"
    >
      Free
    </span>
  );
}
