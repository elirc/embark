/**
 * Handbook reading progress (browser-local, lib/handbook/progress.ts): "Mark as read" persists
 * across a reload and shows in the sidebar and on the section page; an exercise's checklist,
 * rubric and reflection answers persist; a reading path's Continue link goes to the first
 * unread chapter; the dashboard shows a handbook card; 360 px has no sideways scroll; axe finds
 * nothing serious in either theme.
 *
 * The pages used are long-standing ones in sections 1 to 7; counts are read from the page, not
 * hard-coded, because docs/ keeps growing.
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

const KEY = "hoist-handbook";
const SECTION = "/handbook/01-foundations";
const CHAPTER_SLUG = "01-foundations/02-the-debugging-method";
const CHAPTER = `/handbook/${CHAPTER_SLUG}`;
const EXERCISE = "/handbook/07-practice/01-bisect-a-regression";

/** Seed the handbook store before the first page script runs (once per test). */
async function seed(page: Page, read: Record<string, string>, lastVisited?: string) {
  const data = {
    version: 1,
    read,
    worksheets: {},
    lastVisited: lastVisited
      ? { slug: lastVisited, title: "Seeded page", at: "2026-10-16T09:00:00.000Z" }
      : null,
  };
  await page.addInitScript(
    ([key, value]) => {
      if (!sessionStorage.getItem("seeded")) {
        localStorage.setItem(key!, value!);
        sessionStorage.setItem("seeded", "1");
      }
    },
    [KEY, JSON.stringify(data)],
  );
}

const storedData = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), KEY);

test("mark as read persists across a reload and shows in the sidebar and on the section page", async ({
  page,
}) => {
  const errors = trackConsoleErrors(page);
  await open(page, CHAPTER);
  const toggle = page.getByTestId("read-toggle");
  await expect(toggle).toHaveAttribute("data-read", "false");
  await toggle.getByRole("button", { name: "Mark as read" }).click();
  await expect(toggle).toHaveAttribute("data-read", "true");
  await expect(page.getByTestId("read-state")).toContainText(/Read on \d{1,2} \w+ \d{4}/);
  await expect(toggle.getByRole("status")).toContainText("marked as read");
  // The same button now offers the opposite and keeps focus.
  const unmark = toggle.getByRole("button", { name: "Mark as unread" });
  await expect(unmark).toBeFocused();

  // The last page visited was recorded too.
  await expect.poll(async () => (await storedData(page))?.lastVisited?.slug).toBe(CHAPTER_SLUG);

  await page.reload();
  await expect(page.getByTestId("read-toggle")).toHaveAttribute("data-read", "true");
  const sidebarLink = page.getByTestId("handbook-sidebar").locator(`a[href="${CHAPTER}"]`);
  await expect(sidebarLink.getByTestId("read-mark")).toBeAttached();
  await expect(sidebarLink).toHaveAccessibleName(/\(read\)$/);

  await open(page, SECTION);
  await expect(page.getByTestId("section-read-count")).toContainText(/^1 of \d+ pages read$/);
  const entry = page.getByTestId("handbook-section-pages").locator(`a[href="${CHAPTER}"]`);
  await expect(entry.getByTestId("read-mark")).toContainText("Read");

  // Mark as unread again.
  await open(page, CHAPTER);
  await page.getByRole("button", { name: "Mark as unread" }).click();
  await expect(page.getByTestId("read-toggle")).toHaveAttribute("data-read", "false");
  await expect.poll(async () => (await storedData(page))?.read ?? {}).toEqual({});
  expect(errors).toEqual([]);
});

test("a read prerequisite is marked in the header card", async ({ page }) => {
  // The debugging method's prerequisites include Reading an unfamiliar codebase.
  await seed(page, { "01-foundations/01-reading-an-unfamiliar-codebase": "2026-10-16T09:00:00Z" });
  await open(page, CHAPTER);
  await expect(page.getByTestId("handbook-prerequisites").getByTestId("read-mark")).toHaveCount(1);
});

