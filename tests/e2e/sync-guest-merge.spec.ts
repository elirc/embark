/**
 * Milestone 6 "done when" (SPEC 9, SPEC 10 "Signing up merges guest progress; logging in on a
 * second browser shows the same progress and code"):
 *
 * (a) a guest passes part of first-steps/printing and a project task, signs up, and the
 *     dashboard shows the merged XP and completions while the workspace still has the code;
 * (b) a second browser context with no local data logs in and sees the same progress and code.
 */
import { expect as baseExpect, test, type Page } from "@playwright/test";
import type { Exercise } from "@/lib/content/schemas";
import {
  expectSignedIn,
  isolate,
  logInViaUi,
  openDashboard,
  signUpViaUi,
  uniqueEmail,
} from "./auth-helpers";
import {
  getDoc,
  openLesson,
  openWorkspace,
  sampleLesson,
  sampleProject,
  sectionHeading,
  setDoc,
} from "./workspace-helpers";

test.describe.configure({ timeout: 300_000 });

/**
 * Assertions after a form submit wait for an API round trip (argon2id hashing on a dev server
 * that may also be compiling or running a validator pass): a minute, not the 5 s default.
 */
const expect = baseExpect.configure({ timeout: 60_000 });

async function solve(page: Page, exercise: Exercise) {
  if (exercise.type === "code" || exercise.type === "fix") {
    for (const [file, text] of Object.entries(exercise.solution)) await setDoc(page, file, text);
    await page.getByRole("button", { name: "Check", exact: true }).click();
  } else if (exercise.type === "blanks") {
    for (const [i, blank] of exercise.blanks.entries()) {
      await page
        .getByRole("textbox", { name: `Blank ${i + 1} of ${exercise.blanks.length}` })
        .fill(blank.answer);
    }
    await page.getByRole("button", { name: "Check", exact: true }).click();
  } else if (exercise.type === "predict") {
    if (exercise.answerMode === "choose") {
      await page.getByRole("radio", { name: exercise.answer, exact: true }).check();
    } else {
      await page.getByLabel(/Your prediction/).fill(exercise.answer);
    }
    await page.getByRole("button", { name: "Run it" }).click();
  } else {
    throw new Error(`unexpected exercise type ${exercise.type}`);
  }
  await expect(page.getByTestId("exercise-complete")).toBeVisible({ timeout: 60_000 });
}

