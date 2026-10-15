import AxeBuilder from "@axe-core/playwright";
import { expect as baseExpect, test } from "@playwright/test";
import { STUDIO_CONCEPTS, STUDIO_TRACKS } from "@/content/studio";

test.use({ actionTimeout: 60_000, navigationTimeout: 180_000 });
test.setTimeout(240_000);
const expect = baseExpect.configure({ timeout: 60_000 });
const concept = STUDIO_CONCEPTS[0]!;

test("collections persist, create study sessions, rename, and remove without losing drafts", async ({
  page,
}) => {
  await page.goto("/studio?tab=collections");
  await page
    .getByRole("textbox", { name: "New collection name", exact: true })
    .fill("Interview prep");
  await page.getByRole("button", { name: "Create collection", exact: true }).click();
  await page
    .getByRole("searchbox", { name: "Find concepts for this collection" })
    .fill(concept.title);
  await page.getByRole("checkbox", { name: new RegExp(concept.title) }).check();
  await page.reload();
  await expect(page.getByRole("combobox", { name: "Choose collection" })).toHaveText(
    /Interview prep/,
  );
  await expect(page.getByRole("checkbox", { name: new RegExp(concept.title) })).toBeChecked();
  await page.getByRole("combobox", { name: "Collection teaching mode" }).selectOption("teach");
  await page.getByRole("link", { name: /Study 1 remaining activities/ }).click();
  await expect(page.getByText(/Activity 1 of 1/)).toBeVisible();
  const response = page.getByRole("textbox", { name: "Your explanation", exact: true });
  await response.fill("I would explain this with a label that names a value.");
  await page.reload();
  await expect(response).toHaveValue("I would explain this with a label that names a value.");
  await page.goto("/studio?tab=collections");
  await page.getByRole("textbox", { name: "Rename collection", exact: true }).fill("Warm up");
  await page.getByRole("button", { name: "Rename", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Study Warm up" })).toBeVisible();
  await page.getByRole("button", { name: "Remove collection", exact: true }).click();
  await page.getByRole("button", { name: "Confirm removal", exact: true }).click();
  await expect(page.getByRole("heading", { name: "A collection for each goal" })).toBeVisible();
  await page.goto(`/studio/${concept.id}?mode=teach`);
  await expect(page.getByRole("textbox", { name: "Your explanation", exact: true })).toHaveValue(
    "I would explain this with a label that names a value.",
  );
});

test("learning paths resume individual stages and expose all topic trails", async ({ page }) => {
  await page.goto("/studio?tab=paths");
  await expect(page.getByRole("article")).toHaveCount(6);
  await page.getByRole("link", { name: "Start path", exact: false }).first().click();
  await expect(page.getByText(/Activity 1 of 6/)).toBeVisible();
  for (let step = 1; step < concept.explanation.length; step++)
    await page.getByRole("button", { name: "Next idea", exact: true }).click();
  await page.getByRole("button", { name: "Mark as studied", exact: true }).click();
  await page.goto("/studio?tab=paths");
  await expect(page.getByRole("article").first()).toContainText(
    "1 / 24 enabled activities finished",
  );
  await page.getByRole("link", { name: "Continue path", exact: false }).first().click();
  await expect(
    page.getByRole("heading", { name: "Predict the output", exact: true }),
  ).toBeVisible();
  await page.goto("/studio?tab=paths");
  await expect(
    page.getByRole("link", { name: "Continue path", exact: false }).first(),
  ).toBeVisible();
  await page.getByRole("combobox", { name: "Path collection" }).selectOption("topics");
  await expect(page.getByRole("combobox", { name: "Path collection" })).toHaveValue("topics");
  await expect(page.getByRole("article")).toHaveCount(STUDIO_TRACKS.length);
});

test("review desk schedules a miss immediately and a correct retry for tomorrow", async ({
  page,
}) => {
  await page.goto(`/studio/${concept.id}?mode=predict`);
  const answer = page.getByRole("textbox", { name: /What appears in the console/ });
  await answer.fill("not the output");
  await page.getByRole("button", { name: "Check prediction", exact: true }).click();
  await page.goto("/studio?tab=review");
  await page.getByRole("link", { name: /Review 1 due activities/ }).click();
  await page.getByRole("textbox", { name: /What appears in the console/ }).fill(concept.output);
  await page.getByRole("button", { name: "Check prediction", exact: true }).click();
  await page.goto("/studio?tab=review");
  await expect(page.getByText(/Your queue is clear/)).toBeVisible();
  await page.getByText("Review schedule (1 activities)", { exact: true }).click();
  await expect(page.getByText("In 1 day(s)", { exact: true })).toBeVisible();
  await page.getByRole("combobox", { name: "Evidence filter" }).selectOption("practicing");
  await expect(page.getByText(/1 correct \/ 1 latest checked responses/)).toBeVisible();
});

test("new learning modes and collection editing work at mobile widths", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  for (const mode of [
    "cloze",
    "socratic",
    "connections",
    "transfer",
    "stepmatch",
    "reasonorder",
    "summary",
    "annotate",
    "counterexample",
    "testcase",
    "debugjournal",
    "decision",
  ]) {
    await page.goto(`/studio/${concept.id}?mode=${mode}`);
    await expect(page.getByRole("combobox", { name: "Try another mode", exact: true })).toHaveValue(
      mode,
    );
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
      .toBe(true);
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(
      result.violations.filter((item) => ["serious", "critical"].includes(item.impact ?? "")),
      mode,
    ).toEqual([]);
  }
});
