/**
 * Milestone 12, UI polish: a ReferenceError thrown in one file of a two-file program shows the
 * error card's top-frame place plus a "Show full trace" disclosure naming both files, and stack
 * text the learner's code logs itself (`console.log(err.stack)`, `console.trace()`) shows the
 * learner's file names instead of blob URLs. Runs in the playground (console mode), opened from
 * a share link so the two files are there from the start.
 */
import { expect, test, type Page } from "@playwright/test";
import { encodeShare } from "@/lib/share/encode";
import { trackConsoleErrors } from "./workspace-helpers";

// The shared dev server is slow under load: generous timeouts.
test.describe.configure({ timeout: 480_000 });

const files = {
  "main.js": [
    'import { lineTotal } from "./cart.js";',
    "",
    "function orderTotal(items) {",
    "  let total = 0;",
    "  for (const item of items) {",
    "    total += lineTotal(item);",
    "  }",
    "  return total;",
    "}",
    "",
    "try {",
    "  orderTotal([{ price: 2 }]);",
    "} catch (err) {",
    "  console.log(err.stack);",
    "}",
    'console.trace("checkpoint");',
    "console.log(orderTotal([{ price: 3 }]));",
    "",
  ].join("\n"),
  "cart.js": "export function lineTotal(item) {\n  return item.price * quantity;\n}\n",
};

async function openProgram(page: Page) {
  const encoded = await encodeShare({ mode: "console", files });
  await page.goto(`/playground#${encoded}`, { waitUntil: "domcontentloaded", timeout: 240_000 });
  await expect(page.getByTestId("playground")).toHaveAttribute("data-ready", "true", {
    timeout: 240_000,
  });
  await page.getByTestId("run").click();
  await expect(page.getByTestId("error-card")).toBeVisible({ timeout: 120_000 });
}

test("the error card shows the full trace across both files", async ({ page }) => {
  const errors = trackConsoleErrors(page);
  await openProgram(page);
  const card = page.getByTestId("error-card");
  await expect(card).toContainText("ReferenceError: quantity is not defined");
  await expect(card).toContainText(/At cart\.js, line 2, column \d+/);

  const details = card.getByTestId("error-trace");
  const summary = details.locator("summary");
  await expect(summary).toHaveText(/Show full trace \(3 frames\)/);
  await expect(summary).toHaveAttribute("aria-expanded", "false");
  const frames = card.getByTestId("error-trace-frames").getByRole("listitem");
  await expect(frames.first()).toBeHidden();

  // Keyboard: the summary is focusable and Enter opens it.
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(summary).toHaveAttribute("aria-expanded", "true");
  await expect(summary).toHaveText(/Hide full trace/);
  await expect(frames).toHaveCount(3);
  await expect(frames.nth(0)).toHaveText(/^at lineTotal \(cart\.js:2:\d+\)$/);
  await expect(frames.nth(1)).toHaveText(/^at orderTotal \(main\.js:6:\d+\)$/);
  await expect(frames.nth(2)).toHaveText(/^at main\.js:17:\d+$/);
  await expect(card).not.toContainText("blob:");

  // Mouse: a click closes it again.
  await summary.click();
  await expect(summary).toHaveAttribute("aria-expanded", "false");
  await expect(frames.first()).toBeHidden();
  expect(errors).toEqual([]);
});

test("stacks the learner's code logs show file names, not blob URLs", async ({ page }) => {
  await openProgram(page);
  const output = page.getByTestId("console-output");
  const lines = output.getByRole("listitem");
  await expect(lines).toHaveCount(2);

  // console.log(err.stack): the header, then only frames from the learner's files.
  const logged = (await lines.nth(0).textContent()) ?? "";
  expect(logged.split("\n")).toEqual([
    "ReferenceError: quantity is not defined",
    expect.stringMatching(/^ {4}at lineTotal \(cart\.js:2:\d+\)$/),
    expect.stringMatching(/^ {4}at orderTotal \(main\.js:6:\d+\)$/),
    expect.stringMatching(/^ {4}at main\.js:12:\d+$/),
  ]);

  // console.trace("checkpoint"): its argument, then the call site.
  const traced = (await lines.nth(1).textContent()) ?? "";
  expect(traced.split("\n")).toEqual([
    "checkpoint",
    expect.stringMatching(/^ {4}at main\.js:16:\d+$/),
  ]);
  await expect(output).not.toContainText("blob:");
});
