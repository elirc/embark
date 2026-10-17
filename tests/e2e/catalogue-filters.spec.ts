/**
 * `/projects` (SPEC 5.1): a card per project with track, time, step and task counts and concept
 * tags; client-side filters by track, concept and status with empty states. Also the project
 * overview's metadata and its Open Graph image route.
 */
import path from "node:path";
import { test } from "@playwright/test";
import { buildContent } from "@/lib/content/core";
import { registry } from "@/lib/content/registry.generated";
import { expect, open } from "./a11y-helpers";

test.describe.configure({ timeout: 180_000 });

/**
 * Expected counts come from the content itself (the modules the app loads), so the assertions
 * keep their meaning as projects are added.
 */
const { content } = buildContent(registry, path.join(process.cwd(), "content"));
const PROJECTS = content.projects;
const TOTAL = PROJECTS.length;
const SLICING = PROJECTS.filter((p) => p.concepts.includes("slicing"));
const FIRST_STEPS = PROJECTS.filter((p) => p.track === "first-steps");
const projectsLabel = (n: number) => `${n} project${n === 1 ? "" : "s"}`;
const showing = (n: number) => `Showing ${n} of ${projectsLabel(TOTAL)}`;

test("the catalogue lists every project and filters by track, concept and status", async ({
  page,
}) => {
  // The fixture expectations themselves: several tracks of projects, "slicing" is a real filter.
  expect(TOTAL).toBeGreaterThan(2);
  expect(SLICING.length).toBeGreaterThan(0);
  expect(SLICING.length).toBeLessThan(TOTAL);
  expect(FIRST_STEPS.map((p) => p.slug).sort()).toEqual([
    "constellation-map",
    "harbour-lighthouse",
    "recipe-card",
  ]);

  await open(page, "/projects");
  const cards = page.getByTestId("project-card");
  await expect(cards).toHaveCount(TOTAL);
  await expect(page.getByTestId("catalogue-count")).toHaveText(projectsLabel(TOTAL));
  const map = page.locator('[data-project="constellation-map"]');
  await expect(map).toContainText("Track 1: First steps");
  await expect(map).toContainText("2 h 30 min · 17 steps · 9 tasks");
  await expect(map.getByRole("list", { name: "Concepts" })).toContainText("statement order");
  // Billing is off by default: no Free / Pro badges.
  await expect(page.getByTestId("access-badge")).toHaveCount(0);

  // Concept filter: exactly the projects whose concepts include "slicing".
  await page.getByTestId("filter-concept").selectOption("slicing");
  await expect(cards).toHaveCount(SLICING.length);
  await expect(page.getByTestId("catalogue-count")).toHaveText(showing(SLICING.length));
  expect(
    (await cards.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.project!))).sort(),
  ).toEqual(SLICING.map((p) => p.slug).sort());
  await expect(page.locator('[data-project="recipe-card"]')).toBeVisible();

  // Track filter combines with it.
  await page.getByTestId("filter-track").selectOption("first-steps");
  const both = SLICING.filter((p) => p.track === "first-steps");
  await expect(cards).toHaveCount(both.length);
  await expect(page.getByTestId("catalogue-count")).toHaveText(showing(both.length));

  // The track filter alone: the first track's two projects.
  await page.getByTestId("filter-concept").selectOption("all");
  await expect(cards).toHaveCount(FIRST_STEPS.length);
  await expect(page.getByTestId("catalogue-count")).toHaveText(showing(FIRST_STEPS.length));
  await page.getByTestId("filter-track").selectOption("all");

  // Status: nothing is done yet, so "Done" is empty and teaches what will appear.
  await page.getByTestId("filter-status").selectOption("done");
  await expect(cards).toHaveCount(0);
  await expect(page.getByTestId("catalogue-count")).toHaveText(showing(0));
  await expect(page.getByTestId("catalogue-no-match")).toContainText(
    "No projects match these filters.",
  );
  await page.getByTestId("filter-status").selectOption("new");
  await expect(cards).toHaveCount(TOTAL);
  await expect(page.getByTestId("catalogue-count")).toHaveText(showing(TOTAL));
  await expect(cards.first()).toHaveAttribute("data-status", "new");

  // Clear filters.
  await page.getByTestId("filter-status").selectOption("done");
  await page.getByRole("button", { name: "Show all projects" }).click();
  await expect(cards).toHaveCount(TOTAL);
  await expect(page.getByTestId("filter-status")).toHaveValue("all");

  // A card opens the overview.
  await map.getByRole("link", { name: "Constellation map" }).click();
  await expect(page).toHaveURL(/\/projects\/constellation-map$/, { timeout: 60_000 });
});

