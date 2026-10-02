/**
 * In-memory token-bucket rate limiter for the auth routes (SPEC 5.16 "Rate-limit auth routes").
 *
 * One bucket per (route, client IP). A bucket holds `capacity` tokens and refills one token
 * every `refillMs`; each request takes one token, and an empty bucket answers 429 with the time
 * until the next token.
 *
 * Limits of this design (see DECISIONS.md, milestone 6): buckets live in the memory of one
 * server process, so several instances each allow the full rate and a restart forgets them.
 * A multi-instance deployment needs a shared store (Redis, the database) behind the same
 * `RateLimiter` interface.
 */

export interface RateLimitRule {
  /** Burst size. */
  capacity: number;
  /** Milliseconds per refilled token. */
  refillMs: number;
}

export interface RateLimitResult {
  ok: boolean;
  /** Tokens left after this request. */
  remaining: number;
  /** When `ok` is false: milliseconds until a token is available. */
  retryAfterMs: number;
}

interface Bucket {
  tokens: number;
  updatedAt: number;
}

export interface RateLimiter {
  take(key: string, rule: RateLimitRule, now?: number): RateLimitResult;
  reset(): void;
}

const MAX_BUCKETS = 50_000;

export function createRateLimiter(): RateLimiter {
  const buckets = new Map<string, Bucket>();

  function prune(now: number, rule: RateLimitRule) {
    // Full buckets carry no information; drop them (oldest first) when the map grows.
    for (const [key, bucket] of buckets) {
      if (buckets.size <= MAX_BUCKETS / 2) break;
      if (bucket.tokens + (now - bucket.updatedAt) / rule.refillMs >= rule.capacity) {
        buckets.delete(key);
      }
    }
    if (buckets.size > MAX_BUCKETS) buckets.clear();
  }

  return {
    take(key, rule, now = Date.now()) {
      const old = buckets.get(key);
      const refilled = old
        ? Math.min(rule.capacity, old.tokens + (now - old.updatedAt) / rule.refillMs)
        : rule.capacity;
      if (refilled < 1) {
        buckets.set(key, { tokens: refilled, updatedAt: now });
        return {
          ok: false,
          remaining: 0,
          retryAfterMs: Math.ceil((1 - refilled) * rule.refillMs),
        };
      }
      buckets.set(key, { tokens: refilled - 1, updatedAt: now });
      if (buckets.size > MAX_BUCKETS) prune(now, rule);
      return { ok: true, remaining: Math.floor(refilled - 1), retryAfterMs: 0 };
    },
    reset() {
      buckets.clear();
    },
  };
}

/** Per-route rules. */
export const AUTH_RATE_LIMITS = {
  /** 10 attempts, then one every 30 s. */
  login: { capacity: 10, refillMs: 30_000 },
  /** 5 sign-ups, then one every 2 minutes. */
  signup: { capacity: 5, refillMs: 120_000 },
  /** 5 reset emails, then one every 5 minutes. */
  "reset-request": { capacity: 5, refillMs: 300_000 },
  "reset-confirm": { capacity: 10, refillMs: 30_000 },
  /** Password changes and account deletion (they check the current password). */
  password: { capacity: 10, refillMs: 30_000 },
  account: { capacity: 10, refillMs: 30_000 },
} as const satisfies Record<string, RateLimitRule>;

export type AuthRoute = keyof typeof AUTH_RATE_LIMITS;

const globalForLimiter = globalThis as typeof globalThis & { __hoistRateLimiter?: RateLimiter };

/** The process-wide limiter (kept across hot reloads). */
export function authLimiter(): RateLimiter {
  globalForLimiter.__hoistRateLimiter ??= createRateLimiter();
  return globalForLimiter.__hoistRateLimiter;
}
