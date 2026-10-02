/**
 * Passwords (SPEC 5.16): argon2id hashes, a 10-character minimum and the common-password list.
 * Passwords are never logged or returned; only the encoded argon2 hash is stored.
 */
import argon2 from "argon2";
import { isCommonPassword } from "./common-passwords";

export const MIN_PASSWORD_LENGTH = 10;
export const MAX_PASSWORD_LENGTH = 200;

/** OWASP's argon2id baseline (19 MiB, 2 passes, 1 lane). */
const HASH_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const;

export function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, HASH_OPTIONS);
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

let dummyHash: Promise<string> | null = null;

/**
 * Spend the time of a real verification when there is no user to check against, so a login for
 * an unknown email takes as long as one with a wrong password (no account enumeration by timing).
 */
export async function verifyAgainstDummy(password: string): Promise<false> {
  dummyHash ??= hashPassword("not-a-real-password-for-timing-only");
  await verifyPassword(await dummyHash, password);
  return false;
}

/**
 * Why a new password is not acceptable, or null when it is. The message is shown to the
 * learner next to the field.
 */
export function passwordProblem(
  password: string,
  context: { email?: string; displayName?: string } = {},
): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return `Use at most ${MAX_PASSWORD_LENGTH} characters.`;
  }
  if (isCommonPassword(password)) {
    return "That password is too common. Try a short phrase of a few unrelated words.";
  }
  const lower = password.toLowerCase();
  const local = context.email?.split("@")[0]?.toLowerCase();
  if ((local && local.length >= 4 && lower === local) || lower === context.email?.toLowerCase()) {
    return "Don't use your email address as your password.";
  }
  if (context.displayName && lower === context.displayName.trim().toLowerCase()) {
    return "Don't use your name as your password.";
  }
  return null;
}
