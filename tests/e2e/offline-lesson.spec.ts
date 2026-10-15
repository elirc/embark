/**
 * Milestone 12 offline (SPEC 5.18; SPEC 10 "A lesson already opened still runs with the network
 * disconnected"):
 *
 * (a) a guest opens the sample lesson, the service worker takes over and caches it; with the
 *     network off the lesson reloads, shows the offline banner and runs its example (the sandbox
 *     runtime comes from the cache, and the sandbox frame is never a client of the worker); a
 *     never-visited route lands on /offline, and "Try again" recovers once the connection is back;
 * (b) a signed-in learner completes a section offline; the change waits in the IndexedDB sync
 *     queue and reaches the account once the connection returns.
 *
 * The worker is opt-in in development (`NEXT_PUBLIC_ENABLE_SW=1` for the whole dev server, or
 * `localStorage["hoist:sw"] = "1"` per browser; see lib/offline/register.ts). This spec uses the
 * localStorage opt-in, set before any page script runs, so it works against a reused dev server
 * and the worker never touches the other end-to-end suites (each test has its own context).
 *
 * Production vs development: the full journey needs a production server
 * (`PLAYWRIGHT_BASE_URL=http://localhost:3100` after `next build && next start -p 3100`). Under
 * `next dev` a page served from the cache with the network off renders its HTML but never
 * hydrates (Next's development client does not boot without its dev server: no request fails
 * and no error is thrown), so against a dev server (a) checks registration, caching, the cached
 * lesson HTML and the /offline redirect and leaves out the steps that need hydration, and (b)
 * drops the network under the lesson already loaded online (no offline reload) and checks the
 * same queue-then-sync behaviour. Nothing is skipped in either mode.
 *
 * Timeouts are generous: a development server compiles each route on first use, and a busy one
 * can take minutes per page.
 */
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { DEV_OPT_IN_KEY } from "@/lib/offline/register";
import { isolate, PASSWORD, uniqueEmail } from "./auth-helpers";
import { sampleLesson, sectionHeading } from "./workspace-helpers";

test.describe.configure({ timeout: 900_000 });

const PAGE_TIMEOUT = 300_000;

/** `next dev` (its CSP carries `'unsafe-eval'`; see next.config.ts), unless overridden. */
async function isDevServer(request: APIRequestContext): Promise<boolean> {
  if (process.env.HOIST_E2E_PRODUCTION) return false;
  const response = await request.get("/sw.js", { timeout: PAGE_TIMEOUT });
  return (response.headers()["content-security-policy"] ?? "").includes("'unsafe-eval'");
}

async function enableWorker(page: Page) {
  page.setDefaultNavigationTimeout(PAGE_TIMEOUT);
  await page.addInitScript((key) => {
    try {
      window.localStorage.setItem(key, "1");
    } catch {
      // Storage unavailable: the worker will not register and the test fails visibly.
    }
  }, DEV_OPT_IN_KEY);
}

async function waitForLesson(page: Page, timeout = PAGE_TIMEOUT) {
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-loaded", "true", {
    timeout,
  });
}

/**
 * The worker controls the page and holds the lesson, the sandbox runtime and the offline page.
 * (`expect.poll`, not `waitForFunction`: the latter takes an async predicate's pending promise
 * as a truthy result.)
 */
async function waitForOfflineReady(page: Page, pathname: string) {
  await expect
    .poll(
      () =>
        page.evaluate(async (path) => {
          if (!navigator.serviceWorker.controller) return "no controller";
          const [lesson, runtime, offline] = await Promise.all([
            caches.match(path, { ignoreSearch: true }),
            caches.match("/sandbox/runtime.js"),
            caches.match("/offline", { ignoreSearch: true }),
          ]);
          return `${lesson ? "page" : "-"} ${runtime ? "runtime" : "-"} ${offline ? "offline" : "-"}`;
        }, pathname),
      { timeout: 600_000, intervals: [2000] },
    )
    .toBe("page runtime offline");
}

/** Run the first section's example and check its console output. */
async function runExample(page: Page, expected: string) {
  await page.getByRole("button", { name: "Run", exact: true }).click();
  // Generous: on a busy development server the first run also fetches the sandbox runtime.
  await expect(page.getByTestId("console-output")).toContainText(expected, { timeout: 180_000 });
}

/**
 * The sandbox frame (srcdoc, opaque origin) is never a client of the worker: reading
 * `navigator.serviceWorker` there is either refused or reports no controller.
 */
async function expectSandboxUncontrolled(page: Page) {
  const frames = page.frames().filter((frame) => frame !== page.mainFrame());
  expect(frames.length).toBeGreaterThan(0);
  for (const frame of frames) {
    const state = await frame.evaluate(() => {
      try {
        return navigator.serviceWorker?.controller ? "controlled" : "uncontrolled";
      } catch {
        return "refused";
      }
    });
    expect(state).not.toBe("controlled");
  }
}

function expectedOutput(): string {
  const section = sampleLesson().sections[0]!;
  if (section.kind !== "explain" || !section.example) throw new Error("sample lesson changed");
  const match = /console\.log\("([^"]+)"\)/.exec(section.example.files["main.js"] ?? "");
  if (!match) throw new Error("sample example no longer prints a string");
  return match[1]!;
}

