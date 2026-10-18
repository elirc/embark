/**
 * In-memory token-bucket rate limiter for the auth routes (SPEC 5.16 "Rate-limit auth routes").
 *
 * A bucket holds `capacity` tokens and refills one token every `refillMs`; each request takes
 * one token, and an empty bucket answers 429 with the time until the next token. Buckets are
 * keyed by route and subject:
 *
 * - `<route>:ip:<address>`: per client IP (`AUTH_RATE_LIMITS`), only when the address can be
 *   trusted (`clientIp` in `request.ts`; `HOIST_TRUST_PROXY`).
 * - `<route>:email:<normalised email>` and `<route>:user:<id>` (`SUBJECT_RATE_LIMITS`): per
 *   account, whatever the IP. These hold even when a client rotates addresses or no proxy is
 *   trusted.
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
  rule: RateLimitRule;
}

export interface RateLimiter {
  take(key: string, rule: RateLimitRule, now?: number): RateLimitResult;
  reset(): void;
  /** Buckets currently held (bounded by `MAX_BUCKETS`). */
  size(): number;
}

const MAX_BUCKETS = 50_000;
/** After a prune that had to forget non-full buckets, keep this many (so it is not per request). */
const PRUNE_TO = MAX_BUCKETS * 0.9;

export function createRateLimiter(): RateLimiter {
  // Insertion order is kept as least recently used first: every take re-inserts its key.
  const buckets = new Map<string, Bucket>();

  /** How full a bucket is now, 0 (spent) to 1 (full), judged by its own rule. */
  const fill = (bucket: Bucket, now: number) =>
    Math.min(
      1,
      (bucket.tokens + (now - bucket.updatedAt) / bucket.rule.refillMs) / bucket.rule.capacity,
    );

  function prune(now: number) {
    // Full buckets carry no information; drop them first.
    for (const [key, bucket] of buckets) {
      if (buckets.size <= MAX_BUCKETS / 2) break;
      if (fill(bucket, now) >= 1) buckets.delete(key);
    }
    if (buckets.size <= MAX_BUCKETS) return;
    // Still too many (a flood of fresh keys): forget the fullest first, least recently used among
    // equals. A flood key has spent one token at most, so a spent bucket (the one an attacker
    // wants reset) goes last, never all at once.
    const ranked = [...buckets].map(([key, bucket], order) => ({
      key,
      order,
      fill: fill(bucket, now),
    }));
    ranked.sort((a, b) => b.fill - a.fill || a.order - b.order);
    for (const { key } of ranked) {
      if (buckets.size <= PRUNE_TO) break;
      buckets.delete(key);
    }
  }

  function store(key: string, bucket: Bucket) {
    buckets.delete(key);
    buckets.set(key, bucket);
  }

  return {
    take(key, rule, now = Date.now()) {
      const old = buckets.get(key);
      const refilled = old
        ? Math.min(rule.capacity, old.tokens + (now - old.updatedAt) / rule.refillMs)
        : rule.capacity;
      if (refilled < 1) {
        store(key, { tokens: refilled, updatedAt: now, rule });
        return {
          ok: false,
          remaining: 0,
          retryAfterMs: Math.ceil((1 - refilled) * rule.refillMs),
        };
      }
      store(key, { tokens: refilled - 1, updatedAt: now, rule });
      if (buckets.size > MAX_BUCKETS) prune(now);
      return { ok: true, remaining: Math.floor(refilled - 1), retryAfterMs: 0 };
    },
    reset() {
      buckets.clear();
    },
    size() {
      return buckets.size;
    },
  };
}

/** Per-route rules for the per-IP buckets. */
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

/**
 * Per-account rules, applied on top of the per-IP ones (and alone when no proxy is trusted).
 *
 * DECISION (follow-up FC, "per-email and per-account buckets"):
 *
 * - `email.login`: 10 attempts per normalised email, then one a minute. Bounds password
 *   guessing against one account from any number of addresses (about 1,450 guesses a day, the
 *   rate SECURITY.md recommended), while a learner who mistypes a few times never meets it.
 *   The price is that someone who knows an email can slow its owner's log-in to one try a
 *   minute; accepted (OWASP's trade-off for account throttling), and a log-in from an
 *   existing session is unaffected.
 * - `email.reset-request`: 3 reset emails per address, then one every 15 minutes (at most
 *   about 100 a day), so rotating addresses cannot mail-bomb an inbox.
 * - Both are taken after the body is valid and *before* the account is looked up, for known and
 *   unknown emails alike, and an empty bucket answers the same 429 as the per-IP one, so a 429
 *   never reveals whether the account exists.
 * - `user.profile`: `PATCH /api/account` (display name), 10 then one every 30 s per account.
 * - `user.password` / `user.account`: password change and account deletion per account, with
 *   the same numbers as their per-IP rules, so a stolen session cannot guess the current
 *   password faster by rotating addresses.
 */
export const SUBJECT_RATE_LIMITS = {
  email: {
    login: { capacity: 10, refillMs: 60_000 },
    "reset-request": { capacity: 3, refillMs: 900_000 },
  },
  user: {
    profile: { capacity: 10, refillMs: 30_000 },
    password: AUTH_RATE_LIMITS.password,
    account: AUTH_RATE_LIMITS.account,
  },
} as const satisfies Record<string, Record<string, RateLimitRule>>;

export type EmailLimitRoute = keyof typeof SUBJECT_RATE_LIMITS.email;
export type UserLimitRoute = keyof typeof SUBJECT_RATE_LIMITS.user;

const globalForLimiter = globalThis as typeof globalThis & { __hoistRateLimiter?: RateLimiter };

/** The process-wide limiter (kept across hot reloads). */
export function authLimiter(): RateLimiter {
  globalForLimiter.__hoistRateLimiter ??= createRateLimiter();
  return globalForLimiter.__hoistRateLimiter;
}
