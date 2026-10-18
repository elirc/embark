/**
 * The engineering handbook at /handbook (docs/ rendered in the product): the home lists the
 * sections and reading paths; a chapter shows its header card, table of contents, previous and
 * next links, and internal links that navigate; an exercise shows its checklist; 360 px has no
 * sideways scroll with the sidebar collapsed; axe finds nothing serious in either theme.
 *
 * The docs folder changes while it is written, so the pages used here are long-standing ones
 * and counts are lower bounds.
 */
import { test, type Page } from "@playwright/test";
import {
  expect,
  horizontalOverflow,
  open,
  overflowingElements,
  serious,
  settle,
  SLOW_SERVER,
  useTheme,
  visit,
} from "./a11y-helpers";
import { trackConsoleErrors } from "./workspace-helpers";

test.describe.configure({ timeout: 600_000 });
test.use(SLOW_SERVER);

const CHAPTER = "/handbook/08-system-design/01-approaching-a-design";
const EXERCISE = "/handbook/07-practice/01-bisect-a-regression";
const SECTION = "/handbook/07-practice";

async function expectTitleAndDescription(page: Page) {
  await expect(page).toHaveTitle(/Hoist/);
  const description = await page.locator('meta[name="description"]').getAttribute("content");
  expect(description?.length ?? 0).toBeGreaterThan(20);
}

