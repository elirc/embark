/**
 * Handbook search: /handbook/search lists pages with their matched sections as links to the
 * headings (matches highlighted), echoes the query, filters by section and kind (kept in the
 * URL), has a teaching empty state and keyboard navigation ("/" focuses the field, arrows move
 * through the result links); the sidebar search field on a chapter lists results inline and
 * opens one; 360 px has no sideways scroll and axe finds nothing serious in either theme.
 *
 * The docs change while they are written, so the queries use long-standing chapters and counts
 * are lower bounds.
 */
import { test, type Page } from "@playwright/test";
import {
  expect,
  horizontalOverflow,
  open,
  overflowingElements,
  serious,
  SLOW_SERVER,
  useTheme,
} from "./a11y-helpers";
import { trackConsoleErrors } from "./workspace-helpers";

test.describe.configure({ timeout: 600_000 });
test.use(SLOW_SERVER);

const CHAPTER = "/handbook/03-quality/05-code-review";

/** Open the results page and wait for the client island to load the handbook index. */
async function openSearch(page: Page, query = "") {
  await open(page, `/handbook/search${query ? `?q=${encodeURIComponent(query)}` : ""}`);
  await expect(page.getByTestId("handbook-search")).toHaveAttribute("data-ready", "true", {
    timeout: 150_000,
  });
}

