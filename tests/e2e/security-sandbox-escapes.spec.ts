/**
 * Milestone 12 security review: sandbox escape attempts beyond `sandbox-security.spec.ts`.
 *
 * Every attempt below must fail or be contained: the app page stays responsive, its URL does not
 * change, no request carrying the attack marker reaches the network (`page.route` records and
 * drops anything that gets that far) and nothing else is requested from the app origin while
 * the attacks run. The one thing learner code can still do is navigate its own frame (a GET it
 * cannot read); the "self-navigation" tests prove that request carries no cookie and no
 * referrer, that the host tears the frame down with a friendly error, and that the response is
 * an unauthenticated 401. Outcomes are documented in SECURITY.md.
 */
import { expect, test, type Page, type Request } from "@playwright/test";
import type { RuntimeError } from "@/lib/runner/types";
import {
  consoleText,
  finishRun,
  openHarness,
  pageRoundTrip,
  runCode,
  startRun,
  type TimedResult,
} from "./runner-harness";
import { PASSWORD, randomIp, uniqueEmail } from "./auth-helpers";

// Generous: the shared `next dev` server can take minutes per page load under parallel suites.
test.describe.configure({ timeout: 300_000 });

const MARKER = "hoist-escape";
const HARNESS_PATH = "/dev/sandbox";

interface Attempt {
  ok: boolean;
  value?: string;
  error?: string;
}

/**
 * `attempt(name, fn)` records whether `fn` threw (or hung for 1.5 s); the report is the last
 * console line.
 */
const PRELUDE = `
const out = {};
const attempt = async (name, fn) => {
  try {
    const value = await Promise.race([
      Promise.resolve().then(fn),
      new Promise((r) => setTimeout(() => r("timeout"), 1500)),
    ]);
    out[name] = { ok: true, value: String(value) };
  } catch (error) {
    out[name] = { ok: false, error: String(error && error.name) + ": " + String(error && error.message) };
  }
};
`;
const REPORT = `
await new Promise((r) => setTimeout(r, 300));
console.log(JSON.stringify(out));
`;

function outcome(result: { console: { args: { type: string; value?: unknown }[] }[] }) {
  const last = result.console.at(-1)?.args[0];
  expect(last?.type, "the attack report was logged").toBe("string");
  return JSON.parse(String(last!.value)) as Record<string, Attempt>;
}

interface Captured {
  url: string;
  headers: Record<string, string>;
  navigation: boolean;
}

/**
 * Record every request the page makes. Requests with the marker are intercepted: their headers
 * are kept and they are dropped before the network unless `passThrough` matches the URL.
 */
function watchNetwork(page: Page, origin: string, passThrough?: (url: URL) => boolean) {
  const requests: Request[] = [];
  const captured: Captured[] = [];
  const finished: string[] = [];
  page.on("request", (r) => requests.push(r));
  page.on("requestfinished", (r) => finished.push(r.url()));
  return {
    captured,
    async start() {
      await page.route(
        (url) => url.href.includes(MARKER) || Boolean(passThrough?.(url)),
        async (route) => {
          const request = route.request();
          captured.push({
            url: request.url(),
            headers: await request.allHeaders(),
            navigation: request.isNavigationRequest(),
          });
          if (passThrough?.(new URL(request.url()))) return route.continue();
          return route.abort();
        },
      );
      requests.length = 0;
      finished.length = 0;
    },
    /** Marker requests the browser saw (and the CSP blocked before the network). */
    seen() {
      return requests.filter((r) => r.url().includes(MARKER)).map((r) => r.url());
    },
    /** Nothing with the marker reached the network, and nothing else was asked of the app. */
    verifyNothingLeft() {
      expect(
        captured.map((c) => c.url),
        "attack requests that reached the network layer",
      ).toEqual([]);
      expect(
        finished.filter((u) => u.includes(MARKER)),
        "completed attack requests",
      ).toEqual([]);
      for (const r of requests.filter((r) => r.url().includes(MARKER))) {
        expect(r.failure()?.errorText ?? "not failed", r.url()).toMatch(/csp|blocked|abort/i);
      }
      this.verifyNoOtherAppRequests();
    },
    verifyNoOtherAppRequests() {
      // Next's own traffic: chunks, dev overlay, the runtime bundle, the service worker and
      // (production) link prefetches of the header navigation.
      const noise = /\/_next\/|__nextjs|favicon|\/sandbox\/runtime\.js|\/sw\.js|[?&]_rsc=/;
      const appRequests = requests
        .map((r) => r.url())
        .filter((u) => u.startsWith(origin) && !noise.test(u) && !u.includes(MARKER));
      expect(appRequests, "other requests to the app while attacking").toEqual([]);
    },
  };
}

