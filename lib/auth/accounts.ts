/**
 * Accounts, sessions and password resets in the database (SPEC 5.16, SPEC 7 tables).
 *
 * Sessions: a random 256-bit token lives only in the learner's httpOnly cookie; the `sessions`
 * row is keyed by its SHA-256. Sessions last 30 days and slide: a request in the second half of
 * a session's life extends it to 30 days from now. Changing or resetting the password and
 * deleting the account end every session of that user.
 *
 * Password resets: a random 256-bit token, stored as its SHA-256, valid for one hour and once.
 */
import { randomUUID } from "node:crypto";
import { and, eq, gt, isNull, lt, ne } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { passwordResets, sessions, users, type User } from "@/lib/db/schema";
import { hashPassword, verifyAgainstDummy, verifyPassword } from "./password";
import { looksLikeToken, randomToken, sha256Hex } from "./tokens";

export const SESSION_DAYS = 30;
export const SESSION_MS = SESSION_DAYS * 86_400_000;
/** Renew when less than this is left (half the lifetime). */
export const SESSION_RENEW_BELOW_MS = SESSION_MS / 2;
export const RESET_TOKEN_MS = 60 * 60_000;

/** What the client may see about a user. */
export interface PublicUser {
  id: string;
  email: string;
  displayName: string;
  plan: "free" | "pro";
  createdAt: number;
}

export function publicUser(user: User): PublicUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    plan: user.plan,
    createdAt: user.createdAt.getTime(),
  };
}

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

export function findUserByEmail(db: Db, email: string): User | undefined {
  return db.select().from(users).where(eq(users.email, email.trim().toLowerCase())).get();
}

export function findUserById(db: Db, id: string): User | undefined {
  return db.select().from(users).where(eq(users.id, id)).get();
}

export class EmailTakenError extends Error {
  constructor() {
    super("email taken");
  }
}

export async function createUser(
  db: Db,
  input: { email: string; password: string; displayName: string },
): Promise<User> {
  const email = input.email.trim().toLowerCase();
  if (findUserByEmail(db, email)) throw new EmailTakenError();
  const passwordHash = await hashPassword(input.password);
  try {
    return db
      .insert(users)
      .values({ id: randomUUID(), email, passwordHash, displayName: input.displayName.trim() })
      .returning()
      .get();
  } catch (error) {
    // Two sign-ups racing for the same email: the unique index decides.
    if (String(error).includes("UNIQUE")) throw new EmailTakenError();
    throw error;
  }
}

/** The user when the email and password match; null otherwise (same timing either way). */
export async function authenticate(db: Db, email: string, password: string) {
  const user = findUserByEmail(db, email);
  if (!user) return verifyAgainstDummy(password).then(() => null);
  return (await verifyPassword(user.passwordHash, password)) ? user : null;
}

export async function setPassword(db: Db, userId: string, password: string): Promise<void> {
  const passwordHash = await hashPassword(password);
  db.update(users).set({ passwordHash }).where(eq(users.id, userId)).run();
}

export function setDisplayName(db: Db, userId: string, displayName: string): User | undefined {
  return db
    .update(users)
    .set({ displayName: displayName.trim() })
    .where(eq(users.id, userId))
    .returning()
    .get();
}

/** Delete a user; every child row (sessions, progress, code, certificates...) cascades. */
export function deleteUser(db: Db, userId: string): void {
  db.delete(users).where(eq(users.id, userId)).run();
}

export function setPlan(db: Db, email: string, plan: "free" | "pro"): User | undefined {
  return db
    .update(users)
    .set({ plan })
    .where(eq(users.email, email.trim().toLowerCase()))
    .returning()
    .get();
}

// ---------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------

export interface NewSession {
  token: string;
  expiresAt: number;
}

export function createSession(db: Db, userId: string, now: number = Date.now()): NewSession {
  const token = randomToken();
  const expiresAt = now + SESSION_MS;
  db.insert(sessions)
    .values({
      id: sha256Hex(token),
      userId,
      expiresAt: new Date(expiresAt),
      createdAt: new Date(now),
    })
    .run();
  // Housekeeping: drop this user's expired sessions.
  db.delete(sessions)
    .where(and(eq(sessions.userId, userId), lt(sessions.expiresAt, new Date(now))))
    .run();
  return { token, expiresAt };
}

export interface SessionLookup {
  user: User;
  sessionId: string;
  expiresAt: number;
  /** Set when the session was extended: the cookie must be re-sent with this expiry. */
  renewedUntil?: number;
}

/**
 * The user behind a session token, or null for a missing, malformed, unknown or expired one.
 * Extends the session (sliding expiry) when less than half its life is left.
 */
export function validateSession(
  db: Db,
  token: string | undefined | null,
  now: number = Date.now(),
): SessionLookup | null {
  if (!looksLikeToken(token)) return null;
  const id = sha256Hex(token);
  const row = db
    .select({ session: sessions, user: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(eq(sessions.id, id))
    .get();
  if (!row) return null;
  const expiresAt = row.session.expiresAt.getTime();
  if (expiresAt <= now) {
    db.delete(sessions).where(eq(sessions.id, id)).run();
    return null;
  }
  const result: SessionLookup = { user: row.user, sessionId: id, expiresAt };
  if (expiresAt - now < SESSION_RENEW_BELOW_MS) {
    const renewed = now + SESSION_MS;
    db.update(sessions)
      .set({ expiresAt: new Date(renewed) })
      .where(eq(sessions.id, id))
      .run();
    result.expiresAt = renewed;
    result.renewedUntil = renewed;
  }
  return result;
}

export function deleteSessionByToken(db: Db, token: string | undefined | null): void {
  if (!looksLikeToken(token)) return;
  db.delete(sessions)
    .where(eq(sessions.id, sha256Hex(token)))
    .run();
}

/** End every session of a user, except `keepSessionId` when given. */
export function deleteUserSessions(db: Db, userId: string, keepSessionId?: string): void {
  db.delete(sessions)
    .where(
      keepSessionId
        ? and(eq(sessions.userId, userId), ne(sessions.id, keepSessionId))
        : eq(sessions.userId, userId),
    )
    .run();
}

// ---------------------------------------------------------------------------
// Password resets
// ---------------------------------------------------------------------------

/** Create a single-use reset token for a user (older unused tokens stay valid until expiry). */
export function createResetToken(db: Db, userId: string, now: number = Date.now()): string {
  const token = randomToken();
  db.insert(passwordResets)
    .values({ tokenHash: sha256Hex(token), userId, expiresAt: new Date(now + RESET_TOKEN_MS) })
    .run();
  return token;
}

/**
 * Use a reset token: when it is known, unused and unexpired, mark it used and return its user
 * id. The lookup is by hash, so no secret is compared character by character.
 */
export function consumeResetToken(db: Db, token: string, now: number = Date.now()): string | null {
  if (!looksLikeToken(token)) return null;
  const tokenHash = sha256Hex(token);
  const result = db
    .update(passwordResets)
    .set({ usedAt: new Date(now) })
    .where(
      and(
        eq(passwordResets.tokenHash, tokenHash),
        isNull(passwordResets.usedAt),
        gt(passwordResets.expiresAt, new Date(now)),
      ),
    )
    .returning({ userId: passwordResets.userId })
    .get();
  return result?.userId ?? null;
}

/** After a reset, the user's other outstanding reset links stop working too. */
export function invalidateResetTokens(db: Db, userId: string, now: number = Date.now()): void {
  db.update(passwordResets)
    .set({ usedAt: new Date(now) })
    .where(and(eq(passwordResets.userId, userId), isNull(passwordResets.usedAt)))
    .run();
}
