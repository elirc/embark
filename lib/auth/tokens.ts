/**
 * Random tokens and their hashes (sessions, password resets). Tokens are 256 random bits,
 * base64url; only their SHA-256 hex digest is stored, so a database leak reveals no usable
 * token. Comparisons of secrets use `timingSafeEqual`.
 */
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const TOKEN_BYTES = 32;

export function randomToken(bytes: number = TOKEN_BYTES): string {
  return randomBytes(bytes).toString("base64url");
}

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

/** Constant-time string equality (different lengths compare unequal without early exit). */
export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  if (left.length !== right.length) {
    // Still spend the time of a comparison so length is the only thing that leaks.
    timingSafeEqual(left, left);
    return false;
  }
  return timingSafeEqual(left, right);
}

/** Token format check before any database lookup (base64url, 43 characters for 32 bytes). */
export function looksLikeToken(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value);
}