test("the results page lists pages with matched sections, highlighted, and filters them", async ({
  page,
}) => {
  const errors = trackConsoleErrors(page);
  await openSearch(page, "caching");
  await expect(page).toHaveTitle(/Search the handbook/);
  const field = page.getByRole("searchbox", { name: "Search the handbook" });
  await expect(field).toHaveValue("caching");
  await expect(page.getByTestId("handbook-search-echo")).toHaveText(
    /^\d+ pages? match(es)? “caching”/,
  );

  const results = page.getByTestId("handbook-search-result");
  expect(await results.count()).toBeGreaterThanOrEqual(3);
  // The chapter whose title matches ranks first, with the match highlighted.
  const first = results.first();
  await expect(first.getByRole("heading", { level: 2 })).toContainText(/Caching/);
  await expect(first.locator("mark").first()).toHaveText(/^cach/i);
  // Matched sections link to their headings.
  const sectionLink = page.locator("[data-testid=handbook-search-result] ul a").first();
  await expect(sectionLink).toHaveAttribute("href", /^\/handbook\/[^#]+#[a-z0-9-]+$/);

  // Section filter: only that section's pages, kept in the URL; "All sections" undoes it.
  const filters = page.getByTestId("handbook-search-filters");
  await filters.locator("button[data-section='08-system-design']").click();
  await expect(page).toHaveURL(/[?&]section=08-system-design/);
  await expect(filters.locator("button[data-section='08-system-design']")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByTestId("handbook-search-echo")).toContainText("in System design");
  const slugs = await results.evaluateAll((els) => els.map((e) => e.getAttribute("data-slug")));
  expect(slugs.length).toBeGreaterThan(0);
  for (const slug of slugs) expect(slug).toMatch(/^08-system-design\//);
  await filters.getByRole("button", { name: "All sections" }).click();
  await expect(page).not.toHaveURL(/section=/);

  // Kind filter: exercises only.
  await field.fill("bisect");
  await expect(page.getByTestId("handbook-search-echo")).toContainText("“bisect”");
  const exercises = filters.locator("button[data-kind='exercise']");
  if ((await exercises.count()) > 0) {
    await exercises.click();
    await expect(page).toHaveURL(/[?&]kind=exercise/);
    await expect(page.getByTestId("handbook-search-echo")).toContainText("exercises only");
  }

  // A query that matches nothing teaches what to try.
  await field.fill("xyzzyqq");
  await expect(page.getByTestId("handbook-search-echo")).toHaveText(/^No pages match “xyzzyqq”/);
  await expect(page.getByTestId("handbook-search-empty")).toContainText("Try fewer");
  await expect(page).toHaveURL(/q=xyzzyqq/);
  expect(errors).toEqual([]);
});

test('keyboard: "/" focuses the field, arrows walk the results, Enter opens a section', async ({
  page,
}) => {
  await openSearch(page);
  const field = page.getByRole("searchbox", { name: "Search the handbook" });
  await page.locator("body").click({ position: { x: 1, y: 1 } });
  await page.keyboard.press("/");
  await expect(field).toBeFocused();
  await page.keyboard.type("technical debt");
  const links = page.locator("[data-testid=handbook-search-results] a[data-result-link]");
  await expect(links.first()).toBeVisible();

  await field.press("ArrowDown");
  await expect(links.nth(0)).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(links.nth(1)).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect(field).toBeFocused();

  // Walk to the first section link and open it: the page scrolls to that heading.
  const hrefs = await links.evaluateAll((els) => els.map((e) => e.getAttribute("href") ?? ""));
  const target = hrefs.findIndex((h) => h.includes("#"));
  expect(target).toBeGreaterThan(0);
  await field.press("ArrowDown");
  for (let i = 0; i < target; i++) await page.keyboard.press("ArrowDown");
  await expect(links.nth(target)).toBeFocused();
  await page.keyboard.press("Enter");
  const [pathname, anchor] = hrefs[target]!.split("#");
  await expect(page).toHaveURL(new RegExp(`${pathname}#${anchor}$`), { timeout: 150_000 });
  await expect(page.getByTestId("handbook-page")).toBeVisible({ timeout: 150_000 });
  await expect(page.locator(`[id="${anchor}"]`)).toBeInViewport();
});

test("the sidebar search field lists results inline and opens one", async ({ page }) => {
  await open(page, CHAPTER);
  const box = page.getByTestId("handbook-search-box");
  test.skip(
    (await box.count()) === 0,
    "SearchBox is not mounted in components/handbook/HandbookSidebar.tsx yet",
  );
  const input = box.getByRole("combobox", { name: "Search the handbook" });
  await page.locator("body").click({ position: { x: 1, y: 1 } });
  await page.keyboard.press("/");
  await expect(input).toBeFocused();
  await page.keyboard.type("caching");
  const options = box.getByRole("option");
  await expect(options.first()).toBeVisible({ timeout: 150_000 });
  await expect(options.first().locator("mark").first()).toBeVisible();
  await expect(box.getByTestId("handbook-search-all")).toContainText("See all results");

  await input.press("ArrowDown");
  await expect(options.first()).toHaveAttribute("aria-selected", "true");
  const href = (await options.first().getAttribute("data-href"))!;
  await input.press("Enter");
  await expect(page).toHaveURL(new RegExp(`${href}$`), { timeout: 150_000 });

  // Enter with nothing picked opens every result.
  await input.fill("retries");
  await expect(options.first()).toBeVisible({ timeout: 150_000 });
  await input.press("Enter");
  await expect(page).toHaveURL(/\/handbook\/search\?q=retries$/, { timeout: 150_000 });
});

test("the handbook home has its own search field", async ({ page }) => {
  // Regression: the home has no sidebar, so it had no way into handbook search at all.
  const errors = trackConsoleErrors(page);
  await open(page, "/handbook");
  const box = page.getByTestId("handbook-search-box");
  const input = box.getByRole("combobox", { name: "Search the handbook" });
  await page.locator("body").click({ position: { x: 1, y: 1 } });
  await page.keyboard.press("/");
  await expect(input).toBeFocused();
  await page.keyboard.type("consensus");
  await expect(box.getByRole("option").first()).toContainText("Consensus", { timeout: 150_000 });
  await input.press("Enter");
  await expect(page).toHaveURL(/\/handbook\/search\?q=consensus$/, { timeout: 150_000 });
  expect(errors).toEqual([]);
});

test.describe("without the index", () => {
  // The offline worker would answer from its cache; block it so the route below applies.
  test.use({ serviceWorkers: "block" });

  test("search says it is unavailable and nothing breaks", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("**/handbook-index.json", (route) => route.abort("internetdisconnected"));
    await open(page, CHAPTER);
    const box = page.getByTestId("handbook-search-box");
    await box.getByRole("combobox", { name: "Search the handbook" }).fill("retries");
    await expect(box.getByTestId("handbook-search-status")).toContainText(
      /not available|connection/,
    );
    await expect(box.getByRole("option")).toHaveCount(0);

    await open(page, "/handbook/search?q=retries");
    await expect(page.getByTestId("handbook-search-echo")).toContainText(
      /not available|connection/,
    );
    await expect(page.getByRole("link", { name: "browse the handbook by section" })).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test.describe("360 px", () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });

  test("the results page fits without sideways scroll", async ({ page }) => {
    await openSearch(page, "event loop");
    await expect(page.getByTestId("handbook-search-result").first()).toBeVisible();
    expect(
      await horizontalOverflow(page),
      (await overflowingElements(page)).join("\n"),
    ).toBeLessThanOrEqual(0);
  });
});

for (const theme of ["light", "dark"] as const) {
  test(`axe finds nothing serious on the results page (${theme})`, async ({ page }) => {
    await useTheme(page, theme);
    await openSearch(page, "caching");
    await expect(page.getByTestId("handbook-search-result").first()).toBeVisible();
    expect(await serious(page)).toEqual([]);
  });
}