test("the handbook home lists the sections with counts and the reading paths", async ({ page }) => {
  const errors = trackConsoleErrors(page);
  const response = await visit(page, "/handbook");
  expect(response?.status()).toBe(200);
  await settle(page, "/handbook");
  await expectTitleAndDescription(page);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/handbook/i);

  const grid = page.getByTestId("handbook-section-grid");
  expect(await grid.getByRole("listitem").count()).toBeGreaterThanOrEqual(10);
  const practice = grid.getByRole("link", { name: /Practice/ });
  await expect(practice).toHaveAttribute("href", "/handbook/07-practice");
  await expect(practice.getByTestId("section-count")).toHaveText(/\d+ exercises/);

  // The reading path's steps are disclosures; opening one shows its links.
  const steps = page.getByTestId("handbook-path-steps").first();
  expect(await steps.locator("details").count()).toBeGreaterThan(0);
  await steps.locator("summary").first().click();
  await expect(
    steps.locator("details").first().locator("a[href^='/handbook/']").first(),
  ).toBeVisible();

  // The footer links the handbook.
  await expect(
    page.getByRole("navigation", { name: "Footer" }).locator('a[href="/handbook"]'),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test("a chapter shows its header card, contents, neighbours and working links", async ({
  page,
}) => {
  const errors = trackConsoleErrors(page);
  await open(page, CHAPTER);
  await expectTitleAndDescription(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Approaching a system design");

  const header = page.getByTestId("handbook-header");
  await expect(header).toContainText("Reading time:");
  await expect(page.getByTestId("handbook-summary")).not.toBeEmpty();
  const prerequisite = page.getByTestId("handbook-prerequisites").locator("a").first();
  await expect(prerequisite).toHaveAttribute("href", /^\/handbook\/\d\d-[a-z-]+\/\d\d-/);

  // Breadcrumbs lead back to the section.
  await expect(
    page.getByTestId("handbook-breadcrumbs").getByRole("link", { name: "System design" }),
  ).toHaveAttribute("href", "/handbook/08-system-design");

  // Table of contents (side column at 1280 px): a link jumps to its heading.
  const toc = page.getByRole("navigation", { name: "On this page" });
  await expect(toc).toBeVisible();
  const first = toc.getByRole("link").first();
  const target = (await first.getAttribute("href"))!;
  expect(target).toMatch(/^#[a-z0-9-]+$/);
  await first.click();
  await expect(page).toHaveURL(new RegExp(`${target}$`));
  await expect(page.locator(`[id="${target.slice(1)}"]`)).toBeInViewport();

  // Previous and next.
  await expect(page.getByTestId("handbook-prev")).toHaveAttribute("href", /^\/handbook\//);
  await expect(page.getByTestId("handbook-next")).toHaveAttribute(
    "href",
    "/handbook/08-system-design/02-from-one-box-to-many",
  );

  // The sidebar marks the current page.
  await expect(
    page.getByTestId("handbook-sidebar").locator('a[aria-current="page"]'),
  ).toHaveAttribute("href", CHAPTER);

  // An internal link in the body navigates to another handbook page.
  const bodyLink = page.getByTestId("handbook-body").locator('a[href^="/handbook/"]').first();
  const href = (await bodyLink.getAttribute("href"))!;
  await bodyLink.click();
  await expect(page).toHaveURL(new RegExp(`${href.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`));
  await expect(page.getByTestId("handbook-header")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).not.toHaveText(
    "Approaching a system design",
  );
  expect(errors).toEqual([]);
});

test("an exercise renders its header and acceptance checklist", async ({ page }) => {
  await open(page, EXERCISE);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Exercise 1");
  await expect(page.getByTestId("handbook-header")).toContainText("Level:");
  await expect(page.getByTestId("handbook-header")).toContainText("Draws on:");
  const checklist = page.getByTestId("handbook-body").locator("[data-checklist]").first();
  await expect(checklist).toBeVisible();
  expect(await checklist.locator("li[data-task]").count()).toBeGreaterThan(2);
  await expect(page.getByRole("heading", { name: "Acceptance criteria" })).toBeVisible();
});

test("a section page lists its pages and unknown slugs are 404", async ({ page }) => {
  await open(page, SECTION);
  await expectTitleAndDescription(page);
  const pages = page.getByTestId("handbook-section-pages");
  expect(await pages.getByRole("listitem").count()).toBeGreaterThanOrEqual(18);
  await expect(pages.locator(`a[href="${EXERCISE}"]`)).toBeVisible();

  // The section page is a stop in the reading order: its next page leads back to it.
  await expect(page.getByTestId("handbook-next")).toHaveAttribute("href", EXERCISE);
  await open(page, EXERCISE);
  await expect(page.getByTestId("handbook-prev")).toHaveAttribute("href", SECTION);

  // Requests, not navigations: a dev-server reload while the 404 page loads aborts a navigation.
  for (const route of ["/handbook/no-such-chapter", "/handbook/01-foundations/no-such-chapter"]) {
    const response = await page.request.get(route, { timeout: 300_000 });
    expect(response.status(), route).toBe(404);
  }
});

test.describe("360 px", () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });

  for (const route of ["/handbook", CHAPTER, EXERCISE, SECTION]) {
    test(`${route} has no horizontal scroll`, async ({ page }) => {
      await open(page, route);
      const overflow = await horizontalOverflow(page);
      expect(overflow, (await overflowingElements(page)).join("; ")).toBeLessThanOrEqual(0);
    });
  }

  test("the sidebar starts collapsed and the contents become a disclosure", async ({ page }) => {
    await open(page, CHAPTER);
    const sidebar = page.getByTestId("handbook-sidebar");
    await expect(sidebar).toBeHidden();
    await expect(page.getByRole("navigation", { name: "On this page" })).toBeHidden();

    const toggle = page.getByTestId("handbook-sidebar-toggle");
    await expect(async () => {
      if ((await toggle.getAttribute("aria-expanded")) !== "true") await toggle.tap();
      await expect(toggle).toHaveAttribute("aria-expanded", "true", { timeout: 2_000 });
    }).toPass({ timeout: 60_000 });
    await expect(sidebar).toBeVisible();
    await expect(sidebar.locator('a[aria-current="page"]')).toBeVisible();
    await toggle.tap();
    await expect(sidebar).toBeHidden();

    const mobileToc = page.getByTestId("handbook-toc-mobile");
    await mobileToc.locator("summary").tap();
    await expect(mobileToc.getByRole("link").first()).toBeVisible();

    // Wide code (text diagrams) scrolls inside its box, not the page.
    const pre = page.getByTestId("handbook-body").locator("pre").first();
    await expect(pre).toHaveCSS("overflow-x", "auto");
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  });
});

for (const theme of ["light", "dark"] as const) {
  test.describe(`axe, ${theme} theme`, () => {
    test.beforeEach(async ({ page }) => {
      await useTheme(page, theme);
    });
    for (const route of ["/handbook", CHAPTER, EXERCISE, SECTION]) {
      test(`${route} has no serious or critical violations`, async ({ page }) => {
        await open(page, route);
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        expect(await serious(page)).toEqual([]);
      });
    }
  });
}
