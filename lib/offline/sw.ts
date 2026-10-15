/**
 * Hoist service worker (SPEC 5.18, SPEC 10 "a lesson already opened still runs with the network
 * disconnected"). Bundled into `public/sw.js` by scripts/build-sw.ts; the caching rules live in
 * ./caching.ts so they can be unit-tested.
 *
 * - install: precache the offline page (plus the `/_next/static` files its HTML references), the
 *   sandbox runtime and the manifest. The landing page is not precached: in development its
 *   HTML changes with every edit, and it is cached on the first visit anyway. In development the
 *   offline page is cached by the first `CACHE_URLS` message instead, so a slow on-demand
 *   compile does not delay the worker taking control.
 * - activate: delete caches of other versions, take over open pages (`clients.claim`).
 * - fetch: see `strategyFor` in ./caching.ts. `/api/**`, non-GET and RSC payloads pass through.
 * - message: `SKIP_WAITING` (the Update notice confirmed), `CACHE_URLS` (a page sends the URLs
 *   it loaded before the worker controlled it, so the first visit is offline-ready too),
 *   `GET_VERSION`.
 *
 * The sandbox is unaffected: its srcdoc frame has an opaque origin, so the worker never sees its
 * requests (and its CSP forbids them anyway); the console-mode worker is a blob: URL inside that
 * frame. Verified by tests/e2e/offline-lesson.spec.ts, which runs an example offline.
 *
 * Typed without `lib: webworker` (the project compiles with the DOM lib), hence the small
 * declarations below.
 */
import {
  assetUrlsInHtml,
  cacheName,
  isCacheableResponse,
  isDevScriptUrl,
  isStaleCache,
  MAX_ASSETS,
  MAX_PAGES,
  OFFLINE_URL,
  PRECACHE_ASSETS,
  PRECACHE_PAGES,
  strategyFor,
  type CachingEnv,
} from "./caching";

interface ExtendableEventLike extends Event {
  waitUntil(promise: Promise<unknown>): void;
}
interface FetchEventLike extends ExtendableEventLike {
  readonly request: Request;
  respondWith(response: Response | Promise<Response>): void;
}
interface MessageSource {
  postMessage(message: unknown): void;
}
interface ExtendableMessageEventLike extends ExtendableEventLike {
  readonly data: unknown;
  readonly source: MessageSource | null;
}
interface ServiceWorkerGlobal {
  addEventListener(
    type: "install" | "activate",
    listener: (event: ExtendableEventLike) => void,
  ): void;
  addEventListener(type: "fetch", listener: (event: FetchEventLike) => void): void;
  addEventListener(type: "message", listener: (event: ExtendableMessageEventLike) => void): void;
  skipWaiting(): Promise<void>;
  clients: { claim(): Promise<void> };
  location: Location;
}

// Injected by scripts/build-sw.ts.
declare const __SW_VERSION__: string;

const sw = self as unknown as ServiceWorkerGlobal;
const VERSION = __SW_VERSION__;
// Development rules come from the script URL (`/sw.js?mode=dev`, see lib/offline/register.ts),
// not from the build, so one generated file serves `next dev` and `next start` alike.
const env: CachingEnv = { origin: sw.location.origin, dev: isDevScriptUrl(sw.location.href) };
const PAGES = cacheName(VERSION, "pages");
const ASSETS = cacheName(VERSION, "assets");

const FALLBACK_HTML = `<!doctype html><meta charset="utf-8"><title>You're offline · Hoist</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<body style="font-family:system-ui,sans-serif;max-width:40rem;margin:4rem auto;padding:0 1rem;line-height:1.5">
<h1>You're offline</h1><p>This page has not been loaded on this device yet. Lessons you have already opened still work.</p>
<p><a href="">Try again</a> · <a href="/">Home</a></p></body>`;

// ---------------------------------------------------------------------------
// Cache helpers
// ---------------------------------------------------------------------------

function withoutHash(url: string): string {
  const u = new URL(url);
  u.hash = "";
  return u.href;
}

