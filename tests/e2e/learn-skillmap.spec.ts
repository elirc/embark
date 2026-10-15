/**
 * `/learn` (SPEC 5.3): the skill map with a progress ring per track, and the optional placement
 * quiz (keyboard operable, skippable, recommends a track). `/tracks/first-steps`: every lesson,
 * project and challenge with time estimates and completion marks, and Continue going to the
 * first item not done.
 */
import { expect, test, type Page } from "@playwright/test";
import { PLACEMENT_QUESTIONS } from "@/lib/placement/questions";

test.describe.configure({ timeout: 180_000 });

/**
 * Put completions straight into the guest store (IndexedDB `hoist-guest` / `progress`, keys
 * `completion:<type>:<id>`, see lib/progress/local.ts), from a page of the app's origin.
 */
async function seedCompletions(page: Page, rows: { itemType: string; itemId: string }[]) {
  await page.goto("/privacy");
  await page.evaluate(async (items) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open("hoist-guest");
      req.onupgradeneeded = () => req.result.createObjectStore("progress");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("progress", "readwrite");
      for (const it of items) {
        tx.objectStore("progress").put(
          { ...it, xp: 50, solutionRevealed: false, completedAt: Date.now() },
          `completion:${it.itemType}:${it.itemId}`,
        );
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, rows);
}

test("the skill map shows a ring per track and the placement quiz recommends a track", async ({
  page,
}) => {
  await page.goto("/learn");
  const map = page.getByTestId("skill-map");
  await expect(map).toHaveAttribute("data-loaded", "true", { timeout: 60_000 });
  const ring = map.locator('[data-track="first-steps"]').getByTestId("progress-ring");
  await expect(ring).toHaveAttribute("aria-label", "First steps: 0 of 41 done (0%)");

  // Take the quiz by keyboard only: arrows choose, Enter submits.
  await page.getByTestId("placement-start").focus();
  await page.keyboard.press("Enter");
  const quiz = page.getByTestId("placement-quiz");
  await expect(quiz.getByRole("heading", { name: /question 1 of 12/ })).toBeFocused();
  for (let i = 0; i < PLACEMENT_QUESTIONS.length; i++) {
    await expect(
      quiz.getByRole("heading", { name: `Placement quiz: question ${i + 1} of 12` }),
    ).toBeVisible();
    // The last radio is "I'm not sure yet": Tab into the group, ArrowUp wraps to it, Tab to
    // the Next button, Enter.
    await page.keyboard.press("Tab");
    await page.keyboard.press("ArrowUp");
    await expect(quiz.getByRole("radio", { name: "I'm not sure yet" })).toBeChecked();
    await page.keyboard.press("Tab");
    await expect(page.getByTestId("placement-next")).toBeFocused();
    await page.keyboard.press("Enter");
  }
  const result = page.getByTestId("placement-result");
  await expect(result).toBeVisible();
  await expect(result.getByRole("heading")).toHaveText("Start with Track 1: First steps");
  await expect(page.getByTestId("placement-reason")).toContainText("start at the beginning");
  await expect(map.locator('[data-track="first-steps"]')).toContainText("Recommended start");

  // The result survives a reload (localStorage) and can be cleared.
  await page.reload();
  await expect(page.getByTestId("placement-result")).toBeVisible();
  await page.getByRole("button", { name: "Clear the suggestion" }).click();
  await expect(page.getByTestId("placement-intro")).toBeVisible();

  // Skipping part-way leaves nothing stored.
  await page.getByTestId("placement-start").click();
  await quiz.getByRole("radio").first().check();
  await page.getByTestId("placement-next").click();
  await page.getByTestId("placement-skip").click();
  await expect(page.getByText("Quiz skipped.")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("hoist-placement"))).toBeNull();

  // A correct path through track 1 recommends track 2, which is published: no fallback.
  await page.getByTestId("placement-start").click();
  for (const q of PLACEMENT_QUESTIONS) {
    const option = q.track === 1 ? q.options.find((o) => o.id === q.correct)! : null;
    if (option) await quiz.locator(`input[value="${option.id}"]`).check();
    else await quiz.getByRole("radio", { name: "I'm not sure yet" }).check();
    await page.getByTestId("placement-next").click();
  }
  await expect(page.getByTestId("placement-result").getByRole("heading")).toHaveText(
    "Start with Track 2: Decisions and loops",
  );
  await expect(page.getByTestId("placement-reason")).toHaveText(
    "You answered every question before decisions with if and else correctly, so Decisions and loops is where new ground starts.",
  );
  await expect(page.getByTestId("placement-reason")).not.toContainText("not published");
  await expect(map.locator('[data-track="decisions-and-loops"]')).toContainText(
    "Recommended start",
  );
  await expect(map.locator('[data-track="first-steps"]')).not.toContainText("Recommended start");
});

