/**
 * `/projects` (SPEC 5.1): a card per project with track, time, step and task counts and concept
 * tags; client-side filters by track, concept and status with empty states. Also the project
 * overview's metadata and its Open Graph image route.
 */
import { expect, test } from "@playwright/test";

test.describe.configure({ timeout: 180_000 });

test("the catalogue lists every project and filters by track, concept and status", async ({
  page,
}) => {
  await page.goto("/projects");
  const catalogue = page.getByTestId("catalogue");
  await expect(catalogue).toHaveAttribute("data-loaded", "true", { timeout: 60_000 });
  const cards = page.getByTestId("project-card");
  await expect(cards).toHaveCount(2);
  const map = page.locator('[data-project="constellation-map"]');
  await expect(map).toContainText("Track 1: First steps");
  await expect(map).toContainText("2 h 30 min · 17 steps · 9 tasks");
  await expect(map.getByRole("list", { name: "Concepts" })).toContainText("statement order");
  // Billing is off by default: no Free / Pro badges.
  await expect(page.getByTestId("access-badge")).toHaveCount(0);

  // Concept filter.
  await page.getByTestId("filter-concept").selectOption("slicing");
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toHaveAttribute("data-project", "recipe-card");
  await expect(page.getByTestId("catalogue-count")).toHaveText("Showing 1 of 2 projects");

  // Track filter combines with it.
  await page.getByTestId("filter-track").selectOption("first-steps");
  await expect(cards).toHaveCount(1);

  // Status: nothing is done yet, so "Done" is empty and teaches what will appear.
  await page.getByTestId("filter-concept").selectOption("all");
  await page.getByTestId("filter-status").selectOption("done");
  await expect(cards).toHaveCount(0);
  await expect(page.getByTestId("catalogue-no-match")).toContainText(
    "No projects match these filters.",
  );
  await page.getByTestId("filter-status").selectOption("new");
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toHaveAttribute("data-status", "new");

  // Clear filters.
  await page.getByTestId("filter-status").selectOption("done");
  await page.getByRole("button", { name: "Show all projects" }).click();
  await expect(cards).toHaveCount(2);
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