/** Events waiting in the sync queue (IndexedDB `hoist-sync` / `queue`); 0 when none. */
function queuedEvents(page: Page): Promise<number> {
  return page.evaluate(async () => {
    const databases = await indexedDB.databases();
    if (!databases.some((d) => d.name === "hoist-sync")) return 0;
    return new Promise<number>((resolve) => {
      const open = indexedDB.open("hoist-sync");
      open.onerror = () => resolve(-1);
      open.onsuccess = () => {
        const db = open.result;
        if (!db.objectStoreNames.contains("queue")) {
          db.close();
          resolve(0);
          return;
        }
        const count = db.transaction("queue").objectStore("queue").count();
        count.onsuccess = () => {
          db.close();
          resolve(count.result);
        };
        count.onerror = () => {
          db.close();
          resolve(-1);
        };
      };
    });
  });
}

test("a lesson already opened still runs with the network disconnected", async ({
  page,
  context,
  request,
}) => {
  const dev = await isDevServer(request);
  const lesson = sampleLesson();
  const path = `/lessons/${lesson.track}/${lesson.slug}`;
  const output = expectedOutput();
  await enableWorker(page);

  // "commit": on a saturated dev server the load event can lag minutes behind a usable page.
  await page.goto(path, { waitUntil: "commit" });
  await waitForLesson(page);
  await runExample(page, output);
  await waitForOfflineReady(page, path);

  // --- Network off: the lesson reloads from the cache and its example still runs ---------------
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(lesson.title);
  if (dev) {
    test.info().annotations.push({
      type: "dev server",
      description: "offline hydration, Run and the cached-pages list need a production server",
    });
  } else {
    await waitForLesson(page, 120_000);
    await expect(page.getByTestId("offline-banner")).toContainText("This lesson still works");
    await runExample(page, output);
    await expectSandboxUncontrolled(page);
  }

  // --- A page never visited on this device lands on /offline ----------------------------------
  await page.goto("/learn");
  await expect(page).toHaveURL(/\/offline\?from=%2Flearn$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("You're offline");
  if (!dev) {
    await expect(page.getByTestId("offline-cached-pages")).toContainText(
      lesson.slug.replace(/-/g, " "),
      { timeout: 60_000 },
    );
  }

  // --- Back online, "Try again" goes where the learner wanted ---------------------------------
  await context.setOffline(false);
  await page.getByRole("link", { name: "Try again" }).click();
  await expect(page).toHaveURL(/\/learn$/, { timeout: PAGE_TIMEOUT });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: PAGE_TIMEOUT });
});

test("progress made offline while signed in syncs when the connection returns", async ({
  browser,
  request,
}) => {
  const dev = await isDevServer(request);
  const lesson = sampleLesson();
  const path = `/lessons/${lesson.track}/${lesson.slug}`;
  const context = await browser.newContext();
  await isolate(context);
  const page = await context.newPage();
  // Development: no worker (a cached page cannot hydrate offline under `next dev`, see the top
  // of this file); the network drops under the already hydrated lesson instead.
  if (dev) page.setDefaultNavigationTimeout(PAGE_TIMEOUT);
  else await enableWorker(page);

  // Sign up (the shared helpers' 30 s waits are too short for a busy development server).
  await page.goto(`/signup?redirect=${encodeURIComponent(path)}`, { waitUntil: "commit" });
  await expect(page.getByTestId("auth-form")).toHaveAttribute("data-hydrated", "true", {
    timeout: PAGE_TIMEOUT,
  });
  await page.getByLabel("Display name").fill("Offline Learner");
  await page.getByLabel("Email").fill(uniqueEmail("offline"));
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(new RegExp(`${path}$`), { timeout: PAGE_TIMEOUT });
  await expect(page.getByTestId("user-menu")).toBeVisible({ timeout: PAGE_TIMEOUT });
  await waitForLesson(page);
  if (dev) {
    test.info().annotations.push({
      type: "dev server",
      description:
        "offline reload from the worker cache needs a production server; the section is completed offline on the page loaded online",
    });
    // Every chunk the next section needs (the editor) is loaded while still online.
    await expect(page.locator(".cm-content").first()).toBeAttached({ timeout: PAGE_TIMEOUT });
    await context.setOffline(true);
    await expect.poll(() => page.evaluate(() => navigator.onLine)).toBe(false);
  } else {
    await waitForOfflineReady(page, path);
    await context.setOffline(true);
    await page.reload();
    await waitForLesson(page, 120_000);
  }
  await expect(sectionHeading(page)).toContainText("Section 1 of");
  await page.getByTestId("continue").click();
  await expect(sectionHeading(page)).toContainText("Section 2 of");
  // The completion is queued: the server cannot be reached.
  await expect.poll(() => queuedEvents(page), { timeout: 30_000 }).toBeGreaterThan(0);

  await context.setOffline(false);
  // lib/progress/sync.ts flushes on `online` (and retries with backoff): the queue drains.
  await expect.poll(() => queuedEvents(page), { timeout: 180_000, intervals: [1000] }).toBe(0);
  const response = await page.request.get("/api/progress", { timeout: PAGE_TIMEOUT });
  expect(response.ok()).toBe(true);
  const body = (await response.json()) as { data: { completions: { itemId: string }[] } };
  expect(body.data.completions.some((c) => c.itemId.includes(lesson.slug))).toBe(true);

  await context.close();
});
