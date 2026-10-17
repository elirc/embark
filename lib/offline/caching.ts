/**
 * Caching decisions for the service worker (SPEC 5.18: "a service worker caches the app shell
 * and any content already visited, so lessons in progress keep working offline").
 *
 * This module is pure so the same rules are unit-tested (tests/unit/offline-caching.test.ts) and
 * bundled into `public/sw.js` by scripts/build-sw.ts from lib/offline/sw.ts.
 *
 * Strategies:
 * - `bypass`: the worker does not answer; the browser fetches as usual. Everything that may
 *   carry account state goes here: `/api/**`, non-GET requests, other origins, the worker file
 *   itself, and React Server Component payloads (header `RSC: 1` or `?_rsc=`), which Next
 *   replaces with a full navigation when their fetch fails.
 * - `page`: navigations. Network first; the cached copy when the network fails; `/offline` for
 *   a page never visited on this device.
 * - `swr`: stale-while-revalidate for immutable or regenerated assets: `/_next/static/**`
 *   (content-hashed in production), the sandbox runtime, the search index, fonts, images.
 * - `network-first`: `/_next/static/**` in development, where chunk names are stable but their
 *   content changes on every edit; the cached copy is used only when the network fails.
 */

export type Strategy = "bypass" | "page" | "swr" | "network-first";

export interface RequestFacts {
  url: string;
  method: string;
  /** `"navigate"` for documents. */
  mode?: string;
  destination?: string;
  headers?: { get(name: string): string | null };
}

export interface CachingEnv {
  /** The app origin (`self.location.origin` in the worker). */
  origin: string;
  /** Development build: dev chunks are network-first. */
  dev: boolean;
}

export interface ResponseFacts {
  status: number;
  type?: string;
  redirected?: boolean;
  headers: { get(name: string): string | null };
}

export const RUNTIME_URL = "/sandbox/runtime.js";
export const SEARCH_INDEX_URL = "/search-index.json";
/** The handbook's own search index (scripts/build-handbook-index.ts); same rule as the main one. */
export const HANDBOOK_INDEX_URL = "/handbook-index.json";
export const OFFLINE_URL = "/offline";
export const SW_URL = "/sw.js";
/** Query that switches the worker to development rules (`/sw.js?mode=dev`). */
export const SW_DEV_QUERY = "mode=dev";
export const MANIFEST_URL = "/manifest.webmanifest";

/** Pages cached on install so a never-visited route offline has somewhere to land. */
export const PRECACHE_PAGES: readonly string[] = [OFFLINE_URL];
/** Assets cached on install: the sandbox runtime makes every visited lesson runnable offline. */
export const PRECACHE_ASSETS: readonly string[] = [RUNTIME_URL, MANIFEST_URL];

export const CACHE_PREFIX = "hoist-sw-";
export const MAX_PAGES = 60;
export const MAX_ASSETS = 1500;

const ASSET_DESTINATIONS = new Set(["script", "style", "font", "image", "manifest"]);
const ASSET_EXTENSION =
  /\.(?:m?js|css|json|webmanifest|woff2?|ttf|otf|png|jpe?g|gif|svg|webp|avif|ico)$/i;

/** The worker's script URL: development rules ride on the query string. */
export function swScriptUrl(dev: boolean): string {
  return dev ? `${SW_URL}?${SW_DEV_QUERY}` : SW_URL;
}

/** Whether the worker was registered with development rules (read from `self.location`). */
export function isDevScriptUrl(href: string): boolean {
  try {
    return new URL(href).searchParams.get("mode") === "dev";
  } catch {
    return false;
  }
}

