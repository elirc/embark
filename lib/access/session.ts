/**
 * Read-only session lookup for server components (the lock screen, the certificate list).
 *
 * `validateSession` in lib/auth/accounts.ts also slides the session forward, which only a
 * route handler can follow up with a new cookie; a page render cannot set cookies, so it would
 * leave the database and the cookie disagreeing about the expiry. This lookup never writes.
 */
import { and, eq, gt } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { sessions, users } from "@/lib/db/schema";
import { looksLikeToken, sha256Hex } from "@/lib/auth/tokens";
import type { Plan } from "./entitlement";

export interface SessionUser {
  id: string;
  displayName: string;
  plan: Plan;
}

export function lookupSessionUser(
  db: Db,
  token: string | undefined | null,
  now: number = Date.now(),
): SessionUser | null {
  if (!looksLikeToken(token)) return null;
  const row = db
    .select({ id: users.id, displayName: users.displayName, plan: users.plan })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, sha256Hex(token)), gt(sessions.expiresAt, new Date(now))))
    .get();
  return row ?? null;
}
