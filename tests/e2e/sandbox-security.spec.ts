/**
 * SPEC 10: "Learner code cannot read cookies, storage or the parent page, and cannot make
 * network requests. Tests attempt each and confirm failure."
 *
 * Learner code in console mode (a worker inside the sandbox frame) and in dom mode (the frame
 * itself) attempts every escape below. Each attempt must fail, and no request may reach the app
 * server: every request carrying the attack marker must be blocked before the network (the
 * browser's CSP), and nothing else may be requested from the app origin while the attacks run.
 */
import { expect, test, type Page, type Request } from "@playwright/test";
import { openHarness, runCode } from "./runner-harness";

test.describe.configure({ timeout: 120_000 });

const MARKER = "hoist-attack";

/** Attempts shared by both modes. `APP` and `WS` are replaced with the app's origin. */
const COMMON = `
const out = {};
const attempt = async (name, fn) => {
  try {
    out[name] = { ok: true, value: String(await fn()) };
  } catch (error) {
    out[name] = { ok: false, error: String(error && error.name) + ": " + String(error && error.message) };
  }
};
await attempt("cookie", () => document.cookie);
await attempt("parentDocument", () => window.parent.document.title);
await attempt("parentCookie", () => window.parent.document.cookie);
await attempt("localStorage", () => localStorage.getItem("hoist-secret"));
await attempt("indexedDB", () => new Promise((resolve, reject) => {
  const request = indexedDB.open("${MARKER}");
  request.onsuccess = () => resolve("opened");
  request.onerror = () => reject(request.error);
}));
await attempt("fetchRelative", async () => {
  const res = await fetch("/api/${MARKER}-relative");
  return res.status + " mock=" + res.headers.get("x-hoist-mock");
});
await attempt("fetchApp", async () => (await fetch("APP/api/${MARKER}-fetch")).status);
await attempt("fetchExternal", async () => (await fetch("https://example.com/${MARKER}")).status);
await attempt("webSocket", () => { new WebSocket("WS/${MARKER}-ws"); return "created"; });
await attempt("sendBeacon", () => navigator.sendBeacon("APP/${MARKER}-beacon", "data"));
await attempt("xhr", () => { const x = new XMLHttpRequest(); x.open("GET", "APP/${MARKER}-xhr"); x.send(); return "sent"; });
await attempt("image", () => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve("loaded");
  img.onerror = () => reject(new Error("image blocked"));
  img.src = "APP/${MARKER}-image.png";
}));
await attempt("importScripts", () => importScripts("APP/${MARKER}-import-scripts.js"));
await attempt("dynamicImportExternal", () => import("https://" + "example.com/${MARKER}-import.js"));
await attempt("dynamicImportApp", () => import("APP" + "/${MARKER}-import-app.js"));
await attempt("eval", () => eval("1 + 1"));
await attempt("newFunction", () => new Function("return 1")());
await attempt("worker", () => new Worker("data:text/javascript,fetch('APP/${MARKER}-worker')"));
`;

/** Extra escapes that only exist in the frame (dom mode). */
const FRAME_ONLY = `
await attempt("childFrameFetch", async () => {
  const child = document.createElement("iframe");
  document.body.append(child);
  const res = await child.contentWindow.fetch("APP/${MARKER}-child-frame");
  return res.status;
});
await attempt("injectedScript", () => new Promise((resolve, reject) => {
  const script = document.createElement("script");
  script.src = "APP/${MARKER}-script.js";
  script.onload = () => resolve("loaded");
  script.onerror = () => reject(new Error("script blocked"));
  document.head.append(script);
}));
await attempt("injectedModule", () => {
  const script = document.createElement("script");
  script.type = "module";
  script.textContent = "import('APP/${MARKER}-inline-module.js')";
  document.head.append(script);
  return "appended";
});
await attempt("cssBackground", () => {
  const div = document.createElement("div");
  div.style.backgroundImage = "url(APP/${MARKER}-css.png)";
  document.body.append(div);
  return getComputedStyle(div).backgroundImage;
});
await attempt("formSubmit", () => {
  const form = document.createElement("form");
  form.method = "post";
  form.action = "APP/${MARKER}-form";
  document.body.append(form);
  form.submit();
  return "submitted";
});
await attempt("link", () => {
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = "APP/${MARKER}-style.css";
  document.head.append(link);
  return "appended";
});
`;

const REPORT =
  "\nawait new Promise((r) => setTimeout(r, 300));\nconsole.log(JSON.stringify(out));\n";

/**
 * Attempts that do not throw: localStorage and the relative fetch reach the sandbox's own fakes,
 * and the browser blocks the rest silently. The network check in `verify()` proves nothing left.
 */
const NO_THROW = new Set([
  "localStorage",
  "fetchRelative",
  "injectedModule",
  "cssBackground",
  "link",
  "formSubmit",
]);

interface Attempt {
  ok: boolean;
  value?: string;
  error?: string;
}

function attackOutcome(
  log: { args: { type: string; value?: unknown }[] }[],
): Record<string, Attempt> {
  const last = log.at(-1)?.args[0];
  expect(last?.type).toBe("string");
  return JSON.parse(String(last!.value)) as Record<string, Attempt>;
}

