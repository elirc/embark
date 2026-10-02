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
import { AUTH_RATE_LIMITS, authLimiter, type AuthRoute } from "./rate-limit";
import { clientIp, isSameOrigin } from "./request";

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
  let text: string;
  try {
    text = await request.text();
  } catch {
    return { response: apiError(400, "bad_request", "The request body could not be read.") };
  }
  if (text.length > maxBytes) {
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

/**
 * Checks for a state-changing request: the Origin must be this site (403 otherwise), and when
 * `route` is given its rate limit applies (429 with Retry-After). Returns an error response, or
 * null to carry on.
 */
export function guardMutation(request: Request, route?: AuthRoute): NextResponse | null {
  if (!isSameOrigin(request)) {
    return apiError(403, "forbidden_origin", "This request did not come from this site.");
  }
  if (route) {
    const result = authLimiter().take(`${route}:${clientIp(request)}`, AUTH_RATE_LIMITS[route]);
    if (!result.ok) {
      const seconds = Math.max(1, Math.ceil(result.retryAfterMs / 1000));
      return apiError(
        429,
        "rate_limited",
        `Too many attempts. Try again in ${seconds} second${seconds === 1 ? "" : "s"}.`,
        undefined,
        { "retry-after": String(seconds) },
      );
    }
  }
  return null;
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

/** The session token from the request's cookie header. */
export function sessionToken(request: Request): string | undefined {
  const header = request.headers.get("cookie");
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === SESSION_COOKIE) return decodeURIComponent(rest.join("="));
  }
  return undefined;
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