/** Which strategy answers a request. */
export function strategyFor(request: RequestFacts, env: CachingEnv): Strategy {
  if (request.method.toUpperCase() !== "GET") return "bypass";
  let url: URL;
  try {
    url = new URL(request.url, env.origin);
  } catch {
    return "bypass";
  }
  if (url.origin !== env.origin) return "bypass";
  const path = url.pathname;
  if (path === "/api" || path.startsWith("/api/")) return "bypass";
  if (path === SW_URL) return "bypass";
  // Server-component payloads vary by router headers; Next falls back to a navigation offline.
  const headers = request.headers;
  if (headers && (headers.get("rsc") === "1" || headers.get("next-router-prefetch"))) {
    return "bypass";
  }
  if (url.searchParams.has("_rsc")) return "bypass";

  if (request.mode === "navigate") return "page";

  if (path.startsWith("/_next/static/")) return env.dev ? "network-first" : "swr";
  // Image optimiser, data routes, dev overlay and HMR endpoints.
  if (path.startsWith("/_next/") || path.startsWith("/__nextjs")) return "bypass";
  if (
    path === RUNTIME_URL ||
    path === SEARCH_INDEX_URL ||
    path === HANDBOOK_INDEX_URL ||
    path === MANIFEST_URL
  ) {
    return "swr";
  }
  if (request.destination && ASSET_DESTINATIONS.has(request.destination)) return "swr";
  if (ASSET_EXTENSION.test(path)) return "swr";
  return "bypass";
}

/**
 * Whether a response may be stored. Only complete, same-origin, non-redirected 200s; never a
 * response that sets a cookie (the fetch API hides `Set-Cookie`, so this is belt and braces:
 * cookie-setting routes all live under `/api/`, which is bypassed). Pages must be HTML.
 */
export function isCacheableResponse(response: ResponseFacts, kind: "page" | "asset"): boolean {
  if (response.status !== 200) return false;
  if (response.redirected) return false;
  if (response.type && response.type !== "basic" && response.type !== "default") return false;
  if (response.headers.get("set-cookie") !== null) return false;
  if (kind === "page") {
    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().includes("text/html")) return false;
  }
  return true;
}

export type CacheBucket = "pages" | "assets";

export function cacheName(version: string, bucket: CacheBucket): string {
  return `${CACHE_PREFIX}${version}-${bucket}`;
}

/** A cache this worker owns but a different version created. */
export function isStaleCache(name: string, version: string): boolean {
  return (
    name.startsWith(CACHE_PREFIX) &&
    name !== cacheName(version, "pages") &&
    name !== cacheName(version, "assets")
  );
}

/**
 * Same-origin `/_next/static/**` URLs referenced by a page's HTML: script, style and preload
 * attributes, and the client-component chunk lists inside the inline React payload
 * (`self.__next_f.push(...)`, where they appear as `\"/_next/static/chunks/x.js\"`). The latter
 * are loaded on demand during hydration, so without them a cached page could not hydrate offline.
 */
export function assetUrlsInHtml(html: string, origin: string): string[] {
  const found = new Set<string>();
  const add = (raw: string) => {
    let url: URL;
    try {
      url = new URL(raw.replace(/&amp;/g, "&"), origin);
    } catch {
      return;
    }
    if (url.origin !== origin) return;
    if (!url.pathname.startsWith("/_next/static/")) return;
    found.add(url.href);
  };
  const attribute = /(?:src|href)=["']([^"']+)["']/g;
  let match: RegExpExecArray | null;
  while ((match = attribute.exec(html)) !== null) add(match[1]!);
  // Paths in the inline payload: stop at a quote, backslash (escaped quote), whitespace or markup.
  // (Attribute values are found again here; the Set collapses them.)
  const payloadPath = /\/_next\/static\/[^"'\\\s<>()`,;]+/g;
  const decoded = html.replace(/&amp;/g, "&");
  while ((match = payloadPath.exec(decoded)) !== null) {
    // Part of a longer URL (`https://cdn.example/_next/static/...`): not ours.
    if (/[\w.:/-]/.test(decoded[match.index - 1] ?? "")) continue;
    add(match[0]);
  }
  return [...found];
}

/**
 * The subset of URLs a page loaded (Performance API resource entries) that the worker should
 * warm into its asset cache: everything the `swr` or `network-first` strategies would store.
 */
export function warmableAssetUrls(urls: readonly string[], env: CachingEnv): string[] {
  const assets = new Set<string>();
  for (const raw of urls) {
    let url: URL;
    try {
      url = new URL(raw, env.origin);
    } catch {
      continue;
    }
    url.hash = "";
    const strategy = strategyFor({ url: url.href, method: "GET" }, env);
    if (strategy === "swr" || strategy === "network-first") assets.add(url.href);
  }
  return [...assets];
}
