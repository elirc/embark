/**
 * Helpers for the `/api` route handlers (SPEC 7 "API"): typed JSON errors, Zod body parsing,
 * the Origin check and rate limit on mutations, and the session cookie.
 *
 * Every error body is `{ error: { code, message, fields? } }`; `fields` maps a body field to the
 * message to show next to it.
 */
import "server-only";
import { NextResponse } from "next/server";
import type { z } from "zod";
import { getDb } from "@/lib/db/client";
import { validateSession, type SessionLookup } from "./accounts";
import {
  AUTH_RATE_LIMITS,
  authLimiter,
  SUBJECT_RATE_LIMITS,
  type AuthRoute,
  type EmailLimitRoute,
  type RateLimitResult,
  type RateLimitRule,
  type UserLimitRoute,
} from "./rate-limit";
import { clientIp, isSameOrigin, readCookie } from "./request";

export type ApiErrorCode =
  | "bad_request"
  | "validation"
  | "unauthorized"
  | "forbidden_origin"
  | "rate_limited"
  | "not_found"
  | "email_taken"
  | "invalid_credentials"
  | "weak_password"
  | "invalid_token"
  | "payload_too_large";

export interface ApiErrorBody {
  error: { code: ApiErrorCode; message: string; fields?: Record<string, string> };
}

export function apiError(
  status: number,
  code: ApiErrorCode,
  message: string,
  fields?: Record<string, string>,
  headers?: HeadersInit,
): NextResponse<ApiErrorBody> {
  return NextResponse.json(
    { error: { code, message, ...(fields ? { fields } : {}) } },
    { status, headers: { "cache-control": "no-store", ...headers } },
  );
}

export function ok<T>(body: T, init: ResponseInit = {}): NextResponse<T> {
  return NextResponse.json(body, {
    ...init,
    headers: { "cache-control": "no-store", ...init.headers },
  });
}

export const unauthorized = () => apiError(401, "unauthorized", "Log in to continue.");

/** First message per top-level field. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "body");
    fields[key] ??= issue.message;
  }
  return fields;
}

const DEFAULT_MAX_BODY = 16 * 1024;

/**
 * The body as UTF-8 text, or null once it passes `maxBytes`. Reads the stream and stops at the
 * cap, so a chunked body without a `Content-Length` cannot make the server buffer all of it.
 */
async function readCapped(request: Request, maxBytes: number): Promise<string | null> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

/** Read and validate a JSON body. */
export async function readBody<S extends z.ZodType>(
  request: Request,
  schema: S,
  maxBytes: number = DEFAULT_MAX_BODY,
): Promise<{ data: z.output<S> } | { response: NextResponse<ApiErrorBody> }> {
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > maxBytes) {
    return { response: apiError(413, "payload_too_large", "That request is too large.") };
  }
  let text: string | null;
  try {
    text = await readCapped(request, maxBytes);
  } catch {
    return { response: apiError(400, "bad_request", "The request body could not be read.") };
  }
  if (text === null) {
    return { response: apiError(413, "payload_too_large", "That request is too large.") };
  }
  let json: unknown;
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    return { response: apiError(400, "bad_request", "The request body is not valid JSON.") };
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    return {
      response: apiError(
        400,
        "validation",
        "Check the highlighted fields.",
        fieldErrors(parsed.error),
      ),
    };
  }
  return { data: parsed.data };
}

/** "30 seconds", "15 minutes". */
function waitText(ms: number): string {
  const seconds = Math.max(1, Math.ceil(ms / 1000));
  if (seconds < 120) return `${seconds} second${seconds === 1 ? "" : "s"}`;
  return `${Math.ceil(seconds / 60)} minutes`;
}

/**
 * The one 429 every bucket answers with (per IP, per email, per account). Only the wait differs
 * between rules; nothing in it depends on whether an email belongs to an account.
 */
function rateLimited(result: RateLimitResult): NextResponse<ApiErrorBody> {
  const seconds = Math.max(1, Math.ceil(result.retryAfterMs / 1000));
  return apiError(
    429,
    "rate_limited",
    `Too many attempts. Try again in ${waitText(result.retryAfterMs)}.`,
    undefined,
    { "retry-after": String(seconds) },
  );
}

function take(key: string, rule: RateLimitRule): NextResponse<ApiErrorBody> | null {
  const result = authLimiter().take(key, rule);
  return result.ok ? null : rateLimited(result);
}

let warnedUntrusted = false;

/**
 * Checks for a state-changing request: the Origin must be this site (403 otherwise), and when
 * `route` is given its per-IP rate limit applies (429 with Retry-After). Without a trusted
 * client address (`clientIp` is null: production without `HOIST_TRUST_PROXY`) there is no
 * per-IP bucket and the per-email and per-account limits below are the ones that hold.
 * Returns an error response, or null to carry on.
 */
export function guardMutation(request: Request, route?: AuthRoute): NextResponse | null {
  if (!isSameOrigin(request)) {
    return apiError(403, "forbidden_origin", "This request did not come from this site.");
  }
  if (route) {
    const ip = clientIp(request);
    if (ip) return take(`${route}:ip:${ip}`, AUTH_RATE_LIMITS[route]);
    if (!warnedUntrusted && process.env.NODE_ENV === "production") {
      warnedUntrusted = true;
      console.warn(
        "[auth] No trusted client address (HOIST_TRUST_PROXY is not set): per-IP rate limits are off; per-email and per-account limits still apply.",
      );
    }
  }
  return null;
}

/**
 * The per-email bucket for log-in and reset requests (`SUBJECT_RATE_LIMITS.email`). Call it
 * with the validated, normalised email *before* looking the account up, so known and unknown
 * emails spend tokens alike.
 */
export function limitEmail(route: EmailLimitRoute, email: string): NextResponse | null {
  return take(`${route}:email:${email}`, SUBJECT_RATE_LIMITS.email[route]);
}

/** The per-account bucket for signed-in mutations (`SUBJECT_RATE_LIMITS.user`). */
export function limitUser(route: UserLimitRoute, userId: string): NextResponse | null {
  return take(`${route}:user:${userId}`, SUBJECT_RATE_LIMITS.user[route]);
}

// ---------------------------------------------------------------------------
// Session cookie
// ---------------------------------------------------------------------------

export const SESSION_COOKIE = "hoist_session";

const secureCookies = () => process.env.NODE_ENV === "production";

export function setSessionCookie(response: NextResponse, token: string, expiresAt: number) {
  response.cookies.set({
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookies(),
    path: "/",
    expires: new Date(expiresAt),
  });
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set({
    name: SESSION_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookies(),
    path: "/",
    maxAge: 0,
  });
}

/** The session token from the request's cookie header (a malformed value counts as none). */
export function sessionToken(request: Request): string | undefined {
  return readCookie(request, SESSION_COOKIE);
}

/** The signed-in session, if any (extends it when due; see `withSession`). */
export function currentSession(request: Request): SessionLookup | null {
  return validateSession(getDb(), sessionToken(request));
}

/** Re-send the cookie with the new expiry when the session slid forward. */
export function withSession<T extends NextResponse>(
  response: T,
  session: SessionLookup,
  request: Request,
): T {
  const token = sessionToken(request);
  if (session.renewedUntil && token) setSessionCookie(response, token, session.renewedUntil);
  return response;
}

/** The session, or a 401 response for logged-out requests. */
export function requireSession(
  request: Request,
): { session: SessionLookup } | { response: NextResponse<ApiErrorBody> } {
  const session = currentSession(request);
  return session ? { session } : { response: unauthorized() };
}