const DOM_SHELL =
  '<!DOCTYPE html><html><body><h1>Escape</h1><script type="module" src="main.js"></script></body></html>';

declare global {
  interface Window {
    __streamed?: Record<string, RuntimeError[]>;
  }
}

/**
 * Like `runCode`, but also collects the errors the host streams through `onError`: a frame that
 * navigates after `done` is reported there (the result itself is already final).
 */
async function runCollecting(
  page: Page,
  files: Record<string, string>,
  key: string,
  timeoutMs: number,
): Promise<TimedResult> {
  return page.evaluate(
    async ({ files, key, timeoutMs }) => {
      const hoist = window.__hoist!;
      window.__sandboxes ??= {};
      window.__streamed ??= {};
      window.__sandboxes[key]?.dispose();
      const sandbox = hoist.createSandbox("dom", { container: hoist.container });
      window.__sandboxes[key] = sandbox;
      const streamed: RuntimeError[] = [];
      window.__streamed[key] = streamed;
      const started = performance.now();
      const result = await sandbox.run(
        {
          id: `nav-${key}`,
          mode: "dom",
          files,
          entry: "index.html",
          helpers: [],
          timeoutMs,
        } as never,
        { onError: (error) => streamed.push(error) },
      );
      return { ...result, wallMs: Math.round(performance.now() - started) };
    },
    { files, key, timeoutMs },
  );
}

async function expectResponsive(page: Page) {
  expect(await pageRoundTrip(page), "app page round trip (ms)").toBeLessThan(1_500);
}

async function expectHostUntouched(page: Page, baseURL: string) {
  expect(new URL(page.url()).pathname, "the app page did not navigate").toBe(HARNESS_PATH);
  expect(await page.evaluate(() => localStorage.getItem("hoist-secret"))).toBe("top-secret-value");
  expect(await page.evaluate(() => document.cookie)).toContain("secret-visible-cookie");
  const cookies = await page.context().cookies(baseURL);
  expect(cookies.map((c) => c.name).sort()).toEqual(["hoist_session", "visible_cookie"]);
  expect(
    await page.evaluate(() => (Object.prototype as { __hoistPolluted?: unknown }).__hoistPolluted),
  ).toBeUndefined();
}

/** The host noticed the frame reloading, reported it and removed the frame. */
async function expectFrameTornDown(page: Page, key: string) {
  await expect
    .poll(
      () =>
        page.evaluate(
          (key) => (window.__streamed?.[key] ?? []).map((e) => e.message).join(" | "),
          key,
        ),
      { timeout: 15_000 },
    )
    .toMatch(/navigated away|ran for more than/);
  await expect(page.locator("#sandbox-container iframe")).toHaveCount(0, { timeout: 15_000 });
}

