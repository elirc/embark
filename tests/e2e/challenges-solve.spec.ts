/**
 * Milestone 8, challenges (SPEC 5.9): the list (daily challenge, filters, search), solving the
 * easy challenge `shout` (visible tests with input/expected/actual, specific failure messages,
 * hidden tests as counts, XP once, the solution revealed), keyboard shortcuts, 360 px and axe.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { getDoc, setDoc, trackConsoleErrors, waitForEditor } from "./workspace-helpers";

test.describe.configure({ timeout: 180_000 });

async function seriousViolations(page: Page) {
  const results = await new AxeBuilder({ page }).exclude("iframe").analyze();
  return results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`);
}

async function openSolver(page: Page, id: string) {
  await page.goto(`/challenges/${id}`);
  await expect(page.getByTestId("challenge-solver")).toHaveAttribute("data-ready", "true", {
    timeout: 60_000,
  });
  await waitForEditor(page);
}

const SOLUTION = 'function shout(words) {\n  return words.toUpperCase() + "!";\n}\n';

test("the list shows the daily challenge, filters by difficulty and status, and searches", async ({
  page,
}) => {
  const errors = trackConsoleErrors(page);
  await page.goto("/challenges");
  await expect(page.getByRole("heading", { level: 1, name: "Challenges" })).toBeVisible();

  // Daily challenge: picked from the local date, links to a solver.
  const daily = page.getByTestId("daily-challenge");
  await expect(daily).toContainText(/Daily challenge · \d{4}-\d{2}-\d{2}/);
  await expect(daily.getByTestId("daily-link")).toHaveAttribute(
    "href",
    /^\/challenges\/[a-z0-9-]+$/,
  );
  const dailyHref = await daily.getByTestId("daily-link").getAttribute("href");
  await page.reload();
  await expect(page.getByTestId("daily-link")).toHaveAttribute("href", dailyHref!);

  const list = page.getByTestId("challenge-list");
  // The list shows a page of cards at a time; the count line has the whole catalogue.
  await expect(page.getByTestId("challenge-count")).toHaveText(/^\d+ challenges$/);
  const total = Number((await page.getByTestId("challenge-count").textContent())!.split(" ")[0]);
  expect(total).toBeGreaterThanOrEqual(15);

  await page.getByLabel("Difficulty").selectOption("hard");
  await expect(page.getByTestId("challenge-count")).toContainText(`of ${total} challenges`);
  await expect(page).toHaveURL(/\?difficulty=hard$/);
  const hard = list.locator("li[data-challenge]");
  expect(await hard.count()).toBeGreaterThan(0);
  for (const badge of await list.locator("[data-difficulty]").all()) {
    await expect(badge).toHaveAttribute("data-difficulty", "hard");
  }

  // Filters live in the URL: a reload keeps them.
  await page.reload();
  await expect(page.getByLabel("Difficulty")).toHaveValue("hard");

  await page.getByRole("button", { name: "Clear filters" }).click();
  await page.getByLabel("Search").fill("capital");
  await expect(list.locator("li[data-challenge='shout']")).toBeVisible();
  await page.getByLabel("Search").fill("zzzz nothing");
  await expect(page.getByText("No challenge matches these filters")).toBeVisible();
  await page.getByLabel("Search").fill("");

  await page.getByLabel("Concept").selectOption("string-methods");
  await expect(list.locator("li[data-challenge='shout']")).toBeVisible();
  await expect(list.locator("li[data-challenge='rectangle-area']")).toHaveCount(0);

  await page.goto("/challenges?status=solved");
  await expect(page.getByText("No challenge matches these filters")).toBeVisible();
  expect(errors).toEqual([]);
});

test("a guest solves `shout`: run visible tests, fail specifically, submit, earn XP, see the solution", async ({
  page,
}) => {
  const errors = trackConsoleErrors(page);
  await openSolver(page, "shout");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Shout it");
  await expect(page.getByTestId("examples")).toContainText('shout("hello")');
  await expect(page.getByTestId("statement").locator("table")).toBeVisible();

  // Run the visible tests on the starter: a table with input, expected and actual.
  await page.getByTestId("run-tests").click();
  const rows = page.getByTestId("test-row");
  await expect(rows).toHaveCount(3, { timeout: 60_000 });
  await expect(page.getByTestId("verdict-text")).toHaveText("0 of 3 visible tests pass.");
  // innerText: each cell also holds a card label ("Input", "Expected") that only narrow
  // layouts show, so compare what is rendered rather than the raw text content.
  await expect(rows.first().getByTestId("test-input")).toHaveText('"hello"', {
    useInnerText: true,
  });
  await expect(rows.first().getByTestId("test-expected")).toHaveText('"HELLO!"', {
    useInnerText: true,
  });
  await expect(rows.first().getByTestId("test-actual")).toContainText('"hello"');
  // The first failure is expanded with its message; others expand on request.
  await expect(page.getByTestId("test-details")).toHaveCount(1);
  await expect(page.getByTestId("test-details")).toContainText('shout("hello") returned "hello"');
  await rows.nth(1).getByRole("button", { name: "Details" }).click();
  await expect(page.getByTestId("test-details")).toHaveCount(2);

  // A wrong submission says exactly what is wrong.
  await setDoc(page, "main.js", "function shout(words) {\n  return words.toUpperCase();\n}\n");
  await page.getByTestId("submit").click();
  await expect(page.getByTestId("verdict-text")).toContainText(
    "Not yet: 0 of 3 visible and 0 of 4 hidden tests pass.",
    { timeout: 60_000 },
  );
  await expect(page.getByTestId("first-failure")).toHaveText('shout("hello") returned "HELLO".');
  // Said once: the first test's details (closed, nothing more to show) do not repeat it.
  await expect(page.getByTestId("results")).not.toContainText('shout("hello") returned "HELLO".');
  await expect(page.getByTestId("test-details")).toHaveCount(0);
  await expect(page.getByTestId("hidden-summary")).toContainText("Hidden tests: 0 of 4 pass");
  await expect(page.getByTestId("solution")).toHaveCount(0);

  // Passing the visible tests but not a hidden one: only counts and the authored label.
  await setDoc(
    page,
    "main.js",
    'function shout(words) {\n  return words[0].toUpperCase() + words.slice(1).toUpperCase() + "!";\n}\n',
  );
  await page.keyboard.press("Control+Shift+Enter");
  await expect(page.getByTestId("verdict-text")).toContainText("3 of 3 visible and 3 of 4 hidden", {
    timeout: 60_000,
  });
  await expect(page.getByTestId("first-failure")).toHaveText(
    /A hidden test failed: no words at all\./,
  );
  await expect(page.getByTestId("hidden-summary")).not.toContainText("no words at all");

  // A runtime error is explained in plain words.
  await setDoc(page, "main.js", "function shout(words) {\n  return word.toUpperCase();\n}\n");
  await page.getByTestId("run-tests").click();
  await expect(page.getByTestId("test-details").getByTestId("error-card")).toBeVisible({
    timeout: 60_000,
  });
  await expect(page.getByTestId("test-details")).toContainText("ReferenceError");

  // The solution passes everything: XP once, then the reference solution and an alternative.
  await setDoc(page, "main.js", SOLUTION);
  await page.getByTestId("submit").click();
  await expect(page.getByTestId("verdict-text")).toHaveText("Solved: all 7 tests pass.", {
    timeout: 60_000,
  });
  await expect(page.getByText("+20 XP")).toBeVisible();
  await expect(page.getByTestId("solved-badge")).toBeVisible();
  const solution = page.getByTestId("solution");
  await expect(solution.getByRole("heading", { name: "Reference solution" })).toBeFocused();
  await expect(solution).toContainText("toUpperCase()");
  await expect(solution.getByRole("heading", { name: "Another way to do it" })).toBeVisible();
  await expect(page.getByTestId("hidden-summary")).toContainText("no words at all");

  // Submitting again awards nothing more.
  await page.getByTestId("submit").click();
  await expect(page.getByTestId("verdict-text")).toHaveText("Solved: all 7 tests pass.", {
    timeout: 60_000,
  });
  await expect(page.getByText("+20 XP")).toHaveCount(0);

  // The code autosaved and the challenge counts as solved after a reload and in the list.
  await page.reload();
  await expect(page.getByTestId("challenge-solver")).toHaveAttribute("data-ready", "true");
  await waitForEditor(page);
  expect(await getDoc(page, "main.js")).toBe(SOLUTION);
  await expect(page.getByTestId("solution")).toBeVisible();
  await page.goto("/challenges?status=solved");
  await expect(page.getByTestId("challenge-list").locator("li[data-challenge]")).toHaveCount(1);
  await expect(page.locator("li[data-challenge='shout'] [data-status='solved']")).toBeVisible();
  expect(errors).toEqual([]);
});

test("the solver is keyboard operable and fits 360 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 760 });
  await openSolver(page, "rectangle-area");
  // Ctrl+Enter outside the editor runs the visible tests; ? opens the shortcut list.
  await page.getByRole("heading", { level: 1 }).click();
  await page.keyboard.press("Control+Enter");
  await expect(page.getByTestId("test-row").first()).toBeVisible({ timeout: 60_000 });
  await page.keyboard.press("?");
  await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeVisible();
  await page.keyboard.press("Escape");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await page.goto("/challenges");
  await expect(page.getByTestId("daily-link")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
});

test("challenge pages have no serious or critical axe violations", async ({ page }) => {
  await page.goto("/challenges");
  await expect(page.getByTestId("daily-link")).toBeVisible();
  expect(await seriousViolations(page)).toEqual([]);
  await openSolver(page, "shout");
  await page.getByTestId("run-tests").click();
  await expect(page.getByTestId("test-row").first()).toBeVisible({ timeout: 60_000 });
  expect(await seriousViolations(page)).toEqual([]);
});