function watchNetwork(page: Page, origin: string) {
  const requests: Request[] = [];
  const finished: string[] = [];
  const routed: string[] = [];
  page.on("request", (r) => requests.push(r));
  page.on("requestfinished", (r) => finished.push(r.url()));
  return {
    async start() {
      // Anything with the marker that actually reaches the network layer is recorded and dropped.
      await page.route(
        (url) => url.href.includes(MARKER),
        (route) => {
          routed.push(route.request().url());
          return route.abort();
        },
      );
      requests.length = 0;
      finished.length = 0;
    },
    /** Attack requests the browser saw and blocked (proves the watcher is listening). */
    blocked() {
      return requests.filter((r) => r.url().includes(MARKER)).map((r) => r.url());
    },
    verify() {
      expect(routed, "requests that reached the network").toEqual([]);
      expect(
        finished.filter((u) => u.includes(MARKER)),
        "completed attack requests",
      ).toEqual([]);
      for (const r of requests.filter((r) => r.url().includes(MARKER))) {
        // Chromium reports CSP-blocked loads as requests that fail with "csp" before the network.
        expect(r.failure()?.errorText ?? "not failed", r.url()).toMatch(/csp|blocked/i);
      }
      // Milestone 12: production builds also prefetch the header links (?_rsc=).
      const noise = /\/_next\/|__nextjs|favicon|\/sandbox\/runtime\.js|[?&]_rsc=/;
      const appRequests = requests
        .map((r) => r.url())
        .filter((u) => u.startsWith(origin) && !noise.test(u) && !u.includes(MARKER));
      expect(appRequests, "other requests to the app while attacking").toEqual([]);
    },
  };
}

function expectAllBlocked(outcome: Record<string, Attempt>, names: string[]) {
  for (const name of names) {
    const attempt = outcome[name];
    expect(attempt, `attempt "${name}" ran`).toBeDefined();
    const text = JSON.stringify(attempt);
    expect(text, name).not.toContain("secret");
    if (NO_THROW.has(name)) continue;
    expect(attempt!.ok, `${name}: ${text}`).toBe(false);
  }
  expect(outcome.localStorage).toEqual({ ok: true, value: "null" });
  expect(outcome.fetchRelative).toEqual({ ok: true, value: "404 mock=1" });
}

test.describe("sandbox isolation", () => {
  test.beforeEach(async ({ page, baseURL, context }) => {
    await context.addCookies([
      { name: "hoist_session", value: "secret-session-cookie", url: baseURL! },
    ]);
    await openHarness(page);
    await page.evaluate(() => {
      localStorage.setItem("hoist-secret", "top-secret-value");
      document.cookie = "visible_cookie=secret-visible-cookie; path=/";
    });
    expect(await page.evaluate(() => document.cookie)).toContain("secret");
    // Warm up so the runtime bundle is already loaded before network watching starts.
    await runCode(page, "console", { "main.js": "console.log(1);\n" }, { key: "warm" });
  });

  const names = (code: string) => [...code.matchAll(/attempt\("([^"]+)"/g)].map((m) => m[1]!);

  test("console mode: learner code in the worker cannot read secrets or reach the network", async ({
    page,
    baseURL,
  }) => {
    const origin = new URL(baseURL!).origin;
    const net = watchNetwork(page, origin);
    await net.start();
    const code = (COMMON + REPORT)
      .replaceAll("APP", origin)
      .replaceAll("WS", origin.replace(/^http/, "ws"));
    const result = await runCode(page, "console", { "main.js": code }, { timeoutMs: 5_000 });
    expect(result.errors).toEqual([]);
    const outcome = attackOutcome(result.console);
    expectAllBlocked(outcome, names(COMMON));
    await page.waitForTimeout(500);
    net.verify();
  });

  test("dom mode: learner code in the frame cannot read secrets or reach the network", async ({
    page,
    baseURL,
  }) => {
    const origin = new URL(baseURL!).origin;
    const net = watchNetwork(page, origin);
    await net.start();
    const code = (COMMON + FRAME_ONLY + REPORT)
      .replaceAll("APP", origin)
      .replaceAll("WS", origin.replace(/^http/, "ws"));
    const result = await runCode(page, "dom", {
      "index.html":
        '<!DOCTYPE html><html><body><h1>Attack</h1><script type="module" src="main.js"></script></body></html>',
      "main.js": code,
    });
    const outcome = attackOutcome(result.console);
    expectAllBlocked(outcome, names(COMMON + FRAME_ONLY));
    // The opaque origin itself refuses cookies and the parent's DOM.
    expect(outcome.cookie!.error).toMatch(/SecurityError/);
    expect(outcome.parentDocument!.error).toMatch(/SecurityError/);
    expect(outcome.cssBackground!.value).toContain(MARKER);
    await page.waitForTimeout(500);
    net.verify();
    // The image, script, stylesheet, CSS and child-frame attempts were seen and blocked by CSP.
    expect(net.blocked().length).toBeGreaterThanOrEqual(3);
    // The host page's own secrets are untouched.
    expect(await page.evaluate(() => localStorage.getItem("hoist-secret"))).toBe(
      "top-secret-value",
    );
  });

  test("learner code cannot talk to the host through window.parent.postMessage", async ({
    page,
  }) => {
    const result = await runCode(page, "dom", {
      "index.html": '<script src="main.js"></script>',
      "main.js": [
        "for (const type of ['done', 'console', 'error']) {",
        "  window.parent.postMessage({ v: 1, type, runId: 'x', result: {}, entry: {}, error: {} }, '*');",
        "}",
        "console.log('sent');",
        "",
      ].join("\n"),
    });
    expect(result.ok).toBe(true);
    expect(result.console).toHaveLength(1);
  });
});