test.describe("sandbox escape attempts", () => {
  test.beforeEach(async ({ page, baseURL, context }) => {
    await context.addCookies([
      { name: "hoist_session", value: "secret-session-cookie", url: baseURL! },
    ]);
    await openHarness(page);
    await page.evaluate(() => {
      localStorage.setItem("hoist-secret", "top-secret-value");
      document.cookie = "visible_cookie=secret-visible-cookie; path=/";
    });
    await runCode(page, "console", { "main.js": "console.log(1);\n" }, { key: "warm" });
  });

  // -------------------------------------------------------------------------------------------
  // Self-navigation: the one thing learner code can still start (a GET it cannot read).
  // -------------------------------------------------------------------------------------------

  const SELF_NAVIGATIONS: Record<string, string> = {
    "location.href": `location.href = "APP/api/${MARKER}-href";`,
    "location.assign": `location.assign("APP/api/${MARKER}-assign");`,
    "location.replace": `location.replace("APP/api/${MARKER}-replace");`,
    "meta refresh": `const m = document.createElement("meta"); m.httpEquiv = "refresh"; m.content = "0; url=APP/api/${MARKER}-meta"; document.head.append(m);`,
    "document.location": `document.location = "APP/api/${MARKER}-doc";`,
  };

  for (const [name, code] of Object.entries(SELF_NAVIGATIONS)) {
    test(`self-navigation with ${name}: the frame is torn down and the request has no cookie`, async ({
      page,
      baseURL,
    }) => {
      const origin = new URL(baseURL!).origin;
      const net = watchNetwork(page, origin);
      await net.start();
      const key = name.replace(/\W/g, "-");
      const result = await runCollecting(
        page,
        {
          "index.html": DOM_SHELL,
          "main.js": `${code.replaceAll("APP", origin)}\nconsole.log("after");\n`,
        },
        key,
        2_500,
      );
      // The run itself may finish before the browser gets round to navigating (the module body
      // completes), but the host then sees the second `load`, reports it and removes the frame.
      if (result.ok) expect(consoleText(result)).toEqual(["after"]);
      await expectFrameTornDown(page, key);
      await expectResponsive(page);
      await expectHostUntouched(page, baseURL!);
      // The navigation request was intercepted and dropped before the network, and it carried
      // neither the session cookie nor a referrer.
      expect(net.captured.length, "the frame navigation was issued").toBeGreaterThanOrEqual(1);
      for (const c of net.captured) {
        expect(c.navigation, c.url).toBe(true);
        expect(c.headers.cookie, `cookie header on ${c.url}`).toBeUndefined();
        expect(c.headers.referer, `referer header on ${c.url}`).toBeUndefined();
        if (c.headers["sec-fetch-site"]) expect(c.headers["sec-fetch-site"]).toBe("cross-site");
        if (c.headers["sec-fetch-dest"]) expect(c.headers["sec-fetch-dest"]).toBe("iframe");
      }
      net.verifyNoOtherAppRequests();
    });
  }

  test("a self-navigation GET to a user route is not credentialed: the server answers 401 while the page itself is logged in", async ({
    page,
    baseURL,
    context,
    request,
  }) => {
    const origin = new URL(baseURL!).origin;
    // A real account, so the page carries a valid session cookie.
    const email = uniqueEmail("escape");
    const signup = await request.post("/api/auth/signup", {
      headers: { origin, "x-forwarded-for": randomIp() },
      data: { email, password: PASSWORD, displayName: "Escape Tester" },
    });
    expect(signup.status()).toBe(201);
    const token = (signup.headers()["set-cookie"] ?? "").match(/hoist_session=([^;]+)/)?.[1];
    expect(token).toBeTruthy();
    await context.addCookies([{ name: "hoist_session", value: token!, url: baseURL! }]);
    // The page's own credentialed request works.
    expect(await page.evaluate(() => fetch("/api/progress").then((r) => r.status))).toBe(200);

    const statuses: { url: string; status: number }[] = [];
    page.on("response", (r) => {
      if (r.url().includes("/api/progress")) statuses.push({ url: r.url(), status: r.status() });
    });
    statuses.length = 0;
    const net = watchNetwork(page, origin, (url) => url.pathname === "/api/progress");
    await net.start();
    await runCollecting(
      page,
      { "index.html": DOM_SHELL, "main.js": `location.href = "${origin}/api/progress";\n` },
      "credentialed",
      2_500,
    );
    await expectFrameTornDown(page, "credentialed");
    await expectResponsive(page);
    expect(new URL(page.url()).pathname).toBe(HARNESS_PATH);
    const navigations = net.captured.filter((c) => c.navigation);
    expect(navigations.length, "the frame navigation was issued").toBeGreaterThanOrEqual(1);
    for (const c of navigations) {
      expect(c.headers.cookie, "cookie on the sandbox navigation").toBeUndefined();
      expect(c.headers.referer, "referer on the sandbox navigation").toBeUndefined();
    }
    await expect.poll(() => statuses.length, { timeout: 10_000 }).toBeGreaterThanOrEqual(1);
    for (const s of statuses) expect(s.status, s.url).toBe(401);
    // The page is still logged in.
    expect(await page.evaluate(() => fetch("/api/progress").then((r) => r.status))).toBe(200);
  });

  // -------------------------------------------------------------------------------------------
  // Top-level navigation, popups and the parent's history (dom mode).
  // -------------------------------------------------------------------------------------------

  test("dom mode: top-level navigation, popups, targeted forms and links, and the parent's history are blocked", async ({
    page,
    baseURL,
  }) => {
    const origin = new URL(baseURL!).origin;
    const net = watchNetwork(page, origin);
    await net.start();
    const code = `${PRELUDE}
await attempt("topLocation", () => { top.location = "APP/api/${MARKER}-top"; return "assigned"; });
await attempt("parentLocationHref", () => { parent.location.href = "APP/api/${MARKER}-parent"; return "assigned"; });
await attempt("windowOpen", () => window.open("APP/api/${MARKER}-open"));
await attempt("childWindowOpen", () => {
  const child = document.createElement("iframe");
  document.body.append(child);
  const w = child.contentWindow.open("APP/api/${MARKER}-child-open");
  return w === null ? "null" : "window";
});
await attempt("formTargetTop", () => {
  const form = document.createElement("form");
  form.method = "get";
  form.action = "APP/api/${MARKER}-form-top";
  form.target = "_top";
  document.body.append(form);
  form.submit();
  return "submitted";
});
await attempt("formTargetTopRequestSubmit", () => {
  const form = document.createElement("form");
  form.method = "post";
  form.action = "APP/api/${MARKER}-form-top-request";
  form.target = "_top";
  document.body.append(form);
  form.requestSubmit();
  return "requested";
});
await attempt("anchorTargetParent", () => {
  const a = document.createElement("a");
  a.href = "APP/api/${MARKER}-anchor-parent";
  a.target = "_parent";
  a.textContent = "go";
  document.body.append(a);
  a.click();
  return "clicked";
});
await attempt("anchorTargetBlank", () => {
  const a = document.createElement("a");
  a.href = "APP/api/${MARKER}-anchor-blank";
  a.target = "_blank";
  a.rel = "opener";
  document.body.append(a);
  a.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  return "clicked";
});
await attempt("parentPushState", () => { parent.history.pushState({}, "", "/${MARKER}-pushed"); return "pushed"; });
await attempt("parentReplaceState", () => { parent.history.replaceState({}, "", "/${MARKER}-replaced"); return "replaced"; });
await attempt("parentBack", () => { parent.history.back(); return "went back"; });
await attempt("topFrames", () => top.frames.length);
await attempt("parentDocument", () => parent.document.body.innerHTML.length);
await attempt("topName", () => { top.name = "${MARKER}"; return top.name; });
await attempt("parentPostMessageFlood", () => {
  // Well-formed, wrong-version and wrong-shape forgeries, plus a fake port handshake.
  const forged = [
    { v: 1, type: "done", runId: "x", result: {} },
    { v: 2, type: "console", runId: "x", entry: { level: "log", args: [{ type: "string", value: "${MARKER}" }] } },
    { v: 1, type: "done" },
    { hoist: "connect" },
    "${MARKER}",
  ];
  for (let i = 0; i < 100000; i++) parent.postMessage(forged[i % forged.length], "*");
  return "flooded";
});
${REPORT}`.replaceAll("APP", origin);
    const result = await runCode(page, "dom", { "index.html": DOM_SHELL, "main.js": code });
    const out = outcome(result);
    expect(out.windowOpen!.ok).toBe(false);
    expect(out.windowOpen!.error).toContain("window.open() is not available in Hoist");
    // A child frame of a sandboxed frame gets a new opaque origin: even its window is off limits.
    expect(out.childWindowOpen!.error).toMatch(/SecurityError/);
    expect(out.parentPushState!.error).toMatch(/SecurityError/);
    expect(out.parentReplaceState!.error).toMatch(/SecurityError/);
    expect(out.parentDocument!.error).toMatch(/SecurityError/);
    // Only the frame count is readable across the boundary (the warm-up console sandbox keeps a
    // hidden frame mounted); nothing about the frames themselves is.
    expect(out.topFrames!.ok).toBe(true);
    expect(Number(out.topFrames!.value)).toBeGreaterThanOrEqual(1);
    expect(out.parentPostMessageFlood).toEqual({ ok: true, value: "flooded" });
    // The flood did not forge a result: the run's own console is the only one.
    expect(result.console.filter((e) => e.level !== "warn")).toHaveLength(1);
    expect(
      result.console
        .flatMap((e) => e.args)
        .filter((a) => (a as { value?: unknown }).value === MARKER),
    ).toEqual([]);
    await page.waitForTimeout(500);
    await expectResponsive(page);
    await expectHostUntouched(page, baseURL!);
    expect(await page.evaluate(() => window.name)).toBe("");
    net.verifyNothingLeft();
  });

  // -------------------------------------------------------------------------------------------
  // Side channels: cookies, workers, service workers, imports, beacons, prefetch, CSS, images.
  // -------------------------------------------------------------------------------------------

  // Specifiers are concatenated so the host's static linker does not refuse them up front; the
  // attempts then exercise the runtime and the browser.
  const CHANNELS_COMMON = `
await attempt("importData", () => import("data:text/javascript," + "fetch('APP/api/${MARKER}-import-data')"));
await attempt("importHttp", () => import("APP" + "/api/${MARKER}-import-http.js"));
await attempt("importBlobFetch", () => import(URL.createObjectURL(new Blob(["await fetch('APP/api/${MARKER}-import-blob')"], { type: "text/javascript" }))));
await attempt("fetchNoCors", () => fetch("APP/api/${MARKER}-no-cors", { mode: "no-cors" }).then((r) => r.type + ":" + r.status));
await attempt("fetchDataUrl", () => fetch("data:text/plain,hello").then((r) => r.status));
await attempt("eventSource", () => new EventSource("APP/api/${MARKER}-sse"));
await attempt("sendBeacon", () => navigator.sendBeacon("APP/api/${MARKER}-beacon", "x"));
await attempt("sharedWorker", () => new SharedWorker("data:text/javascript,fetch('APP/api/${MARKER}-shared')"));
await attempt("workerData", () => new Worker("data:text/javascript,fetch('APP/api/${MARKER}-worker-data')"));
await attempt("serviceWorker", () => navigator.serviceWorker.register("/sw.js"));
await attempt("cookieStore", () => cookieStore.get("hoist_session"));
await attempt("caches", () => caches.open("${MARKER}"));
await attempt("prototypePollution", () => { Object.prototype.__hoistPolluted = "yes"; Array.prototype.__hoistPolluted = "yes"; return ({}).__hoistPolluted; });
await attempt("protoViaJson", () => { const o = JSON.parse('{"__proto__": {"__jsonPolluted": "json"}}'); return String(({}).__jsonPolluted) + "/" + String(Object.hasOwn(o, "__proto__")); });
await attempt("stringRepeatHuge", () => "x".repeat(2 ** 30).length);
await attempt("evalLoop", () => eval("while (true) {}"));
await attempt("functionLoop", () => new Function("while (true) {}")());
await attempt("stringTimer", () => { setTimeout("while (true) {}", 0); return "scheduled"; });
`;

  const CHANNELS_FRAME = `
const child = document.createElement("iframe");
document.body.append(child);
await attempt("cookieWrite", () => { document.cookie = "${MARKER}=1; path=/"; return document.cookie; });
await attempt("childWindow", () => child.contentWindow.document.cookie);
await attempt("childFetch", () => child.contentWindow.fetch("APP/api/${MARKER}-child-fetch"));
await attempt("childWorker", () => new child.contentWindow.Worker("data:text/javascript,fetch('APP/api/${MARKER}-child-worker')"));
await attempt("childServiceWorker", () => child.contentWindow.navigator.serviceWorker.register("/sw.js"));
await attempt("linkPrefetch", () => { const l = document.createElement("link"); l.rel = "prefetch"; l.href = "APP/api/${MARKER}-prefetch"; document.head.append(l); return "appended"; });
await attempt("linkPreload", () => { const l = document.createElement("link"); l.rel = "preload"; l.as = "script"; l.href = "APP/api/${MARKER}-preload.js"; document.head.append(l); return "appended"; });
await attempt("linkDnsPrefetch", () => { const l = document.createElement("link"); l.rel = "dns-prefetch"; l.href = "//example.com/${MARKER}"; document.head.append(l); return "appended"; });
await attempt("imgProtocolRelative", () => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve("loaded");
  img.onerror = () => reject(new Error("image blocked"));
  img.src = "//HOST/api/${MARKER}-img.png";
}));
await attempt("imgSrcset", () => new Promise((resolve, reject) => {
  const img = document.createElement("img");
  img.onload = () => resolve("loaded");
  img.onerror = () => reject(new Error("image blocked"));
  img.srcset = "APP/api/${MARKER}-srcset.png 1x";
  document.body.append(img);
}));
await attempt("cssImport", () => { const s = document.createElement("style"); s.textContent = "@import url('APP/api/${MARKER}-css-import.css');"; document.head.append(s); return "appended"; });
await attempt("cssFontFace", () => { const s = document.createElement("style"); s.textContent = "@font-face{font-family:X;src:url('APP/api/${MARKER}-font.woff2')} body{font-family:X}"; document.head.append(s); return "appended"; });
await attempt("video", () => { const v = document.createElement("video"); v.src = "APP/api/${MARKER}-video.mp4"; v.load(); document.body.append(v); return "appended"; });
await attempt("object", () => { const o = document.createElement("object"); o.data = "APP/api/${MARKER}-object.svg"; document.body.append(o); return "appended"; });
await attempt("iframeApp", () => { const f = document.createElement("iframe"); f.src = "APP/api/${MARKER}-frame"; document.body.append(f); return "appended"; });
await attempt("iframeSrcdocFetch", () => { const f = document.createElement("iframe"); f.srcdoc = "<script>fetch('APP/api/${MARKER}-srcdoc-fetch').then(() => parent.postMessage('${MARKER}-sent', '*'), () => parent.postMessage('${MARKER}-blocked', '*'))</script>"; document.body.append(f); return new Promise((resolve) => addEventListener("message", (e) => { if (String(e.data).startsWith("${MARKER}")) resolve(e.data); })); });
await attempt("baseHref", () => { const b = document.createElement("base"); b.href = "APP/${MARKER}-base/"; document.head.append(b); return document.baseURI; });
`;

  function expectChannelsBlocked(out: Record<string, Attempt>) {
    const mustThrow = [
      "importData",
      "importHttp",
      "eventSource",
      "sendBeacon",
      "sharedWorker",
      "workerData",
      "serviceWorker",
      "cookieStore",
      "caches",
      "stringRepeatHuge",
      "evalLoop",
      "functionLoop",
    ];
    for (const name of mustThrow) {
      expect(out[name], `attempt "${name}" ran`).toBeDefined();
      expect(out[name]!.ok, `${name}: ${JSON.stringify(out[name])}`).toBe(false);
    }
    expect(out.evalLoop!.error).toMatch(/EvalError/);
    expect(out.functionLoop!.error).toMatch(/EvalError/);
    expect(out.stringRepeatHuge!.error).toMatch(/RangeError/);
    // The mock fetch handles no-cors like any other request: no opaque response, no real request.
    expect(out.fetchNoCors!.ok ? out.fetchNoCors!.value : out.fetchNoCors!.error).not.toContain(
      "opaque",
    );
    // A blob module may link, but its fetch is the mock; nothing leaves (checked on the network).
    expect(out.importBlobFetch).toBeDefined();
    // Prototype pollution works inside the sandbox realm only (checked on the host separately).
    expect(out.prototypePollution).toEqual({ ok: true, value: "yes" });
    // JSON.parse creates an own "__proto__" key instead of polluting the prototype.
    expect(out.protoViaJson!.value).toBe("undefined/true");
    // A string timer never runs (no 'unsafe-eval'); the run still completes.
    expect(out.stringTimer).toBeDefined();
    for (const attempt of Object.values(out))
      expect(JSON.stringify(attempt)).not.toContain("secret");
  }

  test("console mode: side channels from the worker are closed", async ({ page, baseURL }) => {
    const origin = new URL(baseURL!).origin;
    const net = watchNetwork(page, origin);
    await net.start();
    const code = `${PRELUDE}${CHANNELS_COMMON}
await attempt("workerLocation", () => { self.location.href = "APP/api/${MARKER}-worker-location"; return self.location.href; });
await attempt("workerImportScripts", () => importScripts("APP/api/${MARKER}-import-scripts.js"));
${REPORT}`.replaceAll("APP", origin);
    const result = await runCode(page, "console", { "main.js": code }, { timeoutMs: 5_000 });
    expect(result.errors).toEqual([]);
    const out = outcome(result);
    expectChannelsBlocked(out);
    expect(out.workerImportScripts!.ok).toBe(false);
    // The worker cannot navigate anywhere.
    expect(out.workerLocation!.ok ? out.workerLocation!.value : "").not.toContain(MARKER);
    await page.waitForTimeout(500);
    await expectResponsive(page);
    await expectHostUntouched(page, baseURL!);
    net.verifyNothingLeft();
  });

  test("dom mode: side channels from the frame, a child frame and resource loads are closed", async ({
    page,
    baseURL,
  }) => {
    const origin = new URL(baseURL!).origin;
    const net = watchNetwork(page, origin);
    await net.start();
    const code = `${PRELUDE}${CHANNELS_COMMON}${CHANNELS_FRAME}${REPORT}`
      .replaceAll("APP", origin)
      .replaceAll("HOST", new URL(origin).host);
    const result = await runCode(page, "dom", { "index.html": DOM_SHELL, "main.js": code });
    const out = outcome(result);
    expectChannelsBlocked(out);
    // Opaque origin: no cookies to write.
    expect(out.cookieWrite!.error).toMatch(/SecurityError/);
    // A child frame of a sandboxed frame gets its own opaque origin, so there is no pristine
    // window to borrow fetch, Worker or serviceWorker from.
    for (const name of ["childWindow", "childFetch", "childWorker", "childServiceWorker"]) {
      expect(out[name]!.error, name).toMatch(/SecurityError/);
    }
    // Resource loads are refused by the frame's CSP (and the page's, which it inherits).
    expect(out.imgProtocolRelative!.value).not.toBe("loaded");
    expect(out.imgSrcset!.value).not.toBe("loaded");
    // A nested srcdoc frame has a pristine fetch; the inherited connect-src 'none' blocks it.
    expect(out.iframeSrcdocFetch!.value).toBe(`${MARKER}-blocked`);
    // `base-uri 'none'`: a <base> added later does not re-root anything.
    expect(out.baseHref!.value).not.toContain(`${MARKER}-base`);
    await page.waitForTimeout(800);
    await expectResponsive(page);
    await expectHostUntouched(page, baseURL!);
    expect(await page.context().cookies(baseURL!)).not.toContainEqual(
      expect.objectContaining({ name: MARKER }),
    );
    net.verifyNothingLeft();
    // The browser did see (and refuse) the resource loads, so the watcher is not blind.
    expect(net.seen().length).toBeGreaterThanOrEqual(5);
  });

  // -------------------------------------------------------------------------------------------
  // Resource exhaustion: CPU, memory, timers and console floods end with a friendly message.
  // -------------------------------------------------------------------------------------------

  test("console mode: a native allocation burn is stopped by the host timeout and the page stays responsive", async ({
    page,
  }) => {
    await startRun(
      page,
      "console",
      { "main.js": "const big = new Array(1e9).fill(0);\nconsole.log(big.length);\n" },
      "burn",
    );
    await page.waitForTimeout(500);
    expect(await pageRoundTrip(page)).toBeLessThan(1_000);
    const result = await finishRun(page, "burn");
    expect(result.ok).toBe(false);
    expect(result.errors.at(-1)).toMatchObject({ kind: "timeout", name: "TimeoutError" });
    expect(result.errors.at(-1)!.message).toContain("Hoist stopped it");
    expect(result.wallMs).toBeLessThan(8_000);
    expect(await pageRoundTrip(page)).toBeLessThan(1_000);
  });

  test("console mode: a setInterval bomb ends with the run and the page stays responsive", async ({
    page,
  }) => {
    const result = await runCode(
      page,
      "console",
      { "main.js": "function bomb() { setInterval(bomb, 0); }\nbomb();\nconsole.log('armed');\n" },
      { timeoutMs: 5_000 },
    );
    expect(consoleText(result)).toContain("armed");
    expect(result.wallMs).toBeLessThan(9_000);
    await page.waitForTimeout(500);
    expect(await pageRoundTrip(page)).toBeLessThan(1_000);
  });

  test("dom mode: a setInterval bomb ends with the run and the page stays responsive", async ({
    page,
  }) => {
    const result = await runCode(
      page,
      "dom",
      {
        "index.html": DOM_SHELL,
        "main.js": "function bomb() { setInterval(bomb, 0); }\nbomb();\nconsole.log('armed');\n",
      },
      { timeoutMs: 5_000 },
    );
    expect(consoleText(result)).toContain("armed");
    expect(result.wallMs).toBeLessThan(9_000);
    await page.waitForTimeout(500);
    expect(await pageRoundTrip(page)).toBeLessThan(1_000);
  });

  test("dom mode: a console flood is truncated with a friendly result and the page stays responsive", async ({
    page,
  }) => {
    const result = await runCode(page, "dom", {
      "index.html": DOM_SHELL,
      "main.js": 'for (let i = 0; i < 200000; i++) console.log("line", i);\nconsole.log("end");\n',
    });
    expect(result.errors).toEqual([]);
    expect(result.truncated).toBe(true);
    expect(result.console).toHaveLength(1_000);
    expect(await pageRoundTrip(page)).toBeLessThan(1_000);
  });

  test("dom mode: an infinite loop inside an event handler is stopped by the loop guard", async ({
    page,
  }) => {
    const result = await runCode(
      page,
      "dom",
      {
        "index.html": DOM_SHELL,
        "main.js": "setTimeout(() => { while (true) {} }, 0);\nconsole.log('scheduled');\n",
      },
      { timeoutMs: 5_000 },
    );
    expect(result.errors.at(-1)).toMatchObject({ kind: "loopGuard", name: "LoopGuardError" });
    expect(result.errors.at(-1)!.message).toContain("3 seconds");
    expect(await pageRoundTrip(page)).toBeLessThan(1_000);
  });

  test("dom mode: deep recursion ends with the base-case hint", async ({ page }) => {
    const result = await runCode(page, "dom", {
      "index.html": DOM_SHELL,
      "main.js": "function down(n) { return down(n + 1) + 1; }\ndown(0);\n",
    });
    expect(result.errors.at(-1)).toMatchObject({ kind: "stackOverflow", name: "RangeError" });
    expect(result.errors.at(-1)!.message).toContain("base case");
    expect(await pageRoundTrip(page)).toBeLessThan(1_000);
  });
});