/** Keep a cache under `max` entries by dropping the oldest (keys are in insertion order). */
async function trimCache(cache: Cache, max: number, keep: readonly string[] = []): Promise<void> {
  const keys = await cache.keys();
  if (keys.length <= max) return;
  const protectedPaths = new Set(keep.map((path) => new URL(path, env.origin).href));
  let excess = keys.length - max;
  for (const request of keys) {
    if (excess <= 0) break;
    if (protectedPaths.has(request.url)) continue;
    await cache.delete(request);
    excess -= 1;
  }
}

/** Listing a large cache is not free: trim the asset cache every few writes, not on each. */
let assetWrites = 0;

async function putAsset(cache: Cache, url: string, response: Response): Promise<void> {
  await cache.put(url, response);
  assetWrites += 1;
  if (assetWrites % 25 === 0) await trimCache(cache, MAX_ASSETS, PRECACHE_ASSETS);
}

async function putPage(cache: Cache, url: string, response: Response): Promise<void> {
  await cache.put(url, response);
  await trimCache(cache, MAX_PAGES, PRECACHE_PAGES);
}

/** Fetch straight from the server (bypassing the HTTP cache) and store an asset if it is fresh. */
async function cacheAsset(cache: Cache, url: string, reload = false): Promise<void> {
  if (await cache.match(url, { ignoreVary: true })) return;
  try {
    const response = await fetch(url, reload ? { cache: "reload" } : undefined);
    if (isCacheableResponse(response, "asset")) await putAsset(cache, url, response);
  } catch {
    // Offline or a transient failure: the next visit tries again.
  }
}

/**
 * Store a page's HTML and the `/_next/static` files it references, so the page can also hydrate
 * offline (the offline page's own chunks are never loaded by another route).
 */
async function cachePage(pages: Cache, assets: Cache, url: string, reload = false): Promise<void> {
  try {
    const response = await fetch(url, reload ? { cache: "reload" } : undefined);
    if (!isCacheableResponse(response, "page")) return;
    const html = await response.clone().text();
    await putPage(pages, url, response);
    await Promise.all(assetUrlsInHtml(html, env.origin).map((asset) => cacheAsset(assets, asset)));
  } catch {
    // Offline: nothing to store.
  }
}

// ---------------------------------------------------------------------------
// Lifecycle
// ---------------------------------------------------------------------------

sw.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const [pages, assets] = await Promise.all([caches.open(PAGES), caches.open(ASSETS)]);
      await Promise.all([
        // Development renders pages on demand (slowly), so there the offline page is fetched by
        // the first CACHE_URLS message instead of holding up the install (see `warm`).
        ...(env.dev ? [] : PRECACHE_PAGES).map((path) =>
          cachePage(pages, assets, new URL(path, env.origin).href, true),
        ),
        ...PRECACHE_ASSETS.map((path) => cacheAsset(assets, new URL(path, env.origin).href, true)),
      ]);
      // A failed precache never blocks the install: the fetch handler fills the caches on use,
      // and `warm` retries a missing offline page.
    })(),
  );
});

sw.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names.filter((name) => isStaleCache(name, VERSION)).map((n) => caches.delete(n)),
      );
      await sw.clients.claim();
    })(),
  );
});

// ---------------------------------------------------------------------------
// Fetch strategies
// ---------------------------------------------------------------------------

async function handlePage(event: FetchEventLike): Promise<Response> {
  const request = event.request;
  const pages = await caches.open(PAGES);
  const key = withoutHash(request.url);
  try {
    const response = await fetch(request);
    if (isCacheableResponse(response, "page")) {
      event.waitUntil(putPage(pages, key, response.clone()).catch(() => undefined));
    }
    return response;
  } catch {
    const cached =
      (await pages.match(key, { ignoreVary: true })) ??
      (await pages.match(key, { ignoreVary: true, ignoreSearch: true }));
    if (cached) return cached;
    const url = new URL(request.url);
    if (url.pathname === OFFLINE_URL) {
      return new Response(FALLBACK_HTML, {
        status: 503,
        headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
      });
    }
    const from = encodeURIComponent(url.pathname + url.search);
    return Response.redirect(`${OFFLINE_URL}?from=${from}`, 302);
  }
}

