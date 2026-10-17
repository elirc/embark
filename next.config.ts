import type { NextConfig } from "next";

const isProduction = process.env.NODE_ENV === "production";

/**
 * Milestone 12 (security review): the app's Content-Security-Policy. See SECURITY.md.
 *
 * - `script-src` keeps `'unsafe-inline'`: the App Router streams inline `self.__next_f.push`
 *   scripts without a nonce (a nonce would need a proxy and dynamic rendering of every page),
 *   and the theme script in app/layout.tsx is inline. Any external script host is still refused.
 * - `blob:` in `script-src` and `worker-src` is for the sandbox: a `srcdoc` frame inherits the
 *   embedding page's CSP on top of its own `<meta>` policy, and the runner links learner modules
 *   as blob URLs and starts the console-mode worker from a blob.
 * - Development only: `'unsafe-eval'` (React's dev-time stack reconstruction) and `ws:`/`wss:`
 *   for hot reloading. Production has neither.
 * - `frame-ancestors 'none'` and `X-Frame-Options: DENY` stop the app being framed; the sandbox
 *   frame is `srcdoc` (no HTTP response), so neither affects it (verified by the runner e2e tests).
 */
const APP_CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' blob:${isProduction ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "media-src 'self' data: blob:",
  `connect-src 'self'${isProduction ? "" : " ws: wss:"}`,
  "worker-src 'self' blob:",
  "frame-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const SECURITY_HEADERS: { key: string; value: string }[] = [
  { key: "Content-Security-Policy", value: APP_CSP },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
  ...(isProduction
    ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]
    : []),
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Milestone 12 (performance): `HOIST_DIST_DIR=.next/perf` builds and serves a separate output
  // directory, so a perf build never deletes the `.next` another `next start` is serving.
  distDir: process.env.HOIST_DIST_DIR || ".next",
  // Milestone 12 (performance): browser bundles get zod without its ~40 locales, JSON Schema
  // converters and compiler (lib/zod-browser.mjs; tests/unit/zod-browser.test.ts). Server code
  // keeps the real package.
  turbopack: {
    resolveAlias: { zod: { browser: "./lib/zod-browser.mjs" } },
  },
  // Native modules stay out of the server bundle and load from node_modules at runtime.
  serverExternalPackages: ["better-sqlite3", "argon2"],
  poweredByHeader: false,
  // Content prose and files are read from disk at runtime (lib/content/core.ts).
  // The handbook routes (/handbook, its pages, search and outline.json) read docs/ at runtime
  // (lib/handbook/loader.ts), so a standalone deployment must carry the Markdown too.
  outputFileTracingIncludes: {
    "/**/*": ["./content/**/*"],
    "/handbook/**": ["./docs/**/*.md"],
  },
  // Milestone 12: the service worker (public/sw.js, built by scripts/build-sw.ts) must never be
  // served from an HTTP cache, or an update could be missed for a day; its scope is the site.
  async headers() {
    return [
      // Milestone 12 (security review): app-level security headers on every response.
      { source: "/:path*", headers: SECURITY_HEADERS },
      {
        source: "/sw.js",
        headers: [
          { key: "Service-Worker-Allowed", value: "/" },
          { key: "Cache-Control", value: "no-cache, must-revalidate" },
        ],
      },
    ];
  },
};

export default nextConfig;
