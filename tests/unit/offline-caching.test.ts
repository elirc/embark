/**
 * The service worker's caching rules (lib/offline/caching.ts), which public/sw.js is built from.
 */
import { describe, expect, it } from "vitest";
import {
  assetUrlsInHtml,
  cacheName,
  isCacheableResponse,
  isDevScriptUrl,
  isStaleCache,
  strategyFor,
  swScriptUrl,
  warmableAssetUrls,
  type CachingEnv,
} from "@/lib/offline/caching";

const origin = "https://hoist.test";
const prod: CachingEnv = { origin, dev: false };
const dev: CachingEnv = { origin, dev: true };

function headers(init: Record<string, string> = {}) {
  const map = new Map(Object.entries(init).map(([k, v]) => [k.toLowerCase(), v]));
  return { get: (name: string) => map.get(name.toLowerCase()) ?? null };
}

const get = (path: string, extra: Partial<Parameters<typeof strategyFor>[0]> = {}) =>
  strategyFor({ url: `${origin}${path}`, method: "GET", headers: headers(), ...extra }, prod);

describe("strategyFor", () => {
  it("passes every /api request, non-GET request and other origin through", () => {
    expect(get("/api/progress/sync")).toBe("bypass");
    expect(get("/api")).toBe("bypass");
    expect(get("/api/auth/session", { mode: "navigate" })).toBe("bypass");
    expect(
      strategyFor({ url: `${origin}/lessons/a/b`, method: "POST", mode: "navigate" }, prod),
    ).toBe("bypass");
    expect(strategyFor({ url: "https://other.test/_next/static/x.js", method: "GET" }, prod)).toBe(
      "bypass",
    );
    expect(strategyFor({ url: "not a url", method: "GET" }, prod)).toBe("bypass");
  });

  it("never answers for the worker file itself", () => {
    expect(get("/sw.js")).toBe("bypass");
    expect(get("/sw.js", { destination: "script" })).toBe("bypass");
  });

  it("passes server-component payloads through so Next falls back to a navigation offline", () => {
    expect(get("/lessons/a/b", { headers: headers({ RSC: "1" }) })).toBe("bypass");
    expect(get("/lessons/a/b", { headers: headers({ "Next-Router-Prefetch": "1" }) })).toBe(
      "bypass",
    );
    expect(get("/lessons/a/b?_rsc=abc12")).toBe("bypass");
  });

  it("treats navigations as pages", () => {
    expect(get("/", { mode: "navigate", destination: "document" })).toBe("page");
    expect(get("/lessons/first-steps/printing", { mode: "navigate" })).toBe("page");
    expect(get("/offline?from=%2Flearn", { mode: "navigate" })).toBe("page");
    expect(get("/dashboard", { mode: "navigate" })).toBe("page");
  });

  it("uses stale-while-revalidate for hashed chunks in production and network-first in development", () => {
    const chunk = "/_next/static/chunks/app/layout-abc123.js";
    expect(get(chunk, { destination: "script" })).toBe("swr");
    expect(strategyFor({ url: `${origin}${chunk}`, method: "GET" }, dev)).toBe("network-first");
    expect(get("/_next/static/media/font.woff2", { destination: "font" })).toBe("swr");
    expect(get("/_next/static/css/app.css", { destination: "style" })).toBe("swr");
  });

  it("passes other /_next and dev-overlay endpoints through", () => {
    expect(get("/_next/image?url=%2Fa.png&w=640&q=75", { destination: "image" })).toBe("bypass");
    expect(get("/_next/webpack-hmr")).toBe("bypass");
    expect(get("/__nextjs_original-stack-frames")).toBe("bypass");
  });

  it("caches the sandbox runtime, the search index and the manifest with stale-while-revalidate", () => {
    expect(get("/sandbox/runtime.js")).toBe("swr");
    expect(get("/search-index.json")).toBe("swr");
    expect(get("/manifest.webmanifest", { destination: "manifest" })).toBe("swr");
  });

  it("caches fonts, images, styles and scripts by destination or extension", () => {
    expect(get("/favicon.ico", { destination: "image" })).toBe("swr");
    expect(get("/some/picture.png")).toBe("swr");
    expect(get("/some/typeface.woff2")).toBe("swr");
    expect(get("/some/data")).toBe("bypass");
  });
});

