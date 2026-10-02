/**
 * Request checks shared by the route handlers: same-origin check for mutations (CSRF defence
 * together with SameSite=Lax cookies), the client IP for rate limiting, and safe redirects.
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

/**
 * The client's IP for rate limiting: the first `X-Forwarded-For` entry, then `X-Real-IP`.
 * Behind a reverse proxy these are set by the proxy; a deployment must make sure the proxy
 * overwrites (not appends to) a client-supplied value, or clients can pick their own bucket.
 */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  if (first) return first.slice(0, 64);
  const real = request.headers.get("x-real-ip")?.trim();
  if (real) return real.slice(0, 64);
  return "unknown";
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
