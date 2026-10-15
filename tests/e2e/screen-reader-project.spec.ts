/**
 * Milestone 12 (SPEC 10 Quality): the first project is completable with a screen reader. The
 * test drives constellation-map from step 1 to the finish screen by keyboard only and, at each
 * step, asserts what a screen reader would get: named landmarks and controls (roles and
 * accessible names), the current step announced through a heading and aria-current, check
 * results announced in a live region, focus moving to the step heading after "Next step", and
 * an ARIA snapshot of the workspace with its Instructions, Code and Result regions.
 *
 * Code goes in through the dev editor hook (workspace-helpers.setDoc), as typing a whole file
 * character by character would only test CodeMirror.
 */
import { test, type Page } from "@playwright/test";
import { expect, openWorkspaceSlow, SLOW_SERVER } from "./a11y-helpers";
import { sampleProject, setDoc, tabTo } from "./workspace-helpers";

test.describe.configure({ timeout: 1_200_000 });
test.use(SLOW_SERVER);

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Every polite or assertive live region's text, joined (what a screen reader would announce). */
async function announcements(page: Page): Promise<string> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll("[aria-live], [role=status], [role=alert], [role=log]"))
      .filter((el) => el.getAttribute("aria-live") !== "off")
      .map((el) => el.textContent?.replace(/\s+/g, " ").trim() ?? "")
      .filter(Boolean)
      .join(" | "),
  );
}

