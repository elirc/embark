/**
 * Mock `fetch` (SPEC 4: "Replace fetch inside the sandbox with a mock that serves fixtures
 * declared by the lesson, with configurable delay and failure. No real requests leave the
 * sandbox.")
 *
 * Matching (DECISIONS.md, milestone 1): the request URL is resolved against
 * `https://api.hoist.test/`; its `pathname + search` is compared with each fixture's `url`
 * pattern, where `*` matches any run of characters. Fixtures are tried in order; the first match
 * with the right method and uses left (`times`) wins. Then fallback handlers (the `hoist/api`
 * built-in endpoints) are asked. Nothing matches -> a 404 JSON response.
 *
 * Requests to any other host reject with a TypeError, like a failed network request.
 * `delayMs` waits on the run's clock (instant under the fake clock). `fail` rejects with a
 * TypeError. `signal` aborts with an AbortError. Every request is recorded as a helper call
 * `{ helper: "hoist/api", fn: "fetch", args: [method, pathAndSearch] }`.
 */
import { MOCK_API_ORIGIN } from "../constants";
import type { Fixture } from "../types";

export interface MockRequest {
  method: string;
  url: URL;
  /** `pathname + search`, as matched against fixture patterns. */
  path: string;
  body?: string;
}

export interface MockReply {
  status?: number;
  body?: unknown;
  headers?: Record<string, string>;
  delayMs?: number;
  fail?: boolean;
}

/** A fallback answers requests no fixture matched, or returns null to pass. */
export type FetchFallback = (request: MockRequest) => MockReply | null;

export interface MockFetchOptions {
  fixtures: readonly Fixture[];
  /** Wait on the run's clock; returns a canceller. */
  schedule(ms: number, cb: () => void): () => void;
  /** Called for every request (records the helper call). */
  onRequest?(method: string, path: string): void;
  /** In-flight bookkeeping for settling. */
  track?: { start(): void; end(): void };
  fallbacks?: () => readonly FetchFallback[];
}

const STATUS_TEXT: Record<number, string> = {
  200: "OK",
  201: "Created",
  204: "No Content",
  400: "Bad Request",
  401: "Unauthorized",
  403: "Forbidden",
  404: "Not Found",
  409: "Conflict",
  429: "Too Many Requests",
  500: "Internal Server Error",
  502: "Bad Gateway",
  503: "Service Unavailable",
};

const NULL_BODY = new Set([101, 103, 204, 205, 304]);

/** Does a fixture pattern (`/tides/*`) match a `pathname + search`? */
export function matchPattern(pattern: string, path: string): boolean {
  const re = new RegExp(
    `^${pattern
      .split("*")
      .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
      .join(".*")}$`,
  );
  if (re.test(path)) return true;
  try {
    return re.test(decodeURIComponent(path));
  } catch {
    return false;
  }
}

function abortError(): Error {
  try {
    return new DOMException("The request was cancelled with an AbortController.", "AbortError");
  } catch {
    const e = new Error("The request was cancelled with an AbortController.");
    e.name = "AbortError";
    return e;
  }
}

export function buildResponse(reply: MockReply): Response {
  const status = reply.status ?? 200;
  const headers: Record<string, string> = { "x-hoist-mock": "1", ...(reply.headers ?? {}) };
  let body: string | null = null;
  if (!NULL_BODY.has(status) && reply.body !== undefined) {
    if (typeof reply.body === "string") {
      body = reply.body;
      if (!Object.keys(headers).some((h) => h.toLowerCase() === "content-type")) {
        headers["content-type"] = "text/plain;charset=UTF-8";
      }
    } else {
      body = JSON.stringify(reply.body);
      if (!Object.keys(headers).some((h) => h.toLowerCase() === "content-type")) {
        headers["content-type"] = "application/json";
      }
    }
  }
  return new Response(body, { status, statusText: STATUS_TEXT[status] ?? "", headers });
}

function requestInfo(
  input: unknown,
  init: RequestInit | undefined,
): { method: string; href: string; signal?: AbortSignal | null; body?: unknown } {
  const isRequest = typeof Request !== "undefined" && input instanceof Request;
  const href = isRequest
    ? (input as Request).url
    : String(input instanceof URL ? input.href : input);
  const method = String(
    init?.method ?? (isRequest ? (input as Request).method : "GET"),
  ).toUpperCase();
  const signal = init?.signal ?? (isRequest ? (input as Request).signal : undefined);
  return { method, href, signal, body: init?.body };
}

export function createMockFetch(opts: MockFetchOptions): typeof fetch {
  const uses = new Map<Fixture, number>();
  const base = `${MOCK_API_ORIGIN}/`;

  const mockFetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    let info: ReturnType<typeof requestInfo>;
    let url: URL;
    try {
      info = requestInfo(input, init);
      url = new URL(info.href, base);
    } catch {
      return Promise.reject(
        new TypeError(`Failed to fetch: "${String(input)}" is not a valid address.`),
      );
    }
    const path = url.pathname + url.search;
    opts.onRequest?.(info.method, url.origin === MOCK_API_ORIGIN ? path : url.href);

    if (url.origin !== MOCK_API_ORIGIN) {
      return Promise.reject(
        new TypeError(
          `Failed to fetch ${url.href}. Hoist runs your code offline: only the practice API at ${MOCK_API_ORIGIN}/ answers (for example fetch("/tides?station=harbor")).`,
        ),
      );
    }
    if (info.signal?.aborted) return Promise.reject(abortError());

    const request: MockRequest = {
      method: info.method,
      url,
      path,
      body: typeof info.body === "string" ? info.body : undefined,
    };
    let reply: MockReply | null = null;
    for (const fixture of opts.fixtures) {
      if ((fixture.method ?? "GET") !== info.method) continue;
      if (!matchPattern(fixture.url, path)) continue;
      const used = uses.get(fixture) ?? 0;
      if (fixture.times !== undefined && used >= fixture.times) continue;
      uses.set(fixture, used + 1);
      reply = fixture;
      break;
    }
    if (!reply) {
      for (const fallback of opts.fallbacks?.() ?? []) {
        reply = fallback(request);
        if (reply) break;
      }
    }
    if (!reply) {
      reply = {
        status: 404,
        body: { error: `No practice data for ${info.method} ${path}` },
      };
    }

    const chosen = reply;
    opts.track?.start();
    return new Promise<Response>((resolve, reject) => {
      let settled = false;
      let cancel = () => {};
      const finish = (fn: () => void) => {
        if (settled) return;
        settled = true;
        info.signal?.removeEventListener?.("abort", onAbort);
        opts.track?.end();
        fn();
      };
      const onAbort = () => {
        cancel();
        finish(() => reject(abortError()));
      };
      info.signal?.addEventListener?.("abort", onAbort);
      const deliver = () =>
        finish(() => {
          if (chosen.fail) {
            reject(
              new TypeError(
                `Failed to fetch ${path}: the practice API simulated a network failure.`,
              ),
            );
            return;
          }
          try {
            resolve(buildResponse(chosen));
          } catch (error) {
            reject(error);
          }
        });
      cancel = opts.schedule(Math.max(0, chosen.delayMs ?? 0), deliver);
    });
  };
  return mockFetch as typeof fetch;
}
