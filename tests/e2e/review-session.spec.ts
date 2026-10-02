/**
 * Milestone 8, spaced review (SPEC 5.13): finishing first-steps/printing adds its 5 quiz
 * questions and its predict exercise to the deck, due tomorrow. With the development-only
 * `?today=YYYY-MM-DD` override, /review serves them (real content, graded like the lesson),
 * ends with a summary that links to the lesson behind a miss, and the missed card comes back the
 * next day, answered by keyboard alone. Also: empty states, 360 px and axe.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import type { Exercise, Lesson, Question } from "@/lib/content/schemas";
import {
  openLesson,
  sampleLesson,
  sectionHeading,
  setDoc,
  trackConsoleErrors,
} from "./workspace-helpers";

test.describe.configure({ timeout: 420_000 });

const label = (text: string) => text.replace(/`/g, "");

async function solve(page: Page, exercise: Exercise) {
  switch (exercise.type) {
    case "code":
    case "fix":
      for (const [file, text] of Object.entries(exercise.solution)) await setDoc(page, file, text);
      await page.getByRole("button", { name: "Check", exact: true }).click();
      break;
    case "blanks":
      for (const [i, blank] of exercise.blanks.entries()) {
        await page
          .getByRole("textbox", { name: `Blank ${i + 1} of ${exercise.blanks.length}` })
          .fill(blank.answer);
      }
      await page.getByRole("button", { name: "Check", exact: true }).click();
      break;
    case "predict":
      if (exercise.answerMode === "choose")
        await page.getByRole("radio", { name: exercise.answer, exact: true }).check();
      else await page.getByLabel(/Your prediction/).fill(exercise.answer);
      await page.getByRole("button", { name: "Run it" }).click();
      break;
    default:
      throw new Error(`no solver for ${exercise.type} in this test`);
  }
  await expect(page.getByTestId("exercise-complete")).toBeVisible({ timeout: 60_000 });
}

/** Finish every section and the quiz of a lesson (all answers right). */
async function completeLesson(page: Page, lesson: Lesson) {
  await openLesson(page, `/lessons/${lesson.track}/${lesson.slug}`);
  for (const [index, section] of lesson.sections.entries()) {
    await expect(sectionHeading(page)).toContainText(
      `Section ${index + 1} of ${lesson.sections.length}`,
    );
    if (section.kind === "exercise") await solve(page, section.exercise);
    await page.getByTestId("continue").click();
  }
  for (const [i, question] of lesson.quiz.entries()) {
    const correct = question.options.find((o) => o.id === question.correct[0])!;
    await page.getByRole("radio", { name: label(correct.text), exact: true }).check();
    await page.getByRole("button", { name: "Check answer" }).click();
    await page
      .getByRole("button", {
        name: i < lesson.quiz.length - 1 ? "Next question" : "See your recap",
      })
      .click();
  }
  await expect(page.getByTestId("recap").getByTestId("lesson-complete")).toBeVisible({
    timeout: 30_000,
  });
}

/** The browser's local day, plus `offset` days. */
function localDay(page: Page, offset = 0): Promise<string> {
  return page.evaluate((n) => {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }, offset);
}

async function serious(page: Page) {
  const results = await new AxeBuilder({ page }).exclude("iframe").analyze();
  return results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
}

test("an empty deck says how to start", async ({ page }) => {
  await page.goto("/review");
  await expect(page.getByTestId("review-empty")).toContainText("Your review deck is empty");
  await expect(page.getByRole("link", { name: "Find a lesson" })).toHaveAttribute("href", "/learn");
  expect(await serious(page)).toEqual([]);
});

