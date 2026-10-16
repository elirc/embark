/**
 * Milestone 12 security review: app-level security headers (next.config.ts `headers()`).
 *
 * Every route carries the Content-Security-Policy, nosniff, Referrer-Policy, X-Frame-Options and
 * Permissions-Policy headers; no page produces a CSP violation while rendering; and the sandbox
 * (a `srcdoc` frame that inherits the page's CSP on top of its own) still runs every mode without
 * a violation. Against `next dev` the CSP carries the development-only `'unsafe-eval'` and
 * `ws:`; a production server (`next build && next start`) must not (checked by the last test
 * when PLAYWRIGHT_BASE_URL points at one, and documented in PROGRESS.md otherwise).
 */
import { expect, test, type Page } from "@playwright/test";
import { openHarness, runCode } from "./runner-harness";

const ROUTES = [
  "/",
  "/learn",
  "/tracks/first-steps",
  "/lessons/first-steps/printing",
  "/projects/constellation-map/build",
  "/challenges/shout",
  "/playground",
  "/review",
  "/reference/variable",
  "/dashboard",
  "/login",
  "/signup",
  "/settings",
  "/pricing",
  "/privacy",
  "/terms",
  "/no-such-page",
  "/api/auth/session",
  "/sandbox/runtime.js",
];

// Generous: the shared `next dev` server can take minutes per page load under parallel suites.
test.describe.configure({ timeout: 300_000 });

const CSP_VIOLATION =
  /Content Security Policy|Refused to (load|execute|connect|apply|frame|create)/i;

function watchViolations(page: Page): string[] {
  const violations: string[] = [];
  page.on("console", (msg) => {
    if (CSP_VIOLATION.test(msg.text())) violations.push(msg.text());
  });
  page.on("pageerror", (error) => {
    if (CSP_VIOLATION.test(error.message)) violations.push(error.message);
  });
  return violations;
}

function expectSecurityHeaders(headers: Record<string, string>, url: string) {
  const csp = headers["content-security-policy"];
  expect(csp, `CSP on ${url}`).toBeTruthy();
  for (const directive of [
    "default-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "worker-src 'self' blob:",
  ]) {
    expect(csp, `${directive} on ${url}`).toContain(directive);
  }
  expect(csp).toMatch(/script-src 'self' 'unsafe-inline' blob:/);
  expect(csp).not.toMatch(/https?:\/\//);
  expect(headers["x-content-type-options"], url).toBe("nosniff");
  expect(headers["referrer-policy"], url).toBe("strict-origin-when-cross-origin");
  expect(headers["x-frame-options"], url).toBe("DENY");
  expect(headers["permissions-policy"], url).toContain("camera=()");
  expect(headers["permissions-policy"], url).toContain("microphone=()");
  expect(headers["permissions-policy"], url).toContain("geolocation=()");
  expect(headers["x-powered-by"], url).toBeUndefined();
}

test.describe("security headers", () => {
  test("every route answers with the security headers", async ({ request, baseURL }) => {
    for (const route of ROUTES) {
      const response = await request.get(route, { maxRedirects: 0 });
      expectSecurityHeaders(response.headers(), `${baseURL}${route}`);
    }
  });

  test("API error responses carry the headers too and are never cached", async ({ request }) => {
    const response = await request.post("/api/auth/login", { data: {} });
    expect(response.status()).toBe(403);
    expectSecurityHeaders(response.headers(), "/api/auth/login");
    expect(response.headers()["cache-control"]).toContain("no-store");
    expect(response.headers()["content-type"]).toContain("application/json");
  });

  for (const route of ROUTES.filter((r) => !r.startsWith("/api") && !r.endsWith(".js"))) {
    test(`${route} renders without a CSP violation`, async ({ page }) => {
      const violations = watchViolations(page);
      await page.goto(route);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible({
        timeout: 120_000,
      });
      await page.waitForTimeout(300);
      expect(violations).toEqual([]);
    });
  }

  test("the sandbox runs in every mode under the page CSP without a violation", async ({
    page,
  }) => {
    const violations = watchViolations(page);
    await openHarness(page);
    const consoleRun = await runCode(page, "console", {
      "main.js": 'import { add } from "./math.js";\nconsole.log(add(2, 3));\n',
      "math.js": "export const add = (a, b) => a + b;\n",
    });
    expect(consoleRun.ok).toBe(true);
    expect(consoleRun.console[0]?.args[0]).toEqual({ type: "number", value: 5 });
    const domRun = await runCode(page, "dom", {
      "index.html":
        '<!DOCTYPE html><html><head><link rel="stylesheet" href="style.css"></head><body><h1 id="t">Hi</h1><img id="i" alt=""><script src="main.js"></script></body></html>',
      "style.css": "h1 { color: rgb(1, 2, 3); }",
      "main.js":
        'document.querySelector("#t").textContent = "Done";\nconst c = document.createElement("canvas"); c.width = 2; c.height = 2;\ndocument.querySelector("#i").src = c.toDataURL();\nconsole.log(getComputedStyle(document.querySelector("#t")).color);\n',
    });
    expect(domRun.ok).toBe(true);
    expect(domRun.console[0]?.args[0]).toEqual({ type: "string", value: "rgb(1, 2, 3)" });
    const canvasRun = await runCode(page, "canvas", {
      "main.js": 'import { move, turn } from "hoist/pen";\nmove(50);\nturn(90);\nmove(50);\n',
    });
    expect(canvasRun.ok).toBe(true);
    expect(canvasRun.helperCalls.length).toBeGreaterThan(0);
    await page.waitForTimeout(300);
    expect(violations).toEqual([]);
    // The sandbox frame carries its own policy as well as the inherited one.
    const frameCsp = await page.evaluate(
      () =>
        document
          .querySelector("iframe")
          ?.getAttribute("srcdoc")
          ?.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1],
    );
    expect(frameCsp).toContain("default-src 'none'");
    expect(frameCsp).toContain("connect-src 'none'");
  });

  test("the production CSP has no development allowances", async ({ request, baseURL }) => {
    const response = await request.get("/");
    const csp = response.headers()["content-security-policy"] ?? "";
    const html = await response.text();
    const isDev =
      html.includes("/_next/static/chunks/") &&
      // Not bare "turbopack": production builds ship a `turbopack-<hash>.js` runtime chunk;
      // only `next dev` pages load the HMR client.
      /next dev|__nextjs|webpack-hmr|hmr-client/i.test(html);
    if (process.env.HOIST_E2E_PRODUCTION || !isDev) {
      // `next start`: no 'unsafe-eval', no bare ws:, HSTS present.
      expect(csp, `production CSP at ${baseURL}`).not.toContain("'unsafe-eval'");
      expect(csp).not.toMatch(/\bws:/);
      expect(response.headers()["strict-transport-security"]).toContain("max-age=");
    } else {
      // `next dev`: React's dev tooling needs eval and the HMR socket.
      expect(csp).toContain("'unsafe-eval'");
      expect(csp).toContain("ws:");
    }
  });
});
