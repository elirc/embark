import AxeBuilder from "@axe-core/playwright";
import { expect as baseExpect, test } from "@playwright/test";
import {
  getPracticeChallenge,
  PRACTICE_COUNT,
  PRACTICE_FAMILIES,
  practiceId,
} from "@/lib/practice/catalog";
import { getDoc, setDoc, trackConsoleErrors, waitForEditor } from "./workspace-helpers";

test.use({ actionTimeout: 60_000, navigationTimeout: 180_000 });
test.describe.configure({ timeout: 180_000 });
const expect = baseExpect.configure({ timeout: 60_000 });

test("all practice families accept references and reject mistakes in the actual browser sandbox", async ({
  page,
}) => {
  test.setTimeout(Math.max(300_000, PRACTICE_FAMILIES.length * 12_000));
  await page.goto("/dev/check");
  await page.waitForFunction(() => window.__hoistCheck?.ready === true, null, { timeout: 60_000 });
  for (const [index, family] of PRACTICE_FAMILIES.entries()) {
    const challenge = getPracticeChallenge(practiceId(family.id, index % 2 === 0 ? 1 : 60))!;
    // Playwright's object argument transport can discard an own "__proto__" key.
    // JSON text preserves that edge case for the reserved-property test.
    const outcomes = await page.evaluate(async (json) => {
      const input = JSON.parse(json);
      const host = window.__hoistCheck!.host;
      const solution = await host.challenge(input, input.solution);
      const wrong = await host.challenge(input, input.wrongSolution);
      return {
        solutionPass: solution.pass,
        wrongPass: wrong.pass,
        solutionError: solution.pass
          ? ""
          : (solution.cases.find((item) => !item.pass)?.message ??
            solution.error?.message ??
            "Reference failed without case details"),
      };
    }, JSON.stringify(challenge));
    expect(outcomes.solutionPass, `${challenge.id}: ${outcomes.solutionError}`).toBe(true);
    expect(outcomes.wrongPass, `${challenge.id}: wrong answer accepted`).toBe(false);
  }
});

test("new nested JSON and weighted graph references submit through practice pages", async ({
  page,
}) => {
  for (const family of ["json-number-paths", "weighted-distances"]) {
    const challenge = getPracticeChallenge(practiceId(family, 60))!;
    await page.goto(`/practice/${challenge.id}`);
    await expect(page.getByTestId("challenge-solver")).toHaveAttribute("data-ready", "true");
    await waitForEditor(page);
    await page.getByRole("button", { name: "Reveal worked solution" }).click();
    const renderedSource = await page.getByLabel("Worked practice solution").textContent();
    expect(renderedSource, `${challenge.id}: worked source rendered`).toBeTruthy();
    await setDoc(page, "main.js", renderedSource!);
    await page.getByTestId("submit").click();
    await expect(page.getByTestId("verdict-text"), challenge.id).toHaveAttribute(
      "data-result",
      "pass",
    );
  }
});

test("reserved own keys survive practice page props and sandbox submission", async ({ page }) => {
  const challenge = getPracticeChallenge(practiceId("query-pairs", 1))!;
  await page.goto(`/practice/${challenge.id}`);
  await expect(page.getByTestId("challenge-solver")).toHaveAttribute("data-ready", "true", {
    timeout: 60_000,
  });
  await waitForEditor(page);
  await setDoc(page, "main.js", challenge.solution);
  await page.getByTestId("submit").click();
  await expect(page.getByTestId("verdict-text")).toHaveAttribute("data-result", "pass", {
    timeout: 60_000,
  });
});

