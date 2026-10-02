/**
 * Accessibility (SPEC 5.18, 10): axe reports no serious or critical issues on the lesson player
 * and the project workspace, in both themes, including an exercise section and a practice step.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { openLesson, openWorkspace, sampleLesson, sampleProject } from "./workspace-helpers";

test.describe.configure({ timeout: 180_000 });

async function serious(page: Page) {
  // Learner previews are sandboxed frames with their own content; axe checks the app.
  const results = await new AxeBuilder({ page }).exclude("iframe").analyze();
  return results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`);
}

for (const theme of ["light", "dark"] as const) {
  test.describe(`${theme} theme`, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript((t) => {
        try {
          localStorage.setItem("hoist-theme", t);
        } catch {
          // ignore
        }
      }, theme);
    });

    test("the lesson player has no serious or critical axe violations", async ({ page }) => {
      const lesson = sampleLesson();
      await openLesson(page, `/lessons/${lesson.track}/${lesson.slug}`);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await page.getByRole("button", { name: "Run", exact: true }).click();
      await expect(page.getByTestId("console-output")).not.toContainText("Nothing printed yet");
      expect(await serious(page)).toEqual([]);
      // An exercise section with its editor, hints and feedback.
      await page.getByTestId("continue").click();
      await page.waitForFunction(() => !!window.__hoistEditor, null, { timeout: 60_000 });
      await page.getByRole("button", { name: "Check", exact: true }).click();
      await expect(page.getByTestId("first-failure")).toBeVisible({ timeout: 60_000 });
      await page.getByRole("button", { name: /Show a hint/ }).click();
      expect(await serious(page)).toEqual([]);
    });

    test("the project workspace has no serious or critical axe violations", async ({ page }) => {
      const project = sampleProject();
      await openWorkspace(page, project.slug);
      await page.waitForFunction(() => !!window.__hoistEditor, null, { timeout: 60_000 });
      expect(await serious(page)).toEqual([]);
      const practice = project.steps.findIndex((s) => s.kind === "practice");
      for (let i = 0; i < practice; i++) await page.getByTestId("next-step").click();
      await page.getByTestId("check").click();
      await expect(page.getByTestId("first-failure")).toBeVisible({ timeout: 60_000 });
      await page.getByRole("tab", { name: "Tests" }).click();
      expect(await serious(page)).toEqual([]);
      await page.getByTestId("open-steps").click();
      await expect(page.getByRole("dialog", { name: "Steps" })).toBeVisible();
      expect(await serious(page)).toEqual([]);
    });
  });
}
