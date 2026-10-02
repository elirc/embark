/**
 * The sample project by keyboard only (SPEC 5.10, 5.18, 8): Alt+Right / Alt+Left between steps,
 * Ctrl+Shift+Enter to check, hints and the step drawer through Tab and Enter, the shortcut list
 * with `?`, and keyboard resizing of the panes. Solution files go in through the dev-only
 * editor hook; no clicks.
 */
import { expect, test } from "@playwright/test";
import { openWorkspace, sampleProject, setDoc, tabTo } from "./workspace-helpers";

test.describe.configure({ timeout: 300_000 });

test("a guest builds the sample project with the keyboard only", async ({ page }) => {
  const project = sampleProject();
  await openWorkspace(page, project.slug);
  const title = page.getByTestId("step-title");

  // `?` opens the shortcut list (focus is not in an editor), Escape closes it.
  await page.locator("body").focus();
  await page.keyboard.press("?");
  const shortcuts = page.getByRole("dialog", { name: "Keyboard shortcuts" });
  await expect(shortcuts).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(shortcuts).toBeHidden();

  // Panes resize from the keyboard and remember their size.
  const separator = page.getByRole("separator").first();
  const before = Number(await separator.getAttribute("aria-valuenow"));
  await tabTo(page, separator, { max: 120 });
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(separator).toHaveAttribute("aria-valuenow", String(before + 4));

  // The step drawer opens with Enter and closes with Escape; focus returns to its button.
  const stepsButton = page.getByTestId("open-steps");
  await tabTo(page, stepsButton, { backwards: true, max: 120 });
  await page.keyboard.press("Enter");
  const drawer = page.getByRole("dialog", { name: "Steps" });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole("button", { name: /^2\. What you will learn/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(stepsButton).toBeFocused();

  let hintsTried = false;
  for (const [index, step] of project.steps.entries()) {
    await expect(title).toHaveText(step.title);
    if (step.tasks.length > 0) {
      if (!hintsTried) {
        hintsTried = true;
        const hint = page.getByRole("button", { name: /Show a hint/ });
        await tabTo(page, hint, { max: 120 });
        await page.keyboard.press("Enter");
        await expect(page.getByTestId("hint")).toHaveCount(1);
        await page.keyboard.press("Enter");
        await expect(page.getByTestId("hint")).toHaveCount(2);
      }
      // Alt+Right does nothing until the step's tasks pass.
      await page.keyboard.press("Alt+ArrowRight");
      await expect(title).toHaveText(step.title);
      for (const [file, text] of Object.entries(step.filesAfter)) await setDoc(page, file, text);
      for (const task of step.tasks) {
        await page.keyboard.press("Control+Shift+Enter");
        await expect(page.locator(`[data-task="${task.id}"]`)).toHaveAttribute(
          "data-done",
          "true",
          {
            timeout: 60_000,
          },
        );
      }
      // Passing the last task moves focus to "Next step".
      await expect(page.getByTestId("next-step").or(page.getByTestId("finish"))).toBeFocused();
    }
    if (index === 4) {
      // Alt+Left goes back, Alt+Right forward again.
      await page.keyboard.press("Alt+ArrowLeft");
      await expect(title).toHaveText(project.steps[3]!.title);
      await page.keyboard.press("Alt+ArrowRight");
      await expect(title).toHaveText(step.title);
    }
    if (index < project.steps.length - 1) await page.keyboard.press("Alt+ArrowRight");
  }

  // Jump to an earlier step from the drawer, then come back with the keyboard.
  await tabTo(page, page.getByTestId("open-steps"), { backwards: true, max: 120 });
  await page.keyboard.press("Enter");
  const firstLines = page
    .getByRole("dialog", { name: "Steps" })
    .getByRole("button", { name: /The first lines, done/ });
  await tabTo(page, firstLines, { max: 40 });
  await page.keyboard.press("Enter");
  await expect(title).toHaveText("The first lines");
  const drawer2 = page.getByRole("dialog", { name: "Steps" });
  await expect(drawer2).toBeHidden();
  await tabTo(page, page.getByTestId("open-steps"), { backwards: true, max: 120 });
  await page.keyboard.press("Enter");
  const last = project.steps.at(-1)!;
  await tabTo(
    page,
    drawer2.getByRole("button", { name: new RegExp(`^${project.steps.length}\\. ${last.title}`) }),
    { max: 60 },
  );
  await page.keyboard.press("Enter");
  await expect(title).toHaveText(last.title);

  const finish = page.getByTestId("finish");
  await tabTo(page, finish, { max: 120 });
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("finish-screen")).toBeVisible();
  await expect(page.getByRole("heading", { name: `You built ${project.title}` })).toBeFocused();
});
