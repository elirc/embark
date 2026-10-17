/**
 * Milestone 4 "done when", project half: a guest builds the sample project (constellation-map)
 * from step 1 to the finish screen with the mouse, entering each step's solution files through
 * the dev-only editor hook. Also: hints one at a time, solution reveal halving XP, and a
 * ReferenceError explained with its line highlighted.
 */
import { expect, test } from "@playwright/test";
import { openWorkspace, sampleProject, setDoc, trackConsoleErrors } from "./workspace-helpers";

test.describe.configure({ timeout: 300_000 });

test("a guest builds the sample project from step 1 to the finish screen", async ({ page }) => {
  const errors = trackConsoleErrors(page);
  const project = sampleProject();
  await openWorkspace(page, project.slug);
  const totalTasks = project.steps.reduce((n, s) => n + s.tasks.length, 0);

  for (const [index, step] of project.steps.entries()) {
    await expect(page.getByTestId("step-title")).toHaveText(step.title);
    await expect(page.getByTestId("instructions")).toContainText(
      `Step ${index + 1} of ${project.steps.length}`,
    );
    if (step.example && index === 2) {
      // "What you are building": the finished chart runs as an example.
      const example = page.getByTestId("example-runner");
      await example.getByRole("button", { name: "Run", exact: true }).click();
      await expect(example.getByTestId("canvas-description")).toContainText(/circle|line/i, {
        timeout: 30_000,
      });
    }
    if (step.tasks.length > 0) {
      await expect(page.getByTestId("next-step")).toBeDisabled();
      for (const [file, text] of Object.entries(step.filesAfter)) await setDoc(page, file, text);
      for (const task of step.tasks) {
        await page.getByTestId("check").click();
        await expect(page.locator(`[data-task="${task.id}"]`)).toHaveAttribute(
          "data-done",
          "true",
          {
            timeout: 60_000,
          },
        );
      }
      await expect(page.getByTestId("step-passed")).toBeVisible();
      // The canvas shows the learner's drawing with a text description.
      await expect(
        page.getByTestId("result-pane").getByTestId("canvas-description"),
      ).not.toHaveText(/Run the code|Nothing drawn/);
    }
    if (index < project.steps.length - 1) await page.getByTestId("next-step").click();
  }

  await expect(page.getByText(`${totalTasks * 10} XP`)).toBeVisible();
  await page.getByTestId("finish").click();
  const finish = page.getByTestId("finish-screen");
  await expect(finish).toBeVisible();
  await expect(finish.getByTestId("finish-xp")).toHaveText(
    `${totalTasks * 10 + 200} XP earned in this project.`,
  );
  for (const idea of project.extensions) await expect(finish.getByText(idea)).toBeVisible();
  await expect(finish.getByTestId("share-playground")).toHaveAttribute(
    "href",
    /^\/playground#v1\.[A-Za-z0-9_-]+$/,
  );
  await expect(finish.getByRole("link", { name: /Back to/ })).toHaveAttribute(
    "href",
    `/tracks/${project.track}`,
  );
  await expect(finish.getByTestId("canvas-description")).toContainText(/circle/i, {
    timeout: 30_000,
  });
  await expect(finish.getByTestId("console-output")).toContainText("The Lantern: 5 stars");

  // The step drawer lists every step with its completion state.
  await finish.getByRole("button", { name: "Back to the steps" }).click();
  // The result pane mounts afresh: its drawing comes back in a live frame (review pass, agent
  // A: it used to stay blank because the old sandbox kept drawing into the detached pane).
  const result = page.getByTestId("result-pane");
  await expect(result.locator("iframe")).toHaveCount(1, { timeout: 30_000 });
  await expect(result.getByTestId("canvas-description")).toContainText(/circle/i, {
    timeout: 30_000,
  });
  await page.getByTestId("open-steps").click();
  const drawer = page.getByTestId("step-drawer");
  await expect(drawer.getByRole("button")).toHaveCount(project.steps.length);
  await expect(drawer.getByRole("button", { name: /The first lines, done/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test("hints reveal one at a time and revealing the solution halves the XP", async ({ page }) => {
  const project = sampleProject();
  const practice = project.steps.findIndex((s) => s.kind === "practice");
  const step = project.steps[practice]!;
  await openWorkspace(page, project.slug);
  for (let i = 0; i < practice; i++) await page.getByTestId("next-step").click();
  await expect(page.getByTestId("step-title")).toHaveText(step.title);

  const hints = page.getByTestId("hint");
  await expect(hints).toHaveCount(0);
  for (let i = 1; i <= 3; i++) {
    await page
      .getByRole("button", { name: i === 1 ? /Show a hint/ : /Show the next hint/ })
      .click();
    await expect(hints).toHaveCount(i);
  }
  await expect(page.getByRole("button", { name: /Show the next hint/ })).toHaveCount(0);

  // Checking empty code fails with a specific, neutral message; the Tests tab lists the checks.
  await page.getByTestId("check").click();
  await expect(page.getByTestId("first-failure")).toContainText("Found:");
  await page.getByRole("tab", { name: "Tests" }).click();
  await expect(page.getByTestId("tests-tab").locator('[data-pass="false"]')).toHaveCount(1);

  // Reveal: confirm, compare side by side, take the solution, then check at half XP.
  await page.getByRole("button", { name: "Reveal the solution" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Reveal the solution" }).click();
  const compare = page.getByRole("dialog", { name: /Compare main.js/ });
  await expect(compare.getByTestId("diff-view")).toBeVisible();
  await compare.getByRole("button", { name: "Use the solution code" }).click();
  for (const task of step.tasks) {
    await page.getByTestId("check").click();
    await expect(page.locator(`[data-task="${task.id}"]`)).toHaveAttribute("data-done", "true", {
      timeout: 60_000,
    });
  }
  await expect(page.getByText(`${step.tasks.length * 5} XP`, { exact: true })).toBeVisible();
  // Compare stays available after passing (in the editor's "More" menu).
  await page.getByRole("button", { name: "More actions" }).click();
  await page.getByRole("menuitem", { name: "Compare with solution" }).click();
  await expect(page.getByTestId("diff-view")).toBeVisible();
});

test("a ReferenceError is explained and its line highlighted", async ({ page }) => {
  const project = sampleProject();
  const practice = project.steps.findIndex((s) => s.kind === "practice");
  await openWorkspace(page, project.slug);
  for (let i = 0; i < practice; i++) await page.getByTestId("next-step").click();
  const header = project.initialFiles["main.js"]!;
  await setDoc(
    page,
    "main.js",
    `${header}import { move } from "hoist/pen";\n\nmove(40);\nmvoe(40);\n`,
  );
  await page.getByRole("tab", { name: /Console/ }).click();
  const card = page.getByTestId("error-card");
  await expect(card).toBeVisible({ timeout: 30_000 });
  await expect(card).toContainText("ReferenceError");
  await expect(card).toContainText("Likely cause");
  await expect(page.locator(".cm-hoist-error-line")).toHaveAttribute("data-error-line", "6");
  await expect(page.locator(".cm-hoist-error-marker")).toBeVisible();

  // Scaffold lines are read only: typing on line 1 changes nothing.
  await page.locator(".cm-line").first().click();
  await page.keyboard.press("Home");
  await page.keyboard.type("xyz");
  await expect
    .poll(() => page.evaluate(() => window.__hoistEditor!.getDoc("main.js")))
    .not.toContain("xyz");
  expect(await page.evaluate(() => window.__hoistEditor!.getDoc("main.js"))).toMatch(
    /^\/\/ Constellation/,
  );
  await expect(page.locator(".cm-hoist-readonly-label")).toHaveText("scaffold — read only");

  // Format tidies the code (the locked lines stay as they are).
  await setDoc(page, "main.js", `${header}import {move} from "hoist/pen"\nmove( 40 )\n`);
  await page.getByRole("button", { name: "Format" }).click();
  await expect
    .poll(() => page.evaluate(() => window.__hoistEditor!.getDoc("main.js")))
    .toBe(`${header}import { move } from "hoist/pen";\nmove(40);\n`);

  // Reset step (in the editor's "More" menu) asks first, then restores the step's starting
  // files (undoable).
  await page.getByRole("button", { name: "More actions" }).click();
  await page.getByRole("menuitem", { name: "Reset step" }).click();
  await page
    .getByRole("dialog", { name: "Reset this step?" })
    .getByRole("button", { name: "Reset step" })
    .click();
  await expect
    .poll(() => page.evaluate(() => window.__hoistEditor!.getDoc("main.js")))
    .toBe(header);
});
