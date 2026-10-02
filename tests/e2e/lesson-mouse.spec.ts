/**
 * Milestone 4 "done when": a guest finishes the sample lesson (first-steps/printing) end to end
 * with the mouse: every section, every exercise type it contains, the quiz, the recap and its
 * links. The order and choice exercise types (not in the sample lesson yet) are played on the
 * /dev/exercises harness, including pointer drag.
 */
import { expect, test, type Page } from "@playwright/test";
import type { Exercise, Lesson } from "@/lib/content/schemas";
import {
  canvasLesson,
  openLesson,
  sampleLesson,
  sectionHeading,
  setDoc,
  trackConsoleErrors,
} from "./workspace-helpers";

test.describe.configure({ timeout: 240_000 });

async function solveByMouse(page: Page, exercise: Exercise) {
  switch (exercise.type) {
    case "code":
    case "fix": {
      for (const [file, text] of Object.entries(exercise.solution)) await setDoc(page, file, text);
      await page.getByRole("button", { name: "Check", exact: true }).click();
      break;
    }
    case "blanks": {
      for (const [i, blank] of exercise.blanks.entries()) {
        await page
          .getByRole("textbox", { name: `Blank ${i + 1} of ${exercise.blanks.length}` })
          .fill(blank.answer);
      }
      await page.getByRole("button", { name: "Check", exact: true }).click();
      break;
    }
    case "predict": {
      if (exercise.answerMode === "choose") {
        await page.getByRole("radio", { name: exercise.answer, exact: true }).check();
      } else {
        await page.getByLabel(/Your prediction/).fill(exercise.answer);
      }
      await page.getByRole("button", { name: "Run it" }).click();
      break;
    }
    case "choice": {
      for (const id of exercise.question.correct) {
        const option = exercise.question.options.find((o) => o.id === id)!;
        await page.getByLabel(option.text.replace(/`/g, "")).check();
      }
      await page.getByRole("button", { name: "Check answer" }).click();
      break;
    }
    case "order":
      throw new Error("order exercises are covered on /dev/exercises");
  }
  await expect(page.getByTestId("exercise-complete")).toBeVisible({ timeout: 60_000 });
}

async function playLesson(
  page: Page,
  lesson: Lesson,
  afterSolve?: (section: Lesson["sections"][number]) => Promise<void>,
) {
  for (const [index, section] of lesson.sections.entries()) {
    await expect(sectionHeading(page)).toContainText(
      `Section ${index + 1} of ${lesson.sections.length}`,
    );
    if (section.kind === "explain") {
      if (section.example) {
        await page.getByRole("button", { name: "Run", exact: true }).click();
        if (section.example.mode === "console") {
          await expect(page.getByTestId("console-output")).not.toContainText("Nothing printed yet");
        } else {
          await expect(page.getByTestId("canvas-description")).not.toHaveText(/Run the code/, {
            timeout: 30_000,
          });
        }
        if (section.example.visualize) {
          // Milestone 7: Visualize opens the step-through visualizer in a dialog.
          await page.getByTestId("visualize").click();
          const dialog = page.getByRole("dialog", { name: "Step through the code" });
          await expect(dialog.getByTestId("visualizer")).toBeVisible({ timeout: 60_000 });
          await page.keyboard.press("Escape");
          await expect(dialog).toBeHidden();
        }
      }
    } else {
      await solveByMouse(page, section.exercise);
      await expect(page.getByTestId("check-feedback")).toContainText(/Correct|right|works/);
    }
    await afterSolve?.(section);
    await page.getByTestId("continue").click();
  }
}

test("a guest finishes the sample lesson with the mouse", async ({ page }) => {
  const errors = trackConsoleErrors(page);
  const lesson = sampleLesson();
  await openLesson(page, `/lessons/${lesson.track}/${lesson.slug}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(lesson.title);
  const progress = page.getByTestId("lesson-progress");
  await expect(progress).toHaveAttribute("aria-valuenow", "0");

  // Later sections are locked until the earlier ones are done.
  await expect(page.getByRole("button", { name: /^Section 2: .*locked/ })).toBeDisabled();

  // A glossary term shows its definition on hover and links to the reference.
  const term = page.locator("[data-term]").first();
  await expect(term).toHaveAttribute("href", /^\/reference\//);
  await term.hover();
  await expect(page.getByRole("tooltip")).toBeVisible();

  await playLesson(page, lesson);
  await expect(progress).toHaveAttribute("aria-valuenow", String(lesson.sections.length));

  // Quiz: one question at a time, explanations after each answer.
  for (const [i, question] of lesson.quiz.entries()) {
    await expect(page.getByTestId("quiz")).toContainText(
      `Question ${i + 1} of ${lesson.quiz.length}`,
    );
    const correct = question.options.find((o) => o.id === question.correct[0])!;
    await page.getByRole("radio", { name: correct.text.replace(/`/g, ""), exact: true }).check();
    await page.getByRole("button", { name: "Check answer" }).click();
    await expect(page.getByTestId("option-explanation").first()).toBeVisible();
    await page
      .getByRole("button", {
        name: i < lesson.quiz.length - 1 ? "Next question" : "See your recap",
      })
      .click();
  }

  // Recap: complete, concepts, glossary terms, next lesson and the matching project.
  const recap = page.getByTestId("recap");
  await expect(recap.getByTestId("lesson-complete")).toBeVisible();
  await expect(progress).toHaveAttribute("aria-valuenow", String(lesson.sections.length + 1));
  await expect(recap.getByRole("link", { name: "console.log" })).toHaveAttribute(
    "href",
    "/reference/console-log",
  );
  await expect(recap.getByTestId("matching-project")).toHaveAttribute(
    "href",
    "/projects/constellation-map",
  );
  const next = recap.getByTestId("next-lesson");
  if ((await next.count()) > 0)
    await expect(next).toHaveAttribute("href", /^\/lessons\/first-steps\//);

  // Progress survives a reload: every section stays reachable and done.
  await page.reload();
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-loaded", "true");
  await expect(page.getByTestId("lesson-progress")).toHaveAttribute(
    "aria-valuenow",
    String(lesson.sections.length + 1),
  );
  await page.getByRole("button", { name: /^Section 2: .*done/ }).click();
  await expect(sectionHeading(page)).toContainText("Section 2");

  expect(errors).toEqual([]);
});

test("a lesson with canvas exercises shows the drawing and its description", async ({ page }) => {
  const errors = trackConsoleErrors(page);
  const lesson = canvasLesson();
  await openLesson(page, `/lessons/${lesson.track}/${lesson.slug}`);
  await playLesson(page, lesson, async (section) => {
    if (
      section.kind === "exercise" &&
      "mode" in section.exercise &&
      section.exercise.mode === "canvas"
    ) {
      // The visible preview runs the learner's code and describes the drawing.
      await expect(page.getByTestId("canvas-description")).toContainText(/circle|line|triangle/i, {
        timeout: 30_000,
      });
    }
  });
  await expect(sectionHeading(page)).toHaveText("Quiz");
  expect(errors).toEqual([]);
});

test("ordering and multiple choice work with the mouse, including drag", async ({ page }) => {
  await openLesson(page, "/dev/exercises");
  // Order: set the distractor aside, drag lines into place, indent the body.
  const lines = ["const n = 5;", "if (n > 3) {", 'console.log("big");', "}"];
  await page.getByRole("button", { name: 'Set "console.log(m);" aside' }).click();
  const program = page
    .locator("ol")
    .filter({ has: page.getByTestId("order-line") })
    .first();
  for (const [target, text] of lines.entries()) {
    const item = program.locator("li").filter({ hasText: text });
    const slot = program.locator("li").nth(target);
    if ((await program.locator("li").nth(target).textContent())?.includes(text)) continue;
    await item.dragTo(slot);
  }
  await expect(program.getByTestId("order-line")).toHaveText(
    lines.map((l) => new RegExp(`${l.replace(/[()]/g, "\\$&")}$`)),
  );
  await page.getByRole("button", { name: 'Indent "console.log("big");" more' }).click();
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(page.getByTestId("exercise-complete")).toBeVisible({ timeout: 60_000 });
  await page.getByTestId("continue").click();

  // Choice (several answers): a wrong pick explains itself, then the right ones pass.
  await page.getByLabel('// console.log("Hi");').check();
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.getByTestId("option-explanation")).toContainText("comment");
  await page.getByLabel('// console.log("Hi");').uncheck();
  await page.getByLabel('console.log("Hi");', { exact: true }).check();
  await page.getByLabel('console.warn("Careful");').check();
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.getByTestId("exercise-complete")).toBeVisible();
  await expect(page.getByTestId("option-explanation")).toHaveCount(3);
});
