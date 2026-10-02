/**
 * Milestone 4 "done when", keyboard half: the sample lesson end to end with the keyboard only
 * (no clicks). Focus moves with Tab; one exercise is typed into the editor key by key, larger
 * code goes in through the dev-only editor hook. Ordering and multiple choice are played by
 * keyboard on the /dev/exercises harness.
 */
import { expect, test, type Page } from "@playwright/test";
import type { Exercise, Lesson } from "@/lib/content/schemas";
import {
  openLesson,
  sampleLesson,
  sectionHeading,
  setDoc,
  tabTo,
  waitForEditor,
} from "./workspace-helpers";

test.describe.configure({ timeout: 300_000 });

async function pressContinue(page: Page) {
  const button = page.getByTestId("continue");
  await expect(button).toBeEnabled();
  await tabTo(page, button);
  await page.keyboard.press("Enter");
}

/** Focus a radio group with Tab and select option `index` with the arrow keys. */
async function chooseRadio(page: Page, first: ReturnType<Page["getByRole"]>, index: number) {
  await tabTo(page, first);
  if (index === 0) await page.keyboard.press("Space");
  for (let i = 0; i < index; i++) await page.keyboard.press("ArrowDown");
}

async function solveByKeyboard(page: Page, exercise: Exercise, typed: { done: boolean }) {
  switch (exercise.type) {
    case "code":
    case "fix": {
      const content = page.locator(".cm-content");
      await waitForEditor(page);
      if (!typed.done && exercise.type === "code") {
        // Type this one key by key: the editor is fully usable from the keyboard.
        typed.done = true;
        await tabTo(page, content);
        await page.keyboard.press("Control+End");
        const solution = Object.values(exercise.solution)[0]!;
        const starter = Object.values(exercise.starter)[0]!;
        await page.keyboard.type(solution.slice(starter.length).replace(/\n$/, ""));
        await page.keyboard.press("Control+Shift+Enter");
        await expect(page.getByTestId("exercise-complete")).toBeVisible({ timeout: 60_000 });
        // Escape, then Tab leaves the editor.
        await page.keyboard.press("Escape");
        await page.keyboard.press("Tab");
        await expect(content).not.toBeFocused();
        return;
      }
      for (const [file, text] of Object.entries(exercise.solution)) await setDoc(page, file, text);
      await tabTo(page, page.getByRole("button", { name: "Check", exact: true }));
      await page.keyboard.press("Enter");
      break;
    }
    case "blanks": {
      await tabTo(
        page,
        page.getByRole("textbox", { name: `Blank 1 of ${exercise.blanks.length}` }),
      );
      for (const [i, blank] of exercise.blanks.entries()) {
        await page.keyboard.type(blank.answer);
        if (i < exercise.blanks.length - 1) await page.keyboard.press("Tab");
      }
      await page.keyboard.press("Enter");
      break;
    }
    case "predict": {
      if (exercise.answerMode === "choose") {
        await chooseRadio(
          page,
          page.getByRole("radio").first(),
          exercise.options!.indexOf(exercise.answer),
        );
        await tabTo(page, page.getByRole("button", { name: "Run it" }));
        await page.keyboard.press("Enter");
      } else {
        await tabTo(page, page.getByLabel(/Your prediction/));
        await page.keyboard.type(exercise.answer);
        await page.keyboard.press("Control+Enter");
      }
      break;
    }
    default:
      throw new Error(`unexpected ${exercise.type} exercise in the sample lesson`);
  }
  await expect(page.getByTestId("exercise-complete")).toBeVisible({ timeout: 60_000 });
}

