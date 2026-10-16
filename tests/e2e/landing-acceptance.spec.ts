/**
 * Milestone 5 "done when" (SPEC 9, 10 "Product"): a fresh guest lands on `/`, edits the live
 * editor and sees the canvas change, completes the three-task mini tutorial with real checks,
 * takes the offered first project, reads its overview, starts the build, completes the first
 * practice step, and back on the overview sees "Continue" with the next step marked.
 * Code goes in through the dev-only editor hook (`window.__hoistEditor`).
 */
import { expect, test } from "@playwright/test";
import { TUTORIAL_STARTER, TUTORIAL_TASKS } from "@/lib/landing/tutorial";
import {
  activateLandingEditor,
  sampleProject,
  setDoc,
  trackConsoleErrors,
  waitForEditor,
} from "./workspace-helpers";

test.describe.configure({ timeout: 300_000 });

test("a fresh guest goes from the landing editor through the first project's first step", async ({
  page,
}) => {
  const errors = trackConsoleErrors(page);
  const project = sampleProject();

  // Land: the prose, the starter code and its drawing are there at once (static first paint);
  // the real editor arrives when the visitor shows up (milestone 12, performance round 2).
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: /Learn JavaScript by building/ }),
  ).toBeVisible();
  const tryIt = page.getByTestId("try-it");
  const description = tryIt.getByTestId("canvas-description");
  await expect(description).toHaveText("Pen drew a line, 60 px long, in black.", {
    timeout: 60_000,
  });
  await activateLandingEditor(page);

  // Edit the code: the canvas redraws on its own (400 ms live preview).
  await setDoc(page, "main.js", TUTORIAL_STARTER.replace("move(60)", "move(80)"));
  await expect(description).toHaveText("Pen drew a line, 80 px long, in black.");

  // A wrong answer gets the task's own message, never a bare "wrong".
  await page.getByTestId("tutorial-check").click();
  await expect(page.getByTestId("first-failure")).toContainText("move(100)", { timeout: 60_000 });
  await expect(page.getByTestId("first-failure")).toContainText("Found:");

  // The three tasks, each checked for real.
  for (const task of TUTORIAL_TASKS) {
    await expect(page.getByTestId("tutorial-task-text")).toContainText(
      task.text.replace(/`/g, "").slice(0, 20),
    );
    await setDoc(page, "main.js", task.solution);
    await page.getByTestId("tutorial-check").click();
    await expect(tryIt.locator(`li[data-task="${task.id}"]`)).toHaveAttribute("data-done", "true", {
      timeout: 60_000,
    });
  }
  await expect(description).toContainText("square");
  await expect(tryIt).toHaveAttribute("data-done", "3");

  // Finishing offers the first project.
  const offer = page.getByTestId("start-first-project");
  await expect(offer).toBeVisible();
  await expect(offer).toBeFocused();
  await offer.click();
  await expect(page).toHaveURL(new RegExp(`/projects/${project.slug}$`), { timeout: 60_000 });

  // The overview: title, stats, pitch, live preview, every step, prerequisites, Start.
  await expect(page.getByRole("heading", { level: 1, name: project.title })).toBeVisible();
  await expect(page.getByTestId("project-pitch")).toHaveText(project.pitch);
  await expect(page.getByTestId("step-list").locator("li")).toHaveCount(project.steps.length);
  await expect(page.getByTestId("project-preview").getByTestId("canvas-description")).toContainText(
    "Pen drew",
    { timeout: 60_000 },
  );
  await expect(page.getByText("Progress saves on this device. An account keeps it.")).toBeVisible();
  await expect(page.getByTestId("step-list")).toHaveAttribute("data-loaded", "true");
  await expect(page.locator(`[data-step="${project.steps[0]!.id}"]`)).toHaveAttribute(
    "data-next",
    "true",
  );
  const start = page.getByTestId("project-start-button");
  await expect(start).toHaveText("Start the project");
  await start.click();

  // The build: through the intro steps, then the first practice step's tasks.
  await expect(page).toHaveURL(new RegExp(`/projects/${project.slug}/build$`), { timeout: 60_000 });
  await expect(page.getByTestId("workspace")).toHaveAttribute("data-ready", "true", {
    timeout: 60_000,
  });
  const practice = project.steps.findIndex((s) => s.kind === "practice");
  const step = project.steps[practice]!;
  for (let i = 0; i < practice; i++) await page.getByTestId("next-step").click();
  await expect(page.getByTestId("step-title")).toHaveText(step.title);
  await setDoc(page, "main.js", step.filesAfter["main.js"]!);
  for (const task of step.tasks) {
    await page.getByTestId("check").click();
    await expect(page.locator(`[data-task="${task.id}"]`)).toHaveAttribute("data-done", "true", {
      timeout: 60_000,
    });
  }
  const after = project.steps[practice + 1]!;
  await page.getByTestId("next-step").click();
  await expect(page.getByTestId("step-title")).toHaveText(after.title);

  // Back on the overview: Continue, with the next step marked and the finished step ticked.
  await expect(async () => {
    await page.goto(`/projects/${project.slug}`);
    await expect(page.getByTestId("project-start")).toHaveAttribute("data-loaded", "true");
    await expect(page.getByTestId("project-start-button")).toHaveText("Continue", {
      timeout: 2_000,
    });
    await expect(page.locator(`[data-step="${after.id}"]`)).toHaveAttribute("data-next", "true", {
      timeout: 2_000,
    });
  }).toPass({ timeout: 60_000 });
  await expect(page.locator(`[data-step="${step.id}"]`)).toHaveAttribute("data-done", "true");
  await expect(page.getByTestId("project-next-line")).toHaveText(
    `Next: step ${practice + 2}, ${after.title}`,
  );
  await expect(page.getByTestId("next-step-marker")).toHaveCount(1);

  // Continue reopens the workspace on that step.
  await page.getByTestId("project-start-button").click();
  await expect(page.getByTestId("step-title")).toHaveText(after.title, { timeout: 60_000 });

  expect(errors).toEqual([]);
});

test("the tutorial keeps the visitor's place across a reload", async ({ page }) => {
  await page.goto("/");
  await activateLandingEditor(page);
  await setDoc(page, "main.js", TUTORIAL_TASKS[0]!.solution);
  await page.getByTestId("tutorial-check").click();
  await expect(page.getByTestId("try-it")).toHaveAttribute("data-done", "1", { timeout: 60_000 });
  await page.reload();
  await waitForEditor(page);
  await expect(page.getByTestId("try-it")).toHaveAttribute("data-done", "1");
  await expect(page.locator(`li[data-task="${TUTORIAL_TASKS[0]!.id}"]`)).toHaveAttribute(
    "data-done",
    "true",
  );
  expect(await page.evaluate(() => window.__hoistEditor!.getDoc("main.js"))).toBe(
    TUTORIAL_TASKS[0]!.solution,
  );
  // Hints come one at a time for the current task.
  await page.getByRole("button", { name: /Show a hint/ }).click();
  await expect(page.getByTestId("hint")).toHaveCount(1);
  await expect(page.getByTestId("hint")).toContainText(/corner/);
});

// Regression (production build): the editor and its language were imported side by side, and
// the language's chunk could be evaluated before the CodeMirror view's chunk had arrived ("module
// factory is not available"). The load failed about half the time, the page had already stopped
// listening for visitors, and moving the mouse never brought the editor in. Each attempt is a
// fresh context (cold cache), so the race is run again every time.
test("moving the mouse brings the real editor in on every fresh visit", async ({ browser }) => {
  for (let attempt = 1; attempt <= 5; attempt++) {
    const context = await browser.newContext();
    const page = await context.newPage();
    const errors = trackConsoleErrors(page);
    await page.goto("/");
    const editor = page.getByTestId("landing-editor");
    let step = 0;
    await expect(async () => {
      step++;
      await editor.hover({ position: { x: 10 + (step % 5) * 7, y: 10 + (step % 3) * 7 } });
      await expect(editor).toHaveAttribute("data-editor", "ready", { timeout: 5_000 });
    }, `attempt ${attempt}: the editor arrives`).toPass({ timeout: 60_000 });
    await expect(editor.locator(".cm-content")).toBeAttached();
    expect(errors, `attempt ${attempt}`).toEqual([]);
    await context.close();
  }
});
