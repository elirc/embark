/**
 * Entitlement (SPEC 5.17): may this learner open this lesson, project or challenge?
 *
 * Open when billing is off (the default: everything is free), when the item is free, or when
 * the learner's account is on the Pro plan (`users.plan`, set by checkout or by
 * `npm run db:seed-pro`). Guests (`user` null) get free items only while billing is on.
 *
 * Pure, so it is safe in client code too; the authoritative check runs in the server
 * components, which never send a locked item's content to the browser.
 */
import type { Access } from "@/lib/content/schemas";
import { isBillingEnabled } from "./flags";

export type Plan = "free" | "pro";

export function canAccess(
  item: { access: Access },
  user: { plan: Plan } | null | undefined,
  billing: boolean = isBillingEnabled(),
): boolean {
  if (!billing) return true;
  if (item.access === "free") return true;
  return user?.plan === "pro";
}
