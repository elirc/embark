/**
 * SPEC 10 "A guest ... closes the browser, returns, and resumes at the same step with code
 * intact": progress and code live in IndexedDB; a new browser context with the same storage
 * state reopens the same step with the same files.
 */
import { expect, test } from "@playwright/test";
import { getDoc, openWorkspace, sampleProject, setDoc } from "./workspace-helpers";

test.describe.configure({ timeout: 240_000 });

test("reloading mid-project resumes the same step with the code intact", async ({ browser }) => {
  const project = sampleProject();
  const practice = project.steps
    .map((s, i) => (s.kind === "practice" ? i : -1))
    .filter((i) => i >= 0);
  const [first, second] = practice as [number, number];

  const context = await browser.newContext();
  const page = await context.newPage();
  await openWorkspace(page, project.slug);
  for (let i = 0; i < first; i++) await page.getByTestId("next-step").click();
  const step = project.steps[first]!;
  await setDoc(page, "main.js", step.filesAfter["main.js"]!);
  for (const task of step.tasks) {
    await page.getByTestId("check").click();
    await expect(page.locator(`[data-task="${task.id}"]`)).toHaveAttribute("data-done", "true", {
      timeout: 60_000,
    });
  }
  for (let i = first; i < second; i++) await page.getByTestId("next-step").click();
  const target = project.steps[second]!;
  await expect(page.getByTestId("step-title")).toHaveText(target.title);

  // Half-finished work on the second practice step.
  const draft = `${step.filesAfter["main.js"]!}// still working on it\nmove(40);\n`;
  await setDoc(page, "main.js", draft);
  // Autosave runs 300 ms after the last change.
  await page.waitForTimeout(800);
  const state = await context.storageState({ indexedDB: true });
  await context.close();

  const next = await browser.newContext({ storageState: state });
  const again = await next.newPage();
  await openWorkspace(again, project.slug);
  await expect(again.getByTestId("step-title")).toHaveText(target.title);
  await expect(again.getByTestId("workspace")).toHaveAttribute("data-step", target.id);
  await expect.poll(() => getDoc(again, "main.js"), { timeout: 60_000 }).toBe(draft);
  // Earlier tasks are still done, and the step before is reachable.
  await again.getByTestId("open-steps").click();
  await expect(
    again.getByRole("dialog").getByRole("button", { name: new RegExp(`${step.title}, done`) }),
  ).toBeVisible();
  await next.close();
});
