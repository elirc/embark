/**
 * Shared helpers for the milestone 12 accessibility and mobile sweeps: every route in SPEC 5.1
 * with a real slug, how to wait for each one's client parts, axe wrappers, and a certificate
 * fixture (an account that completed the first track, issued through the real sync route).
 */
import AxeBuilder from "@axe-core/playwright";
import { expect as baseExpect, type APIRequestContext, type Page } from "@playwright/test";
import firstSteps from "@/content/tracks/first-steps/track";
import { PASSWORD, randomIp, uniqueEmail } from "./auth-helpers";
import { activateLandingEditor } from "./workspace-helpers";

/**
 * Assertions wait a minute by default: the shared dev server answers slowly while other suites
 * run, and a 5 s default turned slow hydration into failures.
 */
export const expect = baseExpect.configure({ timeout: 60_000 });

/** Per-spec `test.use` options for the same reason (clicks wait for hydrated, enabled targets). */
export const SLOW_SERVER = { actionTimeout: 120_000, navigationTimeout: 300_000 } as const;

/** One URL per route in SPEC 5.1 (dynamic segments use real slugs). */
export const ROUTES = [
  "/",
  "/learn",
  "/tracks/first-steps",
  "/lessons/first-steps/printing",
  "/projects",
  "/projects/constellation-map",
  "/projects/constellation-map/build",
  "/challenges",
  "/challenges/shout",
  "/playground",
  "/review",
  "/reference",
  "/reference/template-literal",
  "/reference/first-steps",
  "/dashboard",
  "/login",
  "/signup",
  "/settings",
  "/pricing",
  "/privacy",
  "/terms",
  // Not in SPEC 5.1: the service worker's offline fallback (milestone 12).
  "/offline",
] as const;

export type Route = (typeof ROUTES)[number] | `/certificates/${string}`;

/**
 * The shared dev server compiles routes on first visit and is slow under load (30-90 s first
 * renders while other suites run), so navigation waits for the HTML only and every wait is long.
 */
export const LONG = { timeout: 300_000 };

/** Navigate without waiting for every chunk's `load` (settle() waits for what matters). */
export async function visit(page: Page, route: string) {
  return page.goto(route, { waitUntil: "domcontentloaded", timeout: 300_000 });
}

/**
 * Open a route and wait until it has settled, reloading when it does not hydrate in time. Under
 * load the dev server sometimes recompiles while a page is loading (another suite or a content
 * edit) and the page keeps its server HTML but never hydrates, or the connection is reset; a
 * reload fixes that, waiting longer does not. Three attempts of 150 s each.
 */
export async function open(page: Page, route: string, attempts = 3) {
  for (let attempt = 1; ; attempt++) {
    try {
      // A reset or aborted navigation (the server restarting a worker) is retried as well.
      await visit(page, route);
      await settle(page, route, 150_000);
      return;
    } catch (error) {
      if (attempt >= attempts) throw error;
      console.log(`[reload] ${route} had not settled after attempt ${attempt}; reloading`);
    }
  }
}

/** workspace-helpers.openWorkspace with the long waits and reloads of these suites. */
export async function openWorkspaceSlow(page: Page, slug: string) {
  await open(page, `/projects/${slug}/build`);
}

/** workspace-helpers.openLesson with the long waits and reloads of these suites. */
export async function openLessonSlow(page: Page, url: string) {
  await open(page, url);
}

/**
 * Wait until every lazily loaded CodeMirror editor on the page has mounted (no skeleton left,
 * at least one editable content element in the DOM). Use this rather than `window.__hoistEditor` where the
 * editor is an example: ExampleRunner does not register the dev test hook, only exercise,
 * workspace, challenge, playground and landing editors do.
 */
export async function editorsReady(page: Page, timeout = LONG.timeout) {
  // Attached, not visible: below 900 px the editor sits in the hidden Try or Code tab.
  await expect(page.locator(".cm-content").first()).toBeAttached({ timeout });
  await expect(page.getByTestId("editor-skeleton")).toHaveCount(0, { timeout });
}