test("rings reflect saved progress", async ({ page }) => {
  await seedCompletions(page, [
    { itemType: "lesson", itemId: "first-steps/what-is-a-program" },
    { itemType: "lesson", itemId: "first-steps/printing" },
    { itemType: "challenge", itemId: "greet-name" },
  ]);
  await page.goto("/learn");
  await expect(
    page.locator('[data-track="first-steps"]').getByTestId("progress-ring"),
  ).toHaveAttribute("aria-label", "First steps: 3 of 41 done (7%)", { timeout: 60_000 });
});

test("the track page lists everything and Continue goes to the first item not done", async ({
  page,
}) => {
  await page.goto("/tracks/first-steps");
  await expect(page.getByRole("heading", { level: 1, name: "First steps" })).toBeVisible();
  await expect(page.getByTestId("track-counts")).toContainText(
    "8 lessons · 3 projects · 30 challenges",
  );
  const path = page.getByTestId("track-path").getByTestId("track-item");
  await expect(path).toHaveCount(11);
  await expect(path.first()).toContainText("Lesson 1");
  await expect(path.first()).toContainText("20 min");
  await expect(page.getByTestId("track-challenges").getByTestId("track-item")).toHaveCount(30);
  await expect(page.locator('[data-kind="challenge"][data-id="greet-name"] a')).toHaveAttribute(
    "href",
    "/challenges/greet-name",
  );
  await expect(page.locator('[data-kind="project"][data-id="constellation-map"]')).toContainText(
    "17 steps · 9 tasks",
  );

  // Nothing done: Start goes to the first lesson.
  const button = page.getByTestId("continue-button");
  await expect(page.getByTestId("track-continue")).toHaveAttribute("data-loaded", "true");
  await expect(button).toHaveText("Start: What a program is and how JavaScript runs");
  await expect(button).toHaveAttribute("href", "/lessons/first-steps/what-is-a-program");

  // Two lessons done, one exercise of the third started: Continue goes to the first not done.
  await seedCompletions(page, [
    { itemType: "lesson", itemId: "first-steps/what-is-a-program" },
    { itemType: "lesson", itemId: "first-steps/printing" },
    { itemType: "exercise", itemId: "first-steps/values-and-types/some-exercise" },
  ]);
  await page.goto("/tracks/first-steps");
  await expect(page.getByTestId("track-continue")).toHaveAttribute("data-loaded", "true", {
    timeout: 60_000,
  });
  await expect(button).toHaveText("Continue: Constellation map");
  await expect(button).toHaveAttribute("href", "/projects/constellation-map");
  await expect(page.locator('[data-id="first-steps/printing"]')).toHaveAttribute(
    "data-status",
    "done",
  );
  await expect(page.locator('[data-id="first-steps/values-and-types"]')).toHaveAttribute(
    "data-status",
    "started",
  );
  await expect(page.locator('[data-id="constellation-map"]')).toContainText("Up next");
  await button.click();
  await expect(page).toHaveURL(/\/projects\/constellation-map$/, { timeout: 60_000 });
});

test("an unknown track is a 404", async ({ page }) => {
  const response = await page.goto("/tracks/no-such-track");
  expect(response?.status()).toBe(404);
});