test("an exercise's checklist, rubric and reflections persist", async ({ page }) => {
  const errors = trackConsoleErrors(page);
  await open(page, EXERCISE);
  const summary = page.getByTestId("worksheet-summary");
  await expect(summary.getByTestId("summary-checked")).toHaveText(/^0 of \d+ checked$/);

  const checklist = page.getByTestId("worksheet-checklist");
  const first = checklist.getByRole("checkbox").first();
  await first.check();
  await expect(first).toBeChecked();
  await expect(summary.getByTestId("summary-checked")).toHaveText(/^1 of \d+ checked$/);

  const row = page.getByTestId("rubric-row").first();
  const senior = row.getByRole("radio", { name: /^2/ });
  await senior.check();
  await expect(page.getByTestId("rubric-total")).toContainText(
    /Self-review score: 2 of \d+ \(1 of \d+ rows scored\)/,
  );
  await expect(page.getByTestId("rubric-total")).toHaveAttribute("aria-live", "polite");
  await expect(summary.getByTestId("summary-score")).toHaveText(/^2 of \d+$/);

  const answer = page.getByTestId("reflection-answer").first();
  await answer.fill("It failed on the bad commit first.");
  await expect(summary.getByTestId("summary-reflections")).toHaveText(/^1 of \d+ answered$/);
  // Debounced: give the write its 300 ms.
  await expect
    .poll(async () => {
      const data = await storedData(page);
      return Object.values(data?.worksheets ?? {}).some((s) =>
        Object.values((s as { reflections: Record<string, string> }).reflections).includes(
          "It failed on the bad commit first.",
        ),
      );
    })
    .toBe(true);

  await page.reload();
  await expect(page.getByTestId("worksheet-checklist").getByRole("checkbox").first()).toBeChecked();
  await expect(
    page.getByTestId("rubric-row").first().getByRole("radio", { name: /^2/ }),
  ).toBeChecked();
  await expect(page.getByTestId("reflection-answer").first()).toHaveValue(
    "It failed on the bad commit first.",
  );

  // Clearing a score.
  await page
    .getByTestId("rubric-row")
    .first()
    .getByRole("button", { name: /Clear score/ })
    .click();
  await expect(page.getByTestId("rubric-total")).toContainText("0 of");
  expect(errors).toEqual([]);
});

test("another tab's progress survives this tab leaving the handbook and coming back", async ({
  page,
  context,
}) => {
  // Regression: the store dropped its cross-tab listener when the last handbook part unmounted,
  // so a tab that left the handbook client-side kept a stale copy and its next write (the
  // visit recorded on return) erased what the other tab had saved.
  await open(page, CHAPTER);
  await page.getByRole("navigation", { name: "Footer" }).locator('a[href="/privacy"]').click();
  await expect(page).toHaveURL(/\/privacy$/);

  const other = await context.newPage();
  await open(other, "/handbook/01-foundations/03-reading-stack-traces-and-specs");
  await other.getByRole("button", { name: "Mark as read" }).click();
  await expect(other.getByTestId("read-toggle")).toHaveAttribute("data-read", "true");

  await page.goBack(); // client-side, back to the chapter
  await expect(page).toHaveURL(new RegExp(`${CHAPTER}$`));
  // This tab shows the other tab's change...
  await expect(
    page
      .getByTestId("handbook-sidebar")
      .locator('a[href="/handbook/01-foundations/03-reading-stack-traces-and-specs"]')
      .getByTestId("read-mark"),
  ).toBeAttached();
  // ...and its own next write keeps it.
  await page.getByRole("button", { name: "Mark as read" }).click();
  await expect
    .poll(async () => Object.keys((await storedData(page))?.read ?? {}).sort())
    .toEqual([CHAPTER_SLUG, "01-foundations/03-reading-stack-traces-and-specs"].sort());
});

test("a refused write shows a notice in view and keeps the answer", async ({ page }) => {
  // Simulate a full storage for the handbook key only.
  await page.addInitScript((key) => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k: string, v: string) {
      if (k === key && sessionStorage.getItem("full") === "1") {
        throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
      }
      return setItem.call(this, k, v);
    };
  }, KEY);
  await open(page, EXERCISE);
  const answer = page.getByTestId("reflection-answer").first();
  await expect(answer).toBeEnabled();
  await page.evaluate(() => sessionStorage.setItem("full", "1"));
  await answer.fill("Typed while the storage is full.");
  const notice = page.getByTestId("handbook-storage-error");
  await expect(notice).toBeVisible();
  await expect(notice).toBeInViewport();
  await expect(answer).toHaveValue("Typed while the storage is full.");

  // Space comes back: the next change saves everything, the notice goes.
  await page.evaluate(() => sessionStorage.removeItem("full"));
  await page.getByTestId("worksheet-checklist").getByRole("checkbox").first().check();
  await expect(notice).toHaveCount(0);
  await expect
    .poll(async () => JSON.stringify((await storedData(page))?.worksheets ?? {}))
    .toContain("Typed while the storage is full.");
});