/** Wait until a route's client parts are ready (editor, progress, preview, index). */
export async function settle(page: Page, route: string, timeout = LONG.timeout) {
  const long = { timeout };
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible(long);
  if (route === "/") {
    await activateLandingEditor(page); // static until a visitor shows up
    await expect(page.getByTestId("try-it").getByTestId("canvas-description")).toContainText(
      "Pen drew",
      long,
    );
  } else if (route === "/learn") {
    await expect(page.getByTestId("skill-map")).toHaveAttribute("data-loaded", "true", long);
  } else if (route.startsWith("/tracks/")) {
    await expect(page.getByTestId("track-continue")).toHaveAttribute("data-loaded", "true", long);
  } else if (route.startsWith("/lessons/")) {
    await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-loaded", "true", long);
    // The first section is an example (no dev test hook): wait for its editor itself.
    await editorsReady(page, timeout);
  } else if (route === "/projects") {
    await expect(page.getByTestId("catalogue")).toHaveAttribute("data-loaded", "true", long);
  } else if (route.endsWith("/build")) {
    await expect(page.getByTestId("workspace")).toHaveAttribute("data-ready", "true", long);
    await page.waitForFunction(() => !!window.__hoistEditor, null, long);
    await expect(page.getByTestId("result-pane").getByTestId("canvas-description")).toContainText(
      /drew|empty/,
      long,
    );
  } else if (route.startsWith("/projects/")) {
    await expect(page.getByTestId("step-list")).toHaveAttribute("data-loaded", "true", long);
    await expect(page.getByTestId("project-preview")).toHaveAttribute("data-status", "done", long);
  } else if (route === "/challenges") {
    await expect(page.getByTestId("challenge-list")).toBeVisible(long);
    await expect(page.getByTestId("daily-challenge")).toBeVisible(long);
  } else if (route.startsWith("/challenges/")) {
    await expect(page.getByTestId("challenge-solver")).toHaveAttribute("data-ready", "true", long);
    await page.waitForFunction(() => !!window.__hoistEditor, null, long);
  } else if (route === "/playground") {
    await expect(page.getByTestId("playground")).toHaveAttribute("data-ready", "true", long);
    await page.waitForFunction(() => !!window.__hoistEditor, null, long);
  } else if (route === "/review") {
    await expect(page.getByTestId("review-loading")).toBeHidden(long);
  } else if (route === "/reference") {
    await expect(page.getByTestId("glossary-groups")).toBeVisible(long);
  } else if (route === "/dashboard") {
    await expect(page.getByTestId("dashboard")).toHaveAttribute("data-ready", "true", long);
  } else if (route === "/login" || route === "/signup") {
    await expect(page.getByTestId("auth-form")).toHaveAttribute("data-hydrated", "true", long);
  } else if (route === "/settings") {
    await expect(page.getByTestId("settings")).not.toHaveAttribute("data-auth", "loading", long);
  } else if (route.startsWith("/certificates/")) {
    await expect(page.getByTestId("certificate")).toBeVisible(long);
  }
  // The header's search button hydrates last on most pages.
  await expect(page.getByTestId("search-button")).toHaveAttribute("data-hydrated", "true", long);
}

export interface AxeFinding {
  id: string;
  impact: string;
  help: string;
  targets: string[];
}

/**
 * Wait (up to 10 s) until no finite CSS transition or animation is running. axe samples colours
 * once: a button still fading between its hover and rest colours (150 ms) or a theme change in
 * flight reads as an intermediate colour and fails contrast at random under load. Infinite
 * animations (a loading pulse) are ignored here; settle() waits for the content they stand for.
 */
