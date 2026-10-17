/**
 * SPEC 5.18: below 900 px the workspace becomes tabs (Instructions, Code, Result) with a sticky
 * Check button, and everything works at 360 px without horizontal scrolling.
 */
import { expect, test, type Page } from "@playwright/test";
import {
  openLesson,
  openWorkspace,
  sampleLesson,
  sampleProject,
  setDoc,
} from "./workspace-helpers";

test.describe.configure({ timeout: 180_000 });
test.use({ viewport: { width: 360, height: 740 } });

async function noHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

test("the workspace works at 360 px with tabs and a sticky Check", async ({ page }) => {
  const project = sampleProject();
  const practice = project.steps.findIndex((s) => s.kind === "practice");
  const step = project.steps[practice]!;
  await openWorkspace(page, project.slug);

  const tabs = page.getByRole("tablist", { name: "Workspace" });
  await expect(tabs.getByRole("tab")).toHaveText(["Instructions", "Code", "Result"]);
  await expect(page.getByTestId("instructions")).toBeVisible();
  await expect(page.getByTestId("editor-pane")).toBeHidden();
  await noHorizontalScroll(page);

  // Steps through the sticky bar's Next button, the only one shown below 900 px (review pass).
  for (let i = 0; i < practice; i++) {
    await expect(page.getByRole("button", { name: "Next step" })).toHaveCount(1);
    await page.getByRole("button", { name: "Next step" }).click();
  }
  await expect(page.getByTestId("step-title")).toHaveText(step.title);

  await tabs.getByRole("tab", { name: "Code" }).click();
  await expect(page.getByTestId("editor-pane")).toBeVisible();
  await expect(page.getByTestId("instructions")).toBeHidden();

  // Review pass: a check from the Code tab says it is busy, then shows its verdict in the bar.
  const sticky = page.getByTestId("sticky-check");
  await expect(sticky).toBeVisible();
  await sticky.click();
  await expect(page.getByTestId("sticky-verdict")).toContainText("Not yet:", { timeout: 60_000 });
  await expect(sticky).toHaveText("Check");
  await page.getByTestId("sticky-verdict").getByRole("button", { name: "Details" }).click();
  await expect(page.getByTestId("first-failure")).toBeVisible();
  await tabs.getByRole("tab", { name: "Code" }).click();

  await setDoc(page, "main.js", step.filesAfter["main.js"]!);
  for (const task of step.tasks) {
    await sticky.click();
    await expect(page.locator(`[data-task="${task.id}"]`)).toHaveAttribute("data-done", "true", {
      timeout: 60_000,
    });
  }
  await tabs.getByRole("tab", { name: "Result" }).click();
  await expect(page.getByTestId("result-pane").getByTestId("canvas-description")).toContainText(
    /line/i,
  );
  await noHorizontalScroll(page);
  await tabs.getByRole("tab", { name: "Instructions" }).click();
  await expect(page.getByTestId("step-passed")).toBeVisible();
  await noHorizontalScroll(page);
});

test("the lesson player works at 360 px with Read and Try tabs", async ({ page }) => {
  const lesson = sampleLesson();
  await openLesson(page, `/lessons/${lesson.track}/${lesson.slug}`);
  await noHorizontalScroll(page);
  const tabs = page.getByRole("tablist", { name: "Section" });
  await expect(tabs.getByRole("tab")).toHaveText(["Read", "Try"]);
  await tabs.getByRole("tab", { name: "Try" }).click();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.getByTestId("console-output")).not.toContainText("Nothing printed yet");
  await noHorizontalScroll(page);
  await page.getByTestId("continue").click();
  await tabs.getByRole("tab", { name: "Try" }).click();
  await expect(page.getByRole("button", { name: "Check", exact: true })).toBeVisible();
  await noHorizontalScroll(page);
});