async function staleWhileRevalidate(event: FetchEventLike): Promise<Response> {
  const assets = await caches.open(ASSETS);
  const cached = await assets.match(event.request, { ignoreVary: true });
  const revalidate = fetch(event.request)
    .then((response) => {
      if (isCacheableResponse(response, "asset")) {
        // Stored in the background: a full or failing cache never costs the page its response.
        event.waitUntil(
          putAsset(assets, withoutHash(event.request.url), response.clone()).catch(() => undefined),
        );
      }
      return response;
    })
    .catch(() => null);
  if (cached) {
    event.waitUntil(revalidate);
    return cached;
  }
  return (await revalidate) ?? Response.error();
}

async function networkFirst(event: FetchEventLike): Promise<Response> {
  const request = event.request;
  const assets = await caches.open(ASSETS);
  try {
    const response = await fetch(request);
    if (isCacheableResponse(response, "asset")) {
      event.waitUntil(
        putAsset(assets, withoutHash(request.url), response.clone()).catch(() => undefined),
      );
    }
    return response;
  } catch {
    return (await assets.match(request, { ignoreVary: true })) ?? Response.error();
  }
}

sw.addEventListener("fetch", (event) => {
  const strategy = strategyFor(event.request, env);
  if (strategy === "bypass") return;
  if (strategy === "page") event.respondWith(handlePage(event));
  else if (strategy === "swr") event.respondWith(staleWhileRevalidate(event));
  else event.respondWith(networkFirst(event));
});

// ---------------------------------------------------------------------------
// Messages from pages (lib/offline/register.ts)
// ---------------------------------------------------------------------------

interface CacheUrlsMessage {
  type: "CACHE_URLS";
  pages?: unknown;
  assets?: unknown;
}

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

/** At most this many warm-up fetches at once, so a first visit does not flood the server. */
const WARM_CONCURRENCY = 6;

async function inBatches<T>(
  items: readonly T[],
  limit: number,
  task: (item: T) => Promise<void>,
): Promise<void> {
  let next = 0;
  const lane = async () => {
    while (next < items.length) {
      const item = items[next]!;
      next += 1;
      await task(item);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, lane));
}

async function warm(message: CacheUrlsMessage): Promise<void> {
  const [pages, assets] = await Promise.all([caches.open(PAGES), caches.open(ASSETS)]);
  const pageUrls = stringList(message.pages)
    .filter((url) => strategyFor({ url, method: "GET", mode: "navigate" }, env) === "page")
    .slice(0, 5);
  const assetUrls = stringList(message.assets)
    .filter((url) => strategyFor({ url, method: "GET" }, env) !== "bypass")
    .slice(0, 1000);
  // The offline page, when the install could not (or, in development, did not) store it.
  const missingPrecache: string[] = [];
  for (const path of PRECACHE_PAGES) {
    const href = new URL(path, env.origin).href;
    if (!(await pages.match(href, { ignoreVary: true }))) missingPrecache.push(href);
  }
  await Promise.all([
    ...pageUrls.map((url) => cachePage(pages, assets, withoutHash(new URL(url, env.origin).href))),
    ...missingPrecache.map((href) => cachePage(pages, assets, href, true)),
    inBatches(assetUrls, WARM_CONCURRENCY, (url) =>
      cacheAsset(assets, withoutHash(new URL(url, env.origin).href)),
    ),
  ]);
}

sw.addEventListener("message", (event) => {
  const data = event.data as { type?: unknown } | null;
  if (!data || typeof data !== "object" || typeof data.type !== "string") return;
  if (data.type === "SKIP_WAITING") {
    void sw.skipWaiting();
  } else if (data.type === "CACHE_URLS") {
    const source = event.source;
    event.waitUntil(
      warm(data as CacheUrlsMessage).then(() =>
        source?.postMessage({ type: "CACHED", version: VERSION }),
      ),
    );
  } else if (data.type === "GET_VERSION") {
    event.source?.postMessage({ type: "VERSION", version: VERSION });
  }
});