export async function animationsSettled(page: Page) {
  await page
    .waitForFunction(
      () =>
        document.getAnimations().every((a) => {
          if (a.playState !== "running" && !a.pending) return true;
          const t = a.effect?.getComputedTiming();
          return t?.iterations === Infinity || t?.endTime === Infinity;
        }),
      null,
      { timeout: 10_000, polling: 100 },
    )
    .catch(() => undefined);
}

/** Every axe violation on the page (learner previews are sandboxed frames: axe checks the app). */
export async function axeViolations(page: Page): Promise<AxeFinding[]> {
  await animationsSettled(page);
  const results = await new AxeBuilder({ page }).exclude("iframe").analyze();
  return results.violations.map((v) => ({
    id: v.id,
    impact: v.impact ?? "unknown",
    help: v.help,
    targets: v.nodes.map((n) => n.target.join(" ")),
  }));
}

export const formatFinding = (v: AxeFinding) =>
  `${v.impact} ${v.id}: ${v.help} (${v.targets.join(", ")})`;

/** Serious and critical violations, formatted (the list a test expects to be empty). */
export async function serious(page: Page): Promise<string[]> {
  return (await axeViolations(page))
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map(formatFinding);
}

/** Set the theme before the app's head script runs. */
export async function useTheme(page: Page, theme: "light" | "dark") {
  await page.addInitScript((t) => {
    try {
      localStorage.setItem("hoist-theme", t);
    } catch {
      // sandboxed frames have no storage
    }
  }, theme);
}

/** `scrollWidth - innerWidth` of the document: 0 or less means nothing scrolls sideways. */
export async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
}

/** Elements wider than the viewport (for a useful failure message). */
export async function overflowingElements(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const width = window.innerWidth;
    const out: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>("body *")) {
      if (el.closest("iframe")) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0) continue;
      if (rect.right > width + 1 || rect.left < -1) {
        const style = getComputedStyle(el);
        if (style.position === "fixed" || style.visibility === "hidden") continue;
        if (el.closest(".sr-only")) continue;
        out.push(
          `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}${
            el.dataset.testid ? `[data-testid=${el.dataset.testid}]` : ""
          } ${Math.round(rect.left)}..${Math.round(rect.right)}`,
        );
      }
    }
    return out.slice(0, 12);
  });
}

/**
 * Create an account that has completed the first track and return the id of the certificate
 * the sync route issued for it (the same events shape as certificates-issue.spec.ts). The
 * request context keeps the session cookie; the certificate page itself is public.
 */
export async function createCertificate(request: APIRequestContext): Promise<string> {
  const origin = process.env.PLAYWRIGHT_BASE_URL ?? `http://localhost:${process.env.PORT ?? 3000}`;
  const headers = { origin, "x-forwarded-for": randomIp() };
  const slow = { headers, timeout: 180_000 };
  const signup = await request.post("/api/auth/signup", {
    ...slow,
    data: { email: uniqueEmail("a11y-cert"), password: PASSWORD, displayName: "Ada Lovelace" },
  });
  expect(signup.status(), await signup.text()).toBe(201);
  const now = Date.now();
  const completion = (itemType: "lesson" | "project", itemId: string, i: number) => ({
    id: `a11y-${now}-${itemType}-${i}`,
    type: "completion",
    completion: {
      itemType,
      itemId,
      xp: itemType === "lesson" ? 50 : 200,
      solutionRevealed: false,
      completedAt: now,
    },
  });
  const events = [
    ...firstSteps.lessons.map((slug, i) => completion("lesson", `first-steps/${slug}`, i)),
    ...firstSteps.projects.map((slug, i) => completion("project", slug, i)),
  ];
  const sync = await request.post("/api/progress/sync", { ...slow, data: { events } });
  expect(sync.status(), await sync.text()).toBe(200);
  const body = (await sync.json()) as { certificates?: { id: string }[] };
  const id = body.certificates?.[0]?.id;
  expect(id, "the sync route issues a certificate for the completed track").toBeTruthy();
  return id!;
}
