/**
 * Studio layout regressions from the UI audit: the section nav stays one row (a scrolling row on
 * phones), non-library tabs start near the top, the review desk does not render hundreds of
 * identical "Not explored" cards, progress uses the token bar (never native <progress>), the
 * empty worksheet offers a next step, and generated practice solutions are laid out over lines.
 */
import { expect as baseExpect, test, type Page } from "@playwright/test";

test.use({ actionTimeout: 60_000, navigationTimeout: 180_000 });
test.setTimeout(240_000);
const expect = baseExpect.configure({ timeout: 60_000 });

const ready = async (page: Page) =>
  expect(page.getByRole("button", { name: "Concept library" })).toBeEnabled();

test.describe("360 px", () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });

  test("the section nav is one scrolling row and tab content starts within the first screen", async ({
    page,
  }) => {
    await page.goto("/studio?tab=notebook");
    await ready(page);
    const nav = page.getByRole("navigation", { name: "Studio sections" });
    const box = (await nav.boundingBox())!;
    expect(box.height, "one row of tabs").toBeLessThan(70);
    // The selected tab is scrolled into view inside the row.
    await expect(page.getByRole("button", { name: "My notebook" })).toBeInViewport();
    const heading = (await page
      .getByRole("heading", { name: "Your learning notebook" })
      .boundingBox())!;
    expect(heading.y, "tab content starts on the first screen").toBeLessThan(740);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(0);
  });

  test("the library's mode select fills the column like the filters below it", async ({ page }) => {
    await page.goto("/studio");
    await ready(page);
    const select = (await page.getByLabel("Open concepts in").boundingBox())!;
    const search = (await page.getByRole("searchbox", { name: "Search concepts" }).boundingBox())!;
    expect(Math.abs(select.width - search.width)).toBeLessThanOrEqual(1);
  });

  test("a guest's review desk teaches the first step instead of 600 empty cards", async ({
    page,
  }) => {
    await page.goto("/studio?tab=review");
    await ready(page);
    await expect(
      page.getByText("Answer a check or a prediction to start your evidence map."),
    ).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThan(4000);
    await page.getByRole("combobox", { name: "Evidence filter" }).selectOption("new");
    const map = page.locator("section[aria-labelledby=review-heading] .grid a");
    await expect(map).toHaveCount(24);
    await page.getByRole("button", { name: "Show more concepts" }).click();
    await expect(map).toHaveCount(72);
  });
});

test("Studio progress uses the token bar, never a native progress element", async ({ page }) => {
  for (const path of [
    "/studio?tab=workshop&tool=explore",
    "/studio?tab=paths",
    "/studio?tab=insights",
  ]) {
    await page.goto(path);
    await ready(page);
    await expect(page.getByRole("progressbar").first()).toBeVisible();
    await expect(page.locator("progress")).toHaveCount(0);
  }
});

test("an empty worksheet offers the builder instead of sheet instructions", async ({ page }) => {
  await page.goto("/studio/worksheet");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Build a study sheet first");
  await expect(page.getByText(/predict each output before consulting/)).toHaveCount(0);
  await page.getByRole("link", { name: "Open the study sheet builder" }).click();
  await expect(page).toHaveURL(/tab=workshop&tool=sheets/);
});

test("worked practice solutions are laid out one statement per line", async ({ page }) => {
  await page.goto("/practice/practice-query-pairs-001");
  await expect(page.getByText(/at least 1 character\b/)).toBeVisible();
  await page.getByRole("button", { name: "Reveal worked solution" }).click();
  const solution = page.getByLabel("Worked practice solution");
  const lines = (await solution.textContent())!.split("\n").filter((line) => line.trim());
  expect(lines.length).toBeGreaterThan(5);
  expect(Math.max(...lines.map((line) => line.length))).toBeLessThan(100);
});