test("practice bank shows honest counts, deterministic daily pick, and shareable family filters", async ({
  page,
}) => {
  const errors = trackConsoleErrors(page);
  await page.goto("/practice");
  await expect(page.getByRole("heading", { level: 1, name: "Practice bank" })).toBeVisible();
  await expect(page.getByText("18,000 generated practice variants", { exact: true })).toBeVisible();
  await expect(page.locator("[data-practice-family]")).toHaveCount(30);
  await page.getByRole("button", { name: "Next page" }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByText("Page 2 of 10", { exact: false })).toBeVisible();
  await page.reload();
  await expect(page.locator("[data-practice-family]")).toHaveCount(30);
  const daily = page.getByTestId("daily-practice-link");
  await expect(daily).toHaveAttribute("href", /^\/practice\/practice-[a-z-]+-\d{3}$/);
  const href = await daily.getAttribute("href");
  await page.reload();
  await expect(daily).toHaveAttribute("href", href!);
  await page.getByRole("combobox", { name: "Difficulty", exact: true }).selectOption("hard");
  await expect(page).toHaveURL(/difficulty=hard/);
  await expect(page.locator("[data-practice-family]")).toHaveCount(
    Math.min(30, PRACTICE_FAMILIES.filter((family) => family.difficulty === "hard").length),
  );
  await page.getByLabel("Search practice").fill("binary");
  await expect(page.locator("[data-practice-family]")).toHaveCount(1);
  await expect(page.locator('[data-practice-family="lower-bound"]')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Search practice")).toHaveValue("binary");
  await page.getByLabel("Search practice").fill("no such drill");
  await expect(page.getByText("No practice family matches these filters")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.locator("[data-practice-family]")).toHaveCount(30);
  await page.getByRole("combobox", { name: "Practice family", exact: true }).selectOption("chunks");
  await expect(page.locator("[data-practice-family]")).toHaveCount(1);
  const surprise = page.getByTestId("surprise-practice-link");
  await expect(surprise).toHaveAttribute("href", /^\/practice\/practice-chunks-\d{3}$/);
  const surpriseHref = await surprise.getAttribute("href");
  await page.reload();
  await expect(surprise).toHaveAttribute("href", surpriseHref!);
  expect(errors).toEqual([]);
});

test("a practice variant runs in the sandbox, saves independently, reveals help, and updates family progress", async ({
  page,
}) => {
  const errors = trackConsoleErrors(page);
  const first = getPracticeChallenge(practiceId("affine-map", 1))!;
  const second = getPracticeChallenge(practiceId("affine-map", 2))!;
  await page.goto(`/practice/${first.id}`);
  await expect(page.getByTestId("challenge-solver")).toHaveAttribute("data-ready", "true", {
    timeout: 60_000,
  });
  await waitForEditor(page);
  await page.getByRole("button", { name: "Reveal hint 1" }).click();
  await expect(page.getByText(first.hints[0], { exact: true })).toBeVisible();
  await setDoc(page, "main.js", first.wrongSolution);
  await page.getByTestId("submit").click();
  await expect(page.getByTestId("verdict-text")).toHaveAttribute("data-result", "fail", {
    timeout: 60_000,
  });
  await page.getByRole("button", { name: "Reveal worked solution" }).click();
  await expect(page.getByTestId("practice-study-solution")).toBeVisible();
  await expect(page.getByTestId("solved-badge")).toHaveCount(0);
  await setDoc(page, "main.js", first.solution);
  await page.getByTestId("submit").click();
  await expect(page.getByTestId("verdict-text")).toHaveAttribute("data-result", "pass", {
    timeout: 60_000,
  });
  await expect(page.getByTestId("solved-badge")).toBeVisible();
  await page.getByTestId("next-practice-variant").click();
  await expect(page).toHaveURL(`/practice/${second.id}`);
  await expect(page.getByTestId("challenge-solver")).toHaveAttribute("data-ready", "true");
  await waitForEditor(page);
  await expect.poll(() => getDoc(page, "main.js")).toBe(second.starter);
  await expect(page.getByTestId("solved-badge")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Reveal hint 1" })).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId("challenge-solver")).toHaveAttribute("data-ready", "true");
  await waitForEditor(page);
  await expect.poll(() => getDoc(page, "main.js")).toBe(first.solution);
  await expect(page.getByTestId("solved-badge")).toBeVisible();
  await page.goto("/practice?family=affine-map");
  await expect(page.getByTestId("practice-progress")).toHaveText(
    `1 / ${PRACTICE_COUNT.toLocaleString("en-US")} variants solved`,
  );
  const card = page.locator('[data-practice-family="affine-map"]');
  await expect(card).toContainText("1 / 60 solved");
  await expect(card.getByRole("link", { name: "Continue Transform every number" })).toHaveAttribute(
    "href",
    `/practice/${second.id}`,
  );
  expect(errors).toEqual([]);
});

test("practice pages fit a narrow screen, have accessible controls, and reject invalid IDs", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/practice");
  await expect(page.getByTestId("daily-practice-link")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
  const listAudit = await new AxeBuilder({ page }).analyze();
  expect(
    listAudit.violations.filter(
      (issue) => issue.impact === "serious" || issue.impact === "critical",
    ),
  ).toEqual([]);
  await page.goto(`/practice/${practiceId("merge-intervals", 60)}`);
  await expect(page.getByTestId("challenge-solver")).toHaveAttribute("data-ready", "true", {
    timeout: 60_000,
  });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
  const solverAudit = await new AxeBuilder({ page }).exclude("iframe").analyze();
  expect(
    solverAudit.violations.filter(
      (issue) => issue.impact === "serious" || issue.impact === "critical",
    ),
  ).toEqual([]);
  await page.goto("/practice/practice-affine-map-061");
  await expect(page.getByRole("heading", { name: "Practice variant not found" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse the practice bank" })).toHaveAttribute(
    "href",
    "/practice",
  );
});