async function playLesson(page: Page, lesson: Lesson) {
  const typed = { done: false };
  for (const [index, section] of lesson.sections.entries()) {
    await expect(sectionHeading(page)).toContainText(
      `Section ${index + 1} of ${lesson.sections.length}`,
    );
    if (section.kind === "explain" && section.example) {
      await tabTo(page, page.getByRole("button", { name: "Run", exact: true }));
      await page.keyboard.press("Enter");
      await expect(page.getByTestId("console-output")).not.toContainText("Nothing printed yet");
    } else if (section.kind === "exercise") {
      await solveByKeyboard(page, section.exercise, typed);
    }
    await pressContinue(page);
  }
  expect(typed.done).toBe(true);
}

test("a guest finishes the sample lesson with the keyboard only", async ({ page }) => {
  const lesson = sampleLesson();
  await openLesson(page, `/lessons/${lesson.track}/${lesson.slug}`);
  await playLesson(page, lesson);

  for (const [i, question] of lesson.quiz.entries()) {
    await expect(page.getByTestId("quiz")).toContainText(
      `Question ${i + 1} of ${lesson.quiz.length}`,
    );
    const correct = question.options.findIndex((o) => o.id === question.correct[0]);
    await chooseRadio(page, page.getByRole("radio").first(), correct);
    await tabTo(page, page.getByRole("button", { name: "Check answer" }));
    await page.keyboard.press("Enter");
    // Focus moves to the next control by itself.
    const next = page.getByRole("button", {
      name: i < lesson.quiz.length - 1 ? "Next question" : "See your recap",
    });
    await expect(next).toBeFocused();
    await page.keyboard.press("Enter");
  }
  await expect(page.getByTestId("lesson-complete")).toBeVisible();
  const project = page.getByTestId("matching-project");
  await tabTo(page, project);
  await expect(project).toHaveAttribute("href", "/projects/constellation-map");
  // The section list is keyboard reachable and every section stays open.
  const first = page.getByRole("button", { name: /^Section 1: .*done/ });
  await tabTo(page, first, { backwards: true, max: 120 });
  await page.keyboard.press("Enter");
  await expect(sectionHeading(page)).toContainText("Section 1");
});

test("ordering and multiple choice work with the keyboard", async ({ page }) => {
  await openLesson(page, "/dev/exercises");
  const want = ["const n = 5;", "if (n > 3) {", 'console.log("big");', "}"];
  const lineButton = (text: string) =>
    page
      .getByTestId("order-line")
      .filter({ hasText: text })
      .filter({ hasNotText: text === "}" ? "{" : "\u0000" });

  // Set the distractor aside with its button.
  await tabTo(page, page.getByRole("button", { name: 'Set "console.log(m);" aside' }));
  await page.keyboard.press("Enter");

  // Space picks a line up, arrows move it, Space drops it.
  for (const [target, text] of want.entries()) {
    const order = await page.getByTestId("order-line").allTextContents();
    const current = order.findIndex((t) => t.endsWith(text));
    if (current === target) continue;
    await tabTo(page, lineButton(text).first());
    await page.keyboard.press("Space");
    for (let i = 0; i < Math.abs(current - target); i++) {
      await page.keyboard.press(current > target ? "ArrowUp" : "ArrowDown");
    }
    await page.keyboard.press("Space");
  }
  const texts = await page.getByTestId("order-line").allTextContents();
  want.forEach((text, i) => expect(texts[i]).toContain(text));

  // Indent the body: pick it up, Tab indents, Space drops.
  await tabTo(page, lineButton('console.log("big");').first());
  await page.keyboard.press("Space");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  await expect(lineButton('console.log("big");').first()).toContainText("indent 1");

  await tabTo(page, page.getByRole("button", { name: "Check", exact: true }));
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("exercise-complete")).toBeVisible({ timeout: 60_000 });
  await pressContinue(page);

  // Choice: checkboxes with Space.
  for (const label of ['console.log("Hi");', 'console.warn("Careful");']) {
    await tabTo(page, page.getByLabel(label, { exact: true }));
    await page.keyboard.press("Space");
  }
  await tabTo(page, page.getByRole("button", { name: "Check answer" }));
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("exercise-complete")).toBeVisible();
});