test("constellation-map from step 1 to the finish screen, as a screen reader user", async ({
  page,
}) => {
  const project = sampleProject();
  /** The page heading's accessible name: the title, then the hidden "Step n of m: title". */
  const stepName = (index: number) =>
    new RegExp(
      `^${escape(project.title)}\\s+Step ${index + 1} of ${project.steps.length}: ${escape(
        project.steps[index]!.title,
      )}$`,
    );
  // Waits for the lazily loaded editor too (a skeleton stands in until then).
  await openWorkspaceSlow(page, project.slug);

  // Landmarks: the page's main region, the three named workspace regions, and the editor.
  await expect(page.getByRole("main")).toBeVisible();
  const instructions = page.getByRole("region", { name: "Instructions" });
  const code = page.getByRole("region", { name: "Code" });
  const result = page.getByRole("region", { name: "Result" });
  await expect(instructions).toBeVisible();
  await expect(code).toBeVisible();
  await expect(result).toBeVisible();
  const editor = page.getByRole("textbox", { name: /^Project code, main\.js/ });
  await expect(editor).toBeVisible({ timeout: 300_000 });
  await expect(editor).toHaveAttribute("aria-multiline", "true");
  // The editor says how to leave it, as its accessible description.
  await expect(editor).toHaveAccessibleDescription(/Press Escape then Tab to leave the editor/);

  // The page heading names the project and the current step for a screen reader.
  const h1 = page.getByRole("heading", { level: 1 });
  await expect(h1).toHaveAccessibleName(stepName(0));
  const stepHeading = instructions.getByRole("heading", { level: 2 });
  await expect(stepHeading).toHaveAccessibleName(project.steps[0]!.title);

  // Named controls.
  await expect(page.getByRole("button", { name: "Steps" })).toHaveAttribute(
    "aria-haspopup",
    "dialog",
  );
  await expect(page.getByRole("button", { name: "Keyboard shortcuts" })).toBeVisible();
  await expect(result.getByRole("tablist", { name: "Result" })).toBeVisible();
  await expect(result.getByRole("tab", { name: "Preview" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(result.getByRole("log", { name: "Console output" })).toHaveCount(0);
  await expect(result.getByRole("figure")).toBeVisible();
  // The canvas preview carries its text description.
  const description = result.getByTestId("canvas-description");
  await expect(description).toContainText(/drew|empty/, { timeout: 300_000 });
  const frameDescribedBy = await result.locator("iframe").first().getAttribute("aria-describedby");
  expect(frameDescribedBy).toBe(await description.getAttribute("id"));

  // The whole workspace, as a screen reader sees it.
  await expect(page.getByTestId("workspace")).toMatchAriaSnapshot(`
    - button "Steps"
    - heading /${project.title}/ [level=1]
    - button "Keyboard shortcuts"
    - region "Instructions":
      - heading "${project.steps[0]!.title}" [level=2]
    - separator "Resize Instructions and Code"
    - region "Code":
      - textbox /Project code, main\\.js/
    - separator "Resize Code and Result"
    - region "Result":
      - tablist "Result":
        - tab "Preview" [selected]
        - tab "Console"
        - tab "Tests"
      - button "Run"
  `);

  const checkedSteps: string[] = [];
  for (const [index, step] of project.steps.entries()) {
    // The current step is announced: the heading and the drawer's aria-current.
    await expect(stepHeading).toHaveText(step.title);
    await expect(h1).toHaveAccessibleName(stepName(index));
    if (index > 0) {
      // "Next step" moved focus to the step heading (not lost, not stuck on a disabled button).
      await expect(stepHeading).toBeFocused();
    }

    if (step.tasks.length > 0) {
      // The task list names the current task for a screen reader.
      const tasks = instructions.getByRole("list").filter({ has: page.locator("[data-task]") });
      await expect(tasks.getByRole("listitem").first()).toHaveAttribute("aria-current", "step");
      await expect(tasks.getByRole("listitem").first()).toContainText(/Current task:/);
      const check = instructions.getByRole("button", { name: "Check", exact: true });
      await expect(check).toHaveAttribute("aria-keyshortcuts", "Control+Shift+Enter");

      // A wrong attempt: the failure is announced in the live region, in neutral words.
      if (checkedSteps.length === 0) {
        await tabTo(page, check, { max: 120 });
        await page.keyboard.press("Enter");
        await expect(page.getByTestId("first-failure")).toBeVisible({ timeout: 300_000 });
        const said = await announcements(page);
        expect(said).toContain(step.tasks[0]!.checks[0]!.message!);
        expect(said).not.toMatch(/error|wrong|fail/i);
        await expect(page.getByTestId("check-feedback")).toHaveRole("status");
      }

      for (const [file, text] of Object.entries(step.filesAfter)) await setDoc(page, file, text);
      for (const [t, task] of step.tasks.entries()) {
        await page.keyboard.press("Control+Shift+Enter");
        await expect(page.locator(`[data-task="${task.id}"]`)).toHaveAttribute(
          "data-done",
          "true",
          { timeout: 300_000 },
        );
        // The pass and the XP are announced in a polite live region (the status line; the
        // check feedback itself moves on to the next task's empty state).
        const said = await announcements(page);
        if (t < step.tasks.length - 1) {
          expect(said).toMatch(/Task complete: on to the next task/);
        } else {
          expect(said).toMatch(/Step complete/);
        }
        expect(said).toMatch(/\+\d+ XP/);
      }
      checkedSteps.push(step.id);
      // Every task passed: the list says so and focus moved to the step's forward control.
      await expect(page.getByTestId("step-passed")).toHaveText(/Every task in this step passes/);
      await expect(page.getByTestId("next-step").or(page.getByTestId("finish"))).toBeFocused();
    }

    if (index < project.steps.length - 1) {
      const next = page.getByRole("button", { name: "Next step" });
      await expect(next).toBeEnabled();
      await expect(next).toHaveAttribute("aria-keyshortcuts", "Alt+ArrowRight");
      // By keyboard: Tab to the button (or already focused after a pass) and press Enter.
      await tabTo(page, next, { max: 120 });
      await page.keyboard.press("Enter");
    }
  }
  expect(checkedSteps.length).toBeGreaterThan(0);

  // The drawer announces the current step and the finished ones.
  await tabTo(page, page.getByTestId("open-steps"), { backwards: true, max: 120 });
  await page.keyboard.press("Enter");
  const drawer = page.getByRole("dialog", { name: "Steps" });
  await expect(drawer).toBeVisible();
  const last = project.steps.at(-1)!;
  const current = drawer.getByRole("button", {
    name: `${project.steps.length}. ${last.title}, current step`,
  });
  await expect(current).toHaveAttribute("aria-current", "step");
  await expect(drawer.getByRole("button", { name: /^5\. The first lines, done$/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(page.getByTestId("open-steps")).toBeFocused();

  // Finish: the finish screen is a named region whose heading takes focus.
  const finish = page.getByRole("button", { name: "Finish the project" });
  await tabTo(page, finish, { max: 120 });
  await page.keyboard.press("Enter");
  const finished = page.getByRole("region", { name: `You built ${project.title}` });
  await expect(finished).toBeVisible();
  await expect(page.getByRole("heading", { name: `You built ${project.title}` })).toBeFocused();
  await expect(finished.getByTestId("finish-xp")).toHaveText(/\d+ XP earned/);
  await expect(finished.getByRole("link", { name: "Share in the playground" })).toBeVisible();
  await expect(finished.getByRole("link", { name: /^Back to / })).toBeVisible();
  await expect(finished.getByTestId("canvas-description")).toContainText(/drew/, {
    timeout: 300_000,
  });
});
