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

test("a frame in the full trace moves the editor to its file and line", async ({ page }) => {
  const errors = trackConsoleErrors(page);
  await openProgram(page);
  const card = page.getByTestId("error-card");
  const summary = card.getByTestId("error-trace").locator("summary");
  await summary.click();
  await expect(summary).toHaveAttribute("aria-expanded", "true");

  const editor = page.getByTestId("code-editor");
  const activeFile = () => page.evaluate(() => window.__hoistEditor?.activeFile());
  // The cursor's line number, from CodeMirror's active-line gutter marker.
  const cursorLine = editor.locator(".cm-lineNumbers .cm-activeLineGutter");
  // CodeMirror loads on demand: under load the error card can show before the editor.
  await expect(editor.locator(".cm-content")).toBeVisible({ timeout: 120_000 });
  await expect.poll(activeFile, { timeout: 30_000 }).toBe("main.js");

  // Another file: the tab, the editor's file and the cursor all move, and the editor has focus.
  const toCart = card.getByRole("button", { name: "Go to cart.js line 2" });
  await expect(toCart).toHaveText(/^at lineTotal \(cart\.js:2:\d+\)$/);
  await toCart.click();
  await expect.poll(activeFile, { timeout: 30_000 }).toBe("cart.js");
  await expect(
    page.getByTestId("file-tabs").getByRole("button", { name: "cart.js" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(cursorLine).toHaveText("2");
  await expect(editor.locator(".cm-editor")).toHaveClass(/cm-focused/);

  // Keyboard: a focused frame button follows its link on Enter.
  const toMain = card.getByRole("button", { name: "Go to main.js line 17" });
  await toMain.focus();
  await page.keyboard.press("Enter");
  await expect.poll(activeFile, { timeout: 30_000 }).toBe("main.js");
  await expect(cursorLine).toHaveText("17");
  await expect(editor.locator(".cm-editor")).toHaveClass(/cm-focused/);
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