describe("isCacheableResponse", () => {
  const ok = (extra: Record<string, string> = {}, over: Record<string, unknown> = {}) => ({
    status: 200,
    type: "basic",
    redirected: false,
    headers: headers({ "content-type": "text/html; charset=utf-8", ...extra }),
    ...over,
  });

  it("stores only complete, same-origin, non-redirected 200s", () => {
    expect(isCacheableResponse(ok(), "page")).toBe(true);
    expect(isCacheableResponse(ok({}, { status: 404 }), "page")).toBe(false);
    expect(isCacheableResponse(ok({}, { status: 500 }), "asset")).toBe(false);
    expect(isCacheableResponse(ok({}, { status: 206 }), "asset")).toBe(false);
    expect(isCacheableResponse(ok({}, { redirected: true }), "page")).toBe(false);
    expect(isCacheableResponse(ok({}, { type: "opaque" }), "asset")).toBe(false);
    expect(isCacheableResponse(ok({}, { type: "opaqueredirect", status: 0 }), "page")).toBe(false);
  });

  it("never stores a response that sets a cookie", () => {
    expect(isCacheableResponse(ok({ "set-cookie": "hoist_session=x" }), "page")).toBe(false);
    expect(isCacheableResponse(ok({ "set-cookie": "hoist_session=x" }), "asset")).toBe(false);
  });

  it("requires HTML for pages but not for assets", () => {
    expect(isCacheableResponse(ok({ "content-type": "application/json" }), "page")).toBe(false);
    expect(isCacheableResponse(ok({ "content-type": "application/javascript" }), "asset")).toBe(
      true,
    );
    expect(isCacheableResponse({ status: 200, headers: headers() }, "asset")).toBe(true);
  });
});

describe("cache versions", () => {
  it("names caches by version and bucket and recognises other versions as stale", () => {
    expect(cacheName("v1", "pages")).toBe("hoist-sw-v1-pages");
    expect(isStaleCache("hoist-sw-v0-pages", "v1")).toBe(true);
    expect(isStaleCache("hoist-sw-v0-assets", "v1")).toBe(true);
    expect(isStaleCache("hoist-sw-v1-pages", "v1")).toBe(false);
    expect(isStaleCache("hoist-sw-v1-assets", "v1")).toBe(false);
    // Caches of other code (idb-keyval does not use the Cache API, but be safe).
    expect(isStaleCache("workbox-precache", "v1")).toBe(false);
  });
});

describe("assetUrlsInHtml", () => {
  it("finds the same-origin /_next/static scripts, styles and preloads a page references", () => {
    const html = `
      <link rel="stylesheet" href="/_next/static/chunks/app.css" data-precedence="next">
      <link rel="preload" as="font" href="/_next/static/media/plex.woff2">
      <script src="/_next/static/chunks/main-app.js?v=1&amp;x=2" async></script>
      <script src="https://cdn.example/evil.js"></script>
      <a href="/lessons/a/b">lesson</a>
      <img src="/_next/image?url=%2Fa.png">
    `;
    expect(assetUrlsInHtml(html, origin)).toEqual([
      `${origin}/_next/static/chunks/app.css`,
      `${origin}/_next/static/media/plex.woff2`,
      `${origin}/_next/static/chunks/main-app.js?v=1&x=2`,
    ]);
  });

  it("finds the client chunks listed in the inline React payload, which hydration loads", () => {
    const html = `
      <script src="/_next/static/chunks/main.js" async=""></script>
      <script>self.__next_f.push([1,"9:I[123,[\\"/_next/static/chunks/a1.js\\",\\"/_next/static/chunks/b2.js\\"],\\"LessonPlayer\\"]\\n"])</script>
      <script>self.__next_f.push([1,":HL[\\"/_next/static/chunks/main.js\\",\\"script\\"]"])</script>
      <style>@font-face{src:url(/_next/static/media/mono.woff2) format("woff2")}</style>
      <script>var x = "https://cdn.example/_next/static/chunks/evil.js";</script>
    `;
    expect(assetUrlsInHtml(html, origin)).toEqual([
      `${origin}/_next/static/chunks/main.js`,
      `${origin}/_next/static/chunks/a1.js`,
      `${origin}/_next/static/chunks/b2.js`,
      `${origin}/_next/static/media/mono.woff2`,
    ]);
  });
});

describe("warmableAssetUrls", () => {
  it("keeps the resources the worker would cache and drops API calls, pages and other origins", () => {
    const urls = [
      `${origin}/_next/static/chunks/app/layout.js`,
      `${origin}/_next/static/chunks/app/layout.js`, // duplicates collapse
      `${origin}/sandbox/runtime.js#frag`,
      `${origin}/search-index.json`,
      `${origin}/api/auth/session`,
      `${origin}/lessons/a/b?_rsc=1`,
      "https://other.test/font.woff2",
      "garbage",
    ];
    expect(warmableAssetUrls(urls, dev)).toEqual([
      `${origin}/_next/static/chunks/app/layout.js`,
      `${origin}/sandbox/runtime.js`,
      `${origin}/search-index.json`,
    ]);
  });
});

describe("development rules", () => {
  it("ride on the worker's script URL, so one generated file serves dev and production", () => {
    expect(swScriptUrl(false)).toBe("/sw.js");
    expect(swScriptUrl(true)).toBe("/sw.js?mode=dev");
    expect(isDevScriptUrl(`${origin}/sw.js?mode=dev`)).toBe(true);
    expect(isDevScriptUrl(`${origin}/sw.js`)).toBe(false);
    expect(isDevScriptUrl("not a url")).toBe(false);
    // The worker file is never answered by the worker, whatever its query.
    expect(get("/sw.js?mode=dev")).toBe("bypass");
  });
});
