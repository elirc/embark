import AxeBuilder from "@axe-core/playwright";
import { expect as baseExpect, test } from "@playwright/test";
import { STUDIO_CONCEPTS } from "@/content/studio";
import { STUDIO_MODES } from "@/lib/studio/modes";

test.use({ actionTimeout: 60000, navigationTimeout: 180000 });
test.setTimeout(240000);
const expect = baseExpect.configure({ timeout: 60000 });
const concept = STUDIO_CONCEPTS[0]!;

test("discover, bookmark, answer, take notes, and return with saved Studio progress", async ({
  page,
}) => {
  await page.goto("/studio");
  await expect(
    page.getByRole("heading", { name: `One idea. ${STUDIO_MODES.length} ways in.` }),
  ).toBeVisible();
  await page.getByRole("searchbox", { name: "Search concepts" }).fill(concept.title);
  await page.getByRole("button", { name: `Bookmark ${concept.title}`, exact: true }).click();
  await expect(
    page.getByRole("button", { name: `Remove bookmark for ${concept.title}`, exact: true }),
  ).toBeVisible();
  await page.getByLabel("Open concepts in").selectOption("predict");
  await page.getByRole("link", { name: `Study ${concept.title}`, exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Predict the output", exact: true }),
  ).toBeVisible();
  await page.getByRole("textbox", { name: /What appears in the console/ }).fill("not the output");
  await page.getByRole("button", { name: "Check prediction" }).click();
  await expect(page.getByText(/Not quite. Trace each expression/)).toBeVisible();
  await page.getByRole("textbox", { name: /What appears in the console/ }).fill(concept.output);
  await page.getByRole("button", { name: "Check prediction" }).click();
  await expect(page.getByText("Correct. Your trace matches the expected output.")).toBeVisible();
  await page
    .getByRole("textbox", { name: "Connections, questions, and useful examples" })
    .fill("This example helped me connect the dots.");
  await page.reload();
  await expect(
    page.getByRole("textbox", { name: "Connections, questions, and useful examples" }),
  ).toHaveValue("This example helped me connect the dots.");
  await page.goto("/studio?tab=notebook");
  await expect(page.getByRole("textbox", { name: `Your notes on ${concept.title}` })).toHaveValue(
    "This example helped me connect the dots.",
  );
  await page.goto("/studio");
  await expect(page.getByRole("complementary", { name: "Your Studio at a glance" })).toContainText(
    "1 bookmarks",
  );
  await page.getByLabel("Filter by progress").selectOption("bookmarked");
  await expect(page.getByLabel("Filter by progress")).toHaveValue("bookmarked");
  await expect(page.getByRole("status")).toContainText("1 concept packs");
});

test("mode preferences shape custom sessions and can be restored", async ({ page }) => {
  await page.goto("/studio?tab=modes");
  const analogy = page
    .getByRole("article")
    .filter({ has: page.getByRole("heading", { name: "Everyday analogy", exact: true }) });
  await analogy.getByRole("button", { name: "hide", exact: true }).click();
  await expect(analogy.getByRole("button", { name: "hide", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: "Study planner", exact: true }).click();
  await expect(page.getByLabel("Teaching mode").locator("option[value='analogy']")).toHaveCount(0);
  await page.getByLabel("Session size").selectOption("3");
  await page.getByRole("link", { name: "Start this session" }).click();
  await expect(page.getByText(/Activity 1 of 3/)).toBeVisible();
  await page.getByRole("button", { name: "Next activity" }).click();
  await expect(page.getByText(/Activity 2 of 3/)).toBeVisible();
  await page.getByRole("button", { name: "Finish session now" }).click();
  await expect(page.getByRole("heading", { name: "A little more connected." })).toBeVisible();
  await page.goto("/studio?tab=modes");
  await page.getByRole("button", { name: "Restore all modes" }).click();
  await expect(page.getByRole("button", { name: "hide", exact: true }).first()).toHaveAttribute(
    "aria-pressed",
    "false",
  );
});

test("new learning surfaces fit mobile screens and have no serious accessibility violations", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  for (const route of [
    "/studio",
    "/studio?tab=planner",
    "/studio?tab=modes",
    "/studio?tab=paths",
    "/studio?tab=review",
    "/studio?tab=collections",
    `/studio/${concept.id}?mode=order`,
    "/practice",
  ]) {
    await page.goto(route);
    await expect(page.locator("h1")).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
      .toBe(true);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(
      results.violations.filter((violation) =>
        ["serious", "critical"].includes(violation.impact ?? ""),
      ),
      route,
    ).toEqual([]);
  }
});

test("bad concept routes and empty study sessions give useful exits", async ({ page }) => {
  const result = await page.goto("/studio/not-a-real-concept");
  expect(result?.status()).toBe(404);
  await page.goto("/studio/session?items=bad:quiz");
  await expect(page.getByRole("heading", { name: "Build a session first" })).toBeVisible();
});