test("guest progress survives sign-up and appears on a second browser after log-in", async ({
  browser,
}) => {
  const lesson = sampleLesson();
  const project = sampleProject();
  const email = uniqueEmail("merge");

  // --- A guest learns a little -------------------------------------------------------------
  const first = await browser.newContext();
  await isolate(first);
  const page = await first.newPage();
  await openLesson(page, `/lessons/${lesson.track}/${lesson.slug}`);
  let exerciseXp = 0;
  for (const [index, section] of lesson.sections.entries()) {
    await expect(sectionHeading(page)).toContainText(
      `Section ${index + 1} of ${lesson.sections.length}`,
    );
    if (section.kind === "exercise") {
      await solve(page, section.exercise);
      exerciseXp += 10;
      break;
    }
    await page.getByTestId("continue").click();
  }
  expect(exerciseXp).toBe(10);

  await openWorkspace(page, project.slug);
  const practice = project.steps.findIndex((s) => s.kind === "practice");
  for (let i = 0; i < practice; i++) await page.getByTestId("next-step").click();
  const step = project.steps[practice]!;
  await setDoc(page, "main.js", step.filesAfter["main.js"]!);
  for (const task of step.tasks) {
    await page.getByTestId("check").click();
    await expect(page.locator(`[data-task="${task.id}"]`)).toHaveAttribute("data-done", "true", {
      timeout: 60_000,
    });
  }
  // A draft line after the passing code: the newest copy of the file must survive the merge.
  const draft = `${step.filesAfter["main.js"]!}// my own note\n`;
  await setDoc(page, "main.js", draft);
  await page.waitForTimeout(800); // autosave runs 300 ms after the last change
  const expectedXp = exerciseXp + step.tasks.length * 10;

  await openDashboard(page);
  await expect(page.getByTestId("guest-note")).toBeVisible();
  await expect(page.getByTestId("xp-total")).toHaveText(`${expectedXp} XP`);

  // --- Sign up: the guest's work moves into the account ------------------------------------
  await signUpViaUi(page, { email, name: "Merge Tester", redirect: "/dashboard" });
  await page.waitForURL("**/dashboard");
  await expectSignedIn(page);
  await expect(page.getByTestId("dashboard")).toHaveAttribute("data-ready", "true");
  await expect(page.getByTestId("guest-note")).toHaveCount(0);
  await expect(page.getByTestId("xp-total")).toHaveText(`${expectedXp} XP`);
  await expect(page.getByTestId("continue-card")).toContainText(project.title);
  await expect(page.getByTestId("achievements-card")).toContainText("First task");

  await openWorkspace(page, project.slug);
  await expect(page.getByTestId("step-title")).toHaveText(step.title);
  await expect.poll(() => getDoc(page, "main.js"), { timeout: 60_000 }).toBe(draft);
  await first.close();

  // --- A second browser with nothing stored logs in -----------------------------------------
  const second = await browser.newContext();
  await isolate(second);
  const other = await second.newPage();
  await openDashboard(other);
  await expect(other.getByTestId("dashboard")).toHaveAttribute("data-empty", "true");
  await logInViaUi(other, { email });
  await other.waitForURL("**/dashboard");
  await expectSignedIn(other);
  await expect(other.getByTestId("xp-total")).toHaveText(`${expectedXp} XP`);
  await expect(other.getByTestId("continue-card")).toContainText(project.title);
  await expect(other.getByTestId("tracks-card")).toContainText(/First steps/i);

  await openWorkspace(other, project.slug);
  await expect(other.getByTestId("step-title")).toHaveText(step.title);
  await expect.poll(() => getDoc(other, "main.js"), { timeout: 60_000 }).toBe(draft);
  for (const task of step.tasks) {
    await expect(other.locator(`[data-task="${task.id}"]`)).toHaveAttribute("data-done", "true");
  }

  // The lesson remembers the passed exercise too.
  await openLesson(other, `/lessons/${lesson.track}/${lesson.slug}`);
  await expect(sectionHeading(other)).not.toContainText(`Section 1 of ${lesson.sections.length}`);
  await second.close();
});

test("changes on one signed-in browser reach another after a reload", async ({ browser }) => {
  const project = sampleProject();
  const email = uniqueEmail("live");
  const a = await browser.newContext();
  await isolate(a);
  const pageA = await a.newPage();
  await signUpViaUi(pageA, { email, redirect: "/dashboard" });
  await pageA.waitForURL("**/dashboard");
  await expectSignedIn(pageA);

  const b = await browser.newContext();
  await isolate(b);
  const pageB = await b.newPage();
  await logInViaUi(pageB, { email });
  await pageB.waitForURL("**/dashboard");
  await expect(pageB.getByTestId("dashboard")).toHaveAttribute("data-empty", "true");

  // Browser A writes code; the debounced sync sends it within a couple of seconds.
  await openWorkspace(pageA, project.slug);
  const code = `${project.initialFiles["main.js"]!}// written on browser A\n`;
  await setDoc(pageA, "main.js", code);
  await expect
    .poll(
      async () => {
        const response = await pageA.request.get("/api/code/project/constellation-map");
        return response.ok()
          ? ((await response.json()) as { files: Record<string, string> }).files["main.js"]
          : null;
      },
      { timeout: 60_000 },
    )
    .toBe(code);

  await openWorkspace(pageB, project.slug);
  await expect.poll(() => getDoc(pageB, "main.js"), { timeout: 60_000 }).toBe(code);
  await a.close();
  await b.close();
});