test("a started project shows as in progress", async ({ page }) => {
  await page.goto("/privacy");
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open("hoist-guest");
      req.onupgradeneeded = () => req.result.createObjectStore("progress");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    await new Promise<void>((resolve) => {
      const tx = db.transaction("progress", "readwrite");
      tx.objectStore("progress").put(
        {
          itemType: "task",
          itemId: "recipe-card/x",
          xp: 10,
          solutionRevealed: false,
          completedAt: Date.now(),
        },
        "completion:task:recipe-card/x",
      );
      tx.oncomplete = () => resolve();
    });
    db.close();
  });
  await page.goto("/projects");
  await expect(page.getByTestId("catalogue")).toHaveAttribute("data-loaded", "true", {
    timeout: 60_000,
  });
  await page.getByTestId("filter-status").selectOption("started");
  await expect(page.getByTestId("project-card")).toHaveCount(1);
  await expect(page.getByTestId("project-card")).toContainText("In progress");
});

test("the overview has full metadata and its Open Graph image is a PNG", async ({
  page,
  request,
}) => {
  await page.goto("/projects/constellation-map");
  await expect(page).toHaveTitle("Constellation map · Hoist");
  const description = await page.locator('meta[name="description"]').getAttribute("content");
  expect(description).toMatch(/^Draw a star chart/);
  expect(await page.locator('meta[property="og:title"]').getAttribute("content")).toContain(
    "Constellation map",
  );
  const ogImage = await page.locator('meta[property="og:image"]').first().getAttribute("content");
  expect(ogImage).toMatch(/\/projects\/constellation-map\/opengraph-image/);

  const response = await request.get(new URL(ogImage!).pathname + new URL(ogImage!).search);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toBe("image/png");
  const body = await response.body();
  expect(body.subarray(1, 4).toString()).toBe("PNG");

  expect((await request.get("/projects/constellation-map/opengraph-image")).status()).toBe(200);
  expect((await page.goto("/projects/no-such-project"))?.status()).toBe(404);
});

test("the challenge list pages its cards, keeps readable blurbs and a stable daily card", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.addInitScript(() => {
    (window as unknown as { __cls: number }).__cls = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as (PerformanceEntry & {
        value: number;
        hadRecentInput: boolean;
      })[]) {
        if (!e.hadRecentInput) (window as unknown as { __cls: number }).__cls += e.value;
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
  await open(page, "/challenges");
  await expect(page.getByTestId("daily-link")).toBeVisible();
  const list = page.getByTestId("challenge-list").locator("li[data-challenge]");
  await expect(list).toHaveCount(24);
  // The daily card replaces a skeleton of the same shape: nothing below it jumps.
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as unknown as { __cls: number }).__cls)).toBeLessThan(
    0.05,
  );

  // Blurbs read as sentences: no example tables, no lost inline code.
  const shout = page.locator("li[data-challenge='shout'] p");
  await expect(shout).toHaveText(
    "Finish the function shout(words) so it returns the same words in capital letters, followed by an exclamation mark.",
  );
  for (const text of await page.getByTestId("challenge-list").locator("p").allTextContents()) {
    expect(text).not.toMatch(/Call Returns|\s[,;](\s|$)|â€/);
  }

  // Show more reveals the next page and moves focus to its first card.
  await page.getByTestId("challenge-more").click();
  await expect(list).toHaveCount(48);
  await expect(list.nth(24).locator("h3 a")).toBeFocused();
  // A new filter starts from the first page again.
  await page.getByLabel("Difficulty").selectOption("easy");
  await expect(page).toHaveURL(/\?difficulty=easy$/);
  expect(await list.count()).toBeLessThanOrEqual(24);
});

test("catalogue copy: glossary excerpts keep their code, the track button wraps on a phone", async ({
  page,
}) => {
  await open(page, "/reference");
  await expect(page.locator("[data-term-slug='arithmetic-operator'] p")).toContainText(
    "* (multiply)",
  );
  await expect(page.locator("[data-term-slug='arrow-function'] p")).toContainText(
    "an arrow =>, then the body",
  );
  for (const text of await page.getByTestId("glossary-groups").locator("p").allTextContents()) {
    expect(text).not.toMatch(/\.…$|\s[,;](\s|$)/);
  }

  await page.setViewportSize({ width: 360, height: 740 });
  await open(page, "/tracks/first-steps");
  const button = page.getByTestId("continue-button");
  await expect(button).toHaveText("Start: What a program is and how JavaScript runs");
  expect(await button.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});
