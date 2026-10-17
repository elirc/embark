/**
 * Follow-up pass (UI leftovers), on the challenge solver (`caesar-shift`):
 * - a failed submit says the first failure's message once, in the verdict, and the test's
 *   details do not repeat it;
 * - a frame of a thrown error's full trace is a "Go to main.js line N" button that puts the
 *   editor's cursor on that line and focuses it.
 */
import { expect, test, type Page } from "@playwright/test";
import { setDoc, trackConsoleErrors, waitForEditor } from "./workspace-helpers";

// The shared dev server is slow under load: generous timeouts.
test.describe.configure({ timeout: 480_000 });

async function openSolver(page: Page) {
  await page.goto("/challenges/caesar-shift", { waitUntil: "domcontentloaded", timeout: 240_000 });
  await expect(page.getByTestId("challenge-solver")).toHaveAttribute("data-ready", "true", {
    timeout: 240_000,
  });
  await waitForEditor(page);
}

const WRONG = "function shiftLetters(text, amount) {\n  return text.toUpperCase();\n}\n";

// Throws inside `letterAt` (line 2), called from `shiftLetters` (line 5).
const THROWS = [
  "function letterAt(text, i) {",
  "  return text.missing[i];",
  "}",
  "function shiftLetters(text, amount) {",
  "  return letterAt(text, 0);",
  "}",
  "",
].join("\n");

test("a failed submit says the first failure's message once", async ({ page }) => {
  const errors = trackConsoleErrors(page);
  await openSolver(page);
  await setDoc(page, "main.js", WRONG);
  await page.getByTestId("submit").click();
  const verdict = page.getByTestId("verdict-text");
  await expect(verdict).toContainText("Not yet: 0 of 3 visible", { timeout: 120_000 });

  const message = (await page.getByTestId("first-failure").textContent())!.trim();
  expect(message).toMatch(/^shiftLetters\("abc", 1\) returned "ABC"/);
  // Once on the page: in the verdict, not again in the first test's details.
  const solver = page.getByTestId("challenge-solver");
  await expect(solver.getByText(message, { exact: true })).toHaveCount(1);
  await expect(page.getByTestId("results").getByText(message, { exact: true })).toHaveCount(0);
  // Its details had nothing more to show, so they stay closed until asked for.
  const firstRow = page.getByTestId("test-row").first();
  await expect(firstRow.getByRole("button", { name: "Details" })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await firstRow.getByRole("button", { name: "Details" }).click();
  await expect(page.getByTestId("test-details")).toHaveCount(1);
  await expect(page.getByTestId("test-details")).not.toContainText(message);
  await expect(solver.getByText(message, { exact: true })).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("a frame of a thrown error goes to its line in the editor", async ({ page }) => {
  const errors = trackConsoleErrors(page);
  await openSolver(page);
  await setDoc(page, "main.js", THROWS);
  await page.getByTestId("run-tests").click();

  // The first failure threw: its details are open with the error card.
  const card = page.getByTestId("test-details").getByTestId("error-card");
  await expect(card).toBeVisible({ timeout: 120_000 });
  await expect(card).toContainText("TypeError");
  const summary = card.getByTestId("error-trace").locator("summary");
  await summary.click();
  await expect(summary).toHaveAttribute("aria-expanded", "true");

  const editor = page.getByTestId("code-editor");
  const cursorLine = editor.locator(".cm-lineNumbers .cm-activeLineGutter");
  const toCaller = card.getByRole("button", { name: "Go to main.js line 5" });
  await expect(toCaller).toHaveText(/^at shiftLetters \(main\.js:5:\d+\)$/);
  await toCaller.click();
  await expect(cursorLine).toHaveText("5");
  await expect(editor.locator(".cm-editor")).toHaveClass(/cm-focused/);

  // Keyboard: Enter on a focused frame button follows it too.
  const toThrow = card.getByRole("button", { name: "Go to main.js line 2" });
  await toThrow.focus();
  await page.keyboard.press("Enter");
  await expect(cursorLine).toHaveText("2");
  await expect(editor.locator(".cm-editor")).toHaveClass(/cm-focused/);
  expect(errors).toEqual([]);
});
