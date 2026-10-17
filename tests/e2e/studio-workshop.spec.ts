import AxeBuilder from "@axe-core/playwright";
import { expect as baseExpect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { STUDIO_CONCEPTS } from "@/content/studio";
import { EMPTY_STUDIO } from "@/lib/studio/data";

test.use({ actionTimeout: 60_000, navigationTimeout: 180_000 });
test.setTimeout(240_000);
const expect = baseExpect.configure({ timeout: 60_000 });
const concept = STUDIO_CONCEPTS[0]!;

test("personal courses save ordered teaching stages and continue after reload", async ({
  page,
}) => {
  await page.goto("/studio?tab=workshop");
  await page
    .getByRole("textbox", { name: "Course name", exact: true })
    .fill("My fundamentals course");
  await page.getByRole("searchbox", { name: "Find concepts", exact: true }).fill(concept.title);
  await page.getByRole("checkbox", { name: concept.title, exact: true }).check();
  await page.getByRole("checkbox", { name: "Project brief", exact: true }).uncheck();
  await page.getByRole("button", { name: "Save course", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Course saved");
  await page.reload();
  const saved = page.getByRole("article").filter({ hasText: "My fundamentals course" });
  await expect(saved).toContainText("0 / 2 enabled activities completed");
  const href = await saved.getByRole("link", { name: "Continue course" }).getAttribute("href");
  expect(decodeURIComponent(href!)).toContain(`${concept.id}:walkthrough,${concept.id}:quiz`);
  await saved.getByRole("button", { name: "Edit course" }).click();
  await expect(page.getByRole("textbox", { name: "Course name", exact: true })).toHaveValue(
    "My fundamentals course",
  );
  await page.getByRole("button", { name: "Cancel editing" }).click();
  await saved.getByRole("link", { name: "Continue course" }).click();
  await expect(page.getByText("Activity 1 of 2", { exact: false })).toBeVisible();
});

test("mistake reflections persist without changing checked results", async ({ page }) => {
  await page.addInitScript(
    ({ seed, id }) => {
      if (!localStorage.getItem("hoist:studio:v1"))
        localStorage.setItem(
          "hoist:studio:v1",
          JSON.stringify({
            ...seed,
            attempts: [
              { conceptId: id, modeId: "quiz", outcome: "incorrect", at: "2026-01-01T00:00:00Z" },
            ],
          }),
        );
    },
    { seed: EMPTY_STUDIO, id: concept.id },
  );
  await page.goto("/studio?tab=workshop&tool=mistakes");
  await page
    .getByRole("textbox", { name: `Reflection on ${concept.title}`, exact: true })
    .fill("Trace the values before guessing.");
  // Resolving removes this row from the unresolved filter immediately.
  await page.getByRole("checkbox", { name: "I have reviewed this reflection" }).click();
  await page.reload();
  await page.getByRole("checkbox", { name: "Include resolved reflections" }).check();
  await expect(page.getByRole("textbox", { name: `Reflection on ${concept.title}` })).toHaveValue(
    "Trace the values before guessing.",
  );
  const data = await page.evaluate(() => JSON.parse(localStorage.getItem("hoist:studio:v1")!));
  expect(data.workspace.reflections[concept.id]).toMatchObject({
    text: "Trace the values before guessing.",
    resolved: true,
  });
  expect(data.attempts[0].outcome).toBe("incorrect");
});

test("experiment decisions persist and generate the selected teaching sequence", async ({
  page,
}) => {
  await page.goto("/studio?tab=workshop&tool=experiments");
  await page
    .getByRole("textbox", { name: "Experiment name", exact: true })
    .fill("Prediction then teaching");
  await page
    .getByRole("textbox", { name: "What do you want to find out?" })
    .fill("Does explaining after prediction expose my gaps?");
  await page.getByRole("button", { name: "Add experiment", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Observations for Prediction then teaching" })
    .fill("Keep the short explanation stage.");
  await page
    .getByRole("combobox", { name: "Decision for Prediction then teaching" })
    .selectOption("keep");
  await page.reload();
  await expect(
    page.getByRole("combobox", { name: "Decision for Prediction then teaching" }),
  ).toHaveValue("keep");
  await expect(
    page.getByRole("textbox", { name: "Observations for Prediction then teaching" }),
  ).toHaveValue("Keep the short explanation stage.");
  const href = await page.getByRole("link", { name: "Try this experiment" }).getAttribute("href");
  expect(
    decodeURIComponent(href!)
      .split("items=")[1]!
      .split(",")
      .map((item) => item.split(":")[1]),
  ).toEqual(["predict", "teach", "predict", "teach", "predict", "teach"]);
});

test("study sheets separate questions and references and support print media", async ({ page }) => {
  await page.goto("/studio?tab=workshop&tool=sheets");
  await page.getByRole("searchbox", { name: "Find concepts", exact: true }).fill(concept.title);
  await page.getByRole("checkbox", { name: concept.title, exact: true }).check();
  await page.getByRole("link", { name: "Open question sheet" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Study question sheet");
  await expect(page.getByText("Space for your recall response")).toBeAttached();
  await page.getByRole("link", { name: "Open reference sheet" }).click();
  await expect(page.getByText(concept.recall.answer, { exact: true })).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("button", { name: "Print or save PDF" })).toBeHidden();
  await expect(page.getByRole("heading", { name: "Study reference sheet" })).toBeVisible();
});

test("recall decks support keyboard assessment, bounded retries, and saved outcomes", async ({
  page,
}) => {
  await page.goto("/studio/cards");
  await page.getByRole("combobox", { name: "Deck topic" }).selectOption("foundations");
  await page.getByRole("button", { name: "Start deck" }).click();
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "Need another look (1)" })).toBeVisible();
  await page.keyboard.press("1");
  await expect(page.getByRole("status")).toContainText("Card 2 of 7");
  for (let index = 1; index < 7; index++) {
    await page.keyboard.press("Space");
    await page.keyboard.press("2");
  }
  await expect(page.getByRole("heading", { name: "Deck complete" })).toBeVisible();
  const data = await page.evaluate(() => JSON.parse(localStorage.getItem("hoist:studio:v1")!));
  expect(data.attempts).toHaveLength(7);
  expect(
    data.attempts.every(
      (a: { modeId: string; outcome: string }) => a.modeId === "recall" && a.outcome !== "correct",
    ),
  ).toBe(true);
});

test("workshop tools fit mobile screens and portfolio download works", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await mkdir("playwright-report", { recursive: true });
  for (const tool of ["courses", "mistakes", "explore", "experiments", "sheets", "portfolio"]) {
    await page.goto(`/studio?tab=workshop&tool=${tool}`);
    await expect(page.getByRole("heading", { name: "Your study workshop" })).toBeVisible();
    await expect(page.getByText("Loading your saved workshop…")).toHaveCount(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(0);
    const audit = await new AxeBuilder({ page }).analyze();
    expect(
      audit.violations.filter((v) => v.impact === "serious" || v.impact === "critical"),
    ).toEqual([]);
    if (tool === "courses")
      await page.screenshot({
        path: "playwright-report/studio-workshop-mobile.png",
        fullPage: true,
      });
  }
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download learning portfolio" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("hoist-learning-portfolio.md");
  await page.goto("/studio/cards");
  await expect(page.getByRole("heading", { name: "Flashcard decks" })).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(0);
  await page.screenshot({ path: "playwright-report/studio-cards-mobile.png", fullPage: true });
});