test("finishing a lesson fills the deck; a review session grades real content and summarises", async ({
  page,
}) => {
  const errors = trackConsoleErrors(page);
  const lesson = sampleLesson();
  const lessonId = `${lesson.track}/${lesson.slug}`;
  const questions = new Map<string, Question>(lesson.quiz.map((q) => [`${lessonId}/${q.id}`, q]));
  const predicts = new Map<string, Extract<Exercise, { type: "predict" }>>(
    lesson.sections.flatMap((s) =>
      s.kind === "exercise" && s.exercise.type === "predict"
        ? [[`${lessonId}/${s.exercise.id}`, s.exercise] as const]
        : [],
    ),
  );
  const deckSize = questions.size + predicts.size;
  expect(deckSize).toBe(6);

  await completeLesson(page, lesson);

  // Today nothing is due: the new cards wait until tomorrow.
  const tomorrow = await localDay(page, 1);
  await page.goto("/review");
  const empty = page.getByTestId("review-empty");
  await expect(empty).toContainText("Nothing to review today", { timeout: 30_000 });
  await expect(empty).toContainText(`You have ${deckSize} cards in your deck.`);

  // Tomorrow (development override): every card, one at a time.
  await page.goto(`/review?today=${tomorrow}`);
  const card = page.getByTestId("review-card");
  await expect(card.getByRole("heading", { name: `Card 1 of ${deckSize}` })).toBeFocused({
    timeout: 30_000,
  });
  expect(await serious(page)).toEqual([]);

  let missed: string | null = null;
  for (let i = 0; i < deckSize; i++) {
    await expect(card.getByRole("heading", { name: `Card ${i + 1} of ${deckSize}` })).toBeVisible();
    const cardId = (await card.getAttribute("data-card-id"))!;
    const question = questions.get(cardId);
    if (question) {
      // Miss the first quiz card on purpose; answer the rest correctly.
      const wrong = missed === null;
      const option = question.options.find((o) =>
        wrong ? !question.correct.includes(o.id) : o.id === question.correct[0],
      )!;
      if (wrong) missed = cardId;
      await card.getByRole("radio", { name: label(option.text), exact: true }).check();
      await card.getByRole("button", { name: "Check answer" }).click();
      await expect(card.getByTestId("option-explanation").first()).toBeVisible();
      await expect(card.getByRole("status").first()).toContainText(wrong ? "Not quite" : "Correct");
    } else {
      const exercise = predicts.get(cardId)!;
      expect(exercise).toBeDefined();
      if (exercise.answerMode === "choose")
        await card.getByRole("radio", { name: exercise.answer, exact: true }).check();
      else await card.getByLabel(/Your prediction/).fill(exercise.answer);
      await card.getByRole("button", { name: "Run it" }).click();
      await expect(card.getByTestId("check-feedback")).toContainText("Your prediction was right.", {
        timeout: 60_000,
      });
      await expect(card.getByTestId("console-output")).toBeVisible();
    }
    const next = page.getByTestId("next-card");
    await expect(next).toBeFocused();
    await expect(next).toHaveText(i === deckSize - 1 ? "See your summary" : "Next card");
    await next.click();
  }

  const summary = page.getByTestId("review-summary");
  await expect(summary.getByRole("heading", { name: "Session complete" })).toBeFocused();
  await expect(summary.getByTestId("summary-correct")).toHaveText(String(deckSize - 1));
  await expect(summary.getByTestId("summary-wrong")).toHaveText("1");
  await expect(summary.getByTestId("summary-xp")).toHaveText(`+${deckSize * 2}`);
  await expect(
    summary.getByTestId("missed-lessons").getByRole("link", { name: lesson.title }),
  ).toHaveAttribute("href", `/lessons/${lessonId}`);
  expect(await serious(page)).toEqual([]);

  // Same day again: nothing left; the miss returns the day after, answered by keyboard only.
  await page.reload();
  await expect(page.getByTestId("review-empty")).toContainText("Nothing to review today", {
    timeout: 30_000,
  });
  const dayAfter = await localDay(page, 2);
  await page.goto(`/review?today=${dayAfter}`);
  await expect(card.getByRole("heading", { name: "Card 1 of 1" })).toBeFocused({ timeout: 30_000 });
  await expect(card).toHaveAttribute("data-card-id", missed!);
  const question = questions.get(missed!)!;
  const correctIndex = question.options.findIndex((o) => o.id === question.correct[0]);
  await page.keyboard.press("Tab"); // the lesson link in the card header
  await page.keyboard.press("Tab"); // first radio
  await expect(card.getByRole("radio").first()).toBeFocused();
  await page.keyboard.press("Space");
  for (let i = 0; i < correctIndex; i++) await page.keyboard.press("ArrowDown");
  await expect(card.getByRole("radio").nth(correctIndex)).toBeChecked();
  await page.keyboard.press("Tab");
  await expect(card.getByRole("button", { name: "Check answer" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("next-card")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(summary.getByTestId("summary-correct")).toHaveText("1");
  await expect(summary.getByTestId("missed-lessons")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("the review page fits 360 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 760 });
  await page.goto("/review");
  await expect(page.getByTestId("review-empty")).toBeVisible({ timeout: 30_000 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
});
