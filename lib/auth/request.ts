/**
 * Request checks shared by the route handlers: same-origin check for mutations (CSRF defence
 * together with SameSite=Lax cookies), the client IP for rate limiting, cookie reading and
 * safe redirects.
 */

/** Methods that change state and therefore need a same-origin `Origin` header. */
export const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * The origin the request was addressed to: `HOIST_PUBLIC_URL` when set (the deployment's
 * canonical URL), otherwise the request's own URL (scheme + Host header).
 */
export function expectedOrigin(request: Request): string {
  const configured = process.env.HOIST_PUBLIC_URL;
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      // Fall through to the request's own origin.
    }
  }
  const url = new URL(request.url);
  const host = request.headers.get("host");
  return host ? `${url.protocol}//${host}` : url.origin;
}

/**
 * True when a mutating request carries an `Origin` header naming this site. Requests without
 * one are refused: every browser sends `Origin` on POST, PUT, PATCH and DELETE fetches, and
 * non-browser clients can add it.
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin || origin === "null") return false;
  let given: URL;
  try {
    given = new URL(origin);
  } catch {
    return false;
  }
  const expected = new URL(expectedOrigin(request));
  return given.protocol === expected.protocol && given.host === expected.host;
}

type Env = Record<string, string | undefined>;

/** Most proxies a deployment can declare with `HOIST_TRUST_PROXY`. */
const MAX_TRUSTED_HOPS = 10;

/**
 * How many reverse proxies in front of the app append to `X-Forwarded-For`, that is, how far
 * from the right of that header the client's address sits (0: do not read the header at all).
 *
 * DECISION (follow-up FC, "trusted proxy hops"): Next 16 route handlers expose no socket
 * address (`NextRequest.ip` was removed in Next 15), and Next's own server only fills in
 * `X-Forwarded-For` from the socket when the request has none (`??=` in base-server.js). So
 * without a proxy the header is either the real address or whatever the client typed, and the
 * two cannot be told apart. The header is therefore read only when:
 *
 * - `HOIST_TRUST_PROXY` is a whole number from 1 to 10: that many trusted proxies each append
 *   the address they received the request from, so the client is the Nth entry from the right
 *   (the right-most entry for the usual single proxy). Entries to the left of it were supplied
 *   by the client and are ignored. Any other value ("true", "yes", "0") means no trust.
 * - Development, test, or `HOIST_DEV_HARNESS=1`: one hop is trusted so the end-to-end suite
 *   can give each browser context its own bucket with an `X-Forwarded-For` header
 *   (`tests/e2e/auth-helpers.ts` `randomIp`). The harness is never public, so this is safe.
 *
 * Otherwise there is no per-IP bucket; the per-email and per-account buckets
 * (`SUBJECT_RATE_LIMITS` in `rate-limit.ts`) are the limits that hold.
 */
export function trustedProxyHops(env: Env = process.env): number {
  const raw = env.HOIST_TRUST_PROXY?.trim();
  if (raw && /^\d{1,2}$/.test(raw)) {
    const hops = Number(raw);
    if (hops >= 1 && hops <= MAX_TRUSTED_HOPS) return hops;
  }
  if (env.NODE_ENV !== "production" || env.HOIST_DEV_HARNESS === "1") return 1;
  return 0;
}

/**
 * The client's IP for rate limiting, or null when it cannot be known (no trusted proxy, or a
 * header with fewer entries than the declared proxies would have added). See
 * `trustedProxyHops` for when `X-Forwarded-For` is believed and which entry is used.
 * `X-Real-IP` is not read: under Next the forwarded header is always present, and a proxy that
 * sets only `X-Real-IP` cannot be told apart from a client that sends one.
 */
export function clientIp(request: Request, env: Env = process.env): string | null {
  const hops = trustedProxyHops(env);
  if (hops === 0) return null;
  const entries = (request.headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  const client = entries[entries.length - hops];
  return client ? ipKey(client) : null;
}

const IPV4 = /^\d{1,3}(?:\.\d{1,3}){3}$/;

/**
 * One `X-Forwarded-For` entry as a bucket key: a port some proxies append ("1.2.3.4:5678",
 * "[::1]:443") is dropped, IPv4-mapped IPv6 reads as IPv4, and IPv6 is keyed by its /64 (one
 * subscriber's allocation; rotating addresses inside it must not buy fresh buckets). Anything
 * else is kept as written, cut to 64 characters.
 */
export function ipKey(entry: string): string {
  let ip = entry.trim().toLowerCase();
  const bracketed = /^\[([^\]]*)\](?::\d+)?$/.exec(ip);
  if (bracketed) ip = bracketed[1]!;
  else if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(ip)) ip = ip.slice(0, ip.lastIndexOf(":"));
  if (ip.startsWith("::ffff:") && IPV4.test(ip.slice(7))) return ip.slice(7);
  return (ip.includes(":") && ipv6Prefix64(ip)) || ip.slice(0, 64);
}

/** "2001:db8:1:2::/64" for any address in that /64, or null when `ip` is not IPv6. */
function ipv6Prefix64(ip: string): string | null {
  const halves = ip.split("%")[0]!.split("::");
  if (halves.length > 2) return null;
  const groups = halves.map((half) => (half ? half.split(":") : []));
  // A trailing dotted IPv4 part fills the last two groups.
  const last = groups.at(-1)!;
  if (last.length && IPV4.test(last.at(-1)!)) last.splice(-1, 1, "0", "0");
  if (!groups.flat().every((g) => /^[0-9a-f]{1,4}$/.test(g))) return null;
  const [head, tail = []] = groups as [string[], string[]?];
  const missing = 8 - head.length - tail.length;
  if (halves.length === 1 ? missing !== 0 : missing < 1) return null;
  const full = [...head, ...Array<string>(halves.length === 1 ? 0 : missing).fill("0"), ...tail];
  return `${full
    .slice(0, 4)
    .map((g) => parseInt(g, 16).toString(16))
    .join(":")}::/64`;
}

/**
 * One cookie from the request's `Cookie` header, percent-decoded. A value that is not valid
 * percent-encoding (`%E0`, a lone `%`) counts as absent instead of throwing, so a mangled
 * cookie cannot turn a request into a 500.
 */
export function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get("cookie");
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key !== name) continue;
    try {
      return decodeURIComponent(rest.join("="));
    } catch {
      return undefined;
    }
  }
  return undefined;
}

/**
 * A same-origin relative path to go to after logging in (`?redirect=`), or `fallback`.
 * Absolute URLs, protocol-relative `//host`, backslash tricks and control characters are refused.
 */
export function safeRedirect(raw: string | null | undefined, fallback = "/dashboard"): string {
  if (!raw || typeof raw !== "string") return fallback;
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001f\u007f\\]/.test(raw)) return fallback;
  try {
    const base = "https://hoist.invalid";
    const url = new URL(raw, base);
    if (url.origin !== base) return fallback;
    const path = `${url.pathname}${url.search}${url.hash}`;
    // Never bounce back into the auth pages themselves.
    if (/^\/(login|signup)(\/|$|\?)/.test(path)) return fallback;
    return path;
  } catch {
    return fallback;
  }
}