test("a reading path's Continue link goes to its first unread chapter", async ({ page }) => {
  // Week 1 of the 18-week path reads How to use this material, then the first two foundations.
  await seed(page, { "how-to-use-this": "2026-10-16T09:00:00Z" }, CHAPTER_SLUG);
  await open(page, "/handbook");
  const progress = page.getByTestId("path-progress").first();
  await expect(progress.getByTestId("path-read-count")).toHaveText(/^1 of \d+ chapters read$/);
  const next = progress.getByTestId("path-continue");
  await expect(next).toHaveText(/^Continue/);
  await expect(next).toHaveAttribute(
    "href",
    "/handbook/01-foundations/01-reading-an-unfamiliar-codebase",
  );
  // The step's summary shows its own count.
  await expect(
    page.getByTestId("handbook-path-steps").first().getByTestId("step-progress").first(),
  ).toHaveText(/1 of \d+ read/);
  // Continue where you left off.
  const resume = page.getByTestId("handbook-resume");
  await expect(resume).toContainText("Seeded page");
  await expect(resume.getByRole("link")).toHaveAttribute("href", CHAPTER);
  await next.click();
  await expect(page).toHaveURL(/01-reading-an-unfamiliar-codebase$/);
});

test("the handbook data block exports and imports", async ({ page }) => {
  await seed(page, { "how-to-use-this": "2026-10-16T09:00:00Z" });
  await open(page, "/handbook");
  const block = page.getByTestId("handbook-data");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    block.getByRole("button", { name: "Export handbook data (JSON)" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("hoist-handbook.json");
  await expect(block.getByTestId("handbook-data-notice")).toContainText("export downloaded");

  const file = {
    version: 1,
    read: { [CHAPTER_SLUG]: "2026-10-15T09:00:00.000Z" },
    worksheets: {},
    lastVisited: null,
  };
  await block.getByTestId("handbook-import-input").setInputFiles({
    name: "other.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(file)),
  });
  await expect(block.getByTestId("handbook-data-notice")).toContainText(
    "Imported other.json: 1 read page",
  );
  const data = await storedData(page);
  expect(Object.keys(data.read).sort()).toEqual([CHAPTER_SLUG, "how-to-use-this"].sort());
});

test("the dashboard shows the handbook card", async ({ page }) => {
  await open(page, "/dashboard");
  const start = page.getByTestId("handbook-card");
  await expect(start).toContainText("Engineering handbook");
  await expect(start.getByRole("link", { name: "Start the handbook" })).toHaveAttribute(
    "href",
    "/handbook",
  );

  await page.evaluate(
    ([key, slug]) =>
      localStorage.setItem(
        key!,
        JSON.stringify({
          version: 1,
          read: { "how-to-use-this": "2026-10-16T09:00:00.000Z" },
          worksheets: {},
          lastVisited: { slug, title: "The debugging method", at: "2026-10-16T09:00:00.000Z" },
        }),
      ),
    [KEY, CHAPTER_SLUG],
  );
  await open(page, "/dashboard");
  const card = page.getByTestId("handbook-card");
  await expect(card.getByTestId("handbook-card-count")).toHaveText(/^1 of \d+ chapters read$/);
  // The last page visited is an unread chapter: continue there.
  await expect(card.getByTestId("handbook-card-continue")).toHaveAttribute("href", CHAPTER);
  await expect(card.getByTestId("handbook-card-continue")).toHaveAccessibleName(/^Continue with /);
  expect(await serious(page)).toEqual([]);
});

test.describe("360 px", () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });

  for (const route of [EXERCISE, CHAPTER, "/handbook", "/dashboard"]) {
    test(`${route} has no horizontal scroll with progress shown`, async ({ page }) => {
      await seed(page, { [CHAPTER_SLUG]: "2026-10-16T09:00:00Z" }, CHAPTER_SLUG);
      await open(page, route);
      const overflow = await horizontalOverflow(page);
      expect(overflow, (await overflowingElements(page)).join("; ")).toBeLessThanOrEqual(0);
    });
  }

  test("the menu lists the handbook", async ({ page }) => {
    await open(page, SECTION);
    await page.getByRole("button", { name: "Open menu" }).tap();
    const link = page.getByRole("dialog", { name: "Menu" }).getByRole("link", { name: "Handbook" });
    await expect(link).toHaveAttribute("aria-current", "page");
  });
});

for (const theme of ["light", "dark"] as const) {
  test.describe(`axe, ${theme} theme`, () => {
    test.beforeEach(async ({ page }) => {
      await useTheme(page, theme);
      await seed(page, { [CHAPTER_SLUG]: "2026-10-16T09:00:00Z" }, CHAPTER_SLUG);
    });
    for (const route of [EXERCISE, CHAPTER, SECTION, "/handbook"]) {
      test(`${route} with progress has no serious or critical violations`, async ({ page }) => {
        await open(page, route);
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        if (route === EXERCISE) {
          await page.getByTestId("worksheet-checklist").getByRole("checkbox").first().check();
          await page.getByTestId("rubric-row").first().getByRole("radio", { name: /^1/ }).check();
        }
        expect(await serious(page)).toEqual([]);
      });
    }
  });
}
