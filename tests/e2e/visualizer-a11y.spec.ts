/**
 * The visualizer by keyboard, with a screen reader's view, at 360 px, and from a real lesson's
 * Visualize button (milestone 7).
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { noHorizontalScroll, openExample, recordExample } from "./visualizer-helpers";
import { openLesson } from "./workspace-helpers";

test.describe.configure({ timeout: 180_000 });

async function serious(page: Page) {
  const results = await new AxeBuilder({ page }).exclude("iframe").analyze();
  return results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`);
}

test("keyboard: arrows step, Home and End jump, Space plays and pauses", async ({ page }) => {
  const visualizer = await openExample(page, "recursion");
  const total = Number(await visualizer.getAttribute("data-total"));
  await visualizer.focus();
  await page.keyboard.press("ArrowRight");
  await expect(visualizer).toHaveAttribute("data-step", "1");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowLeft");
  await expect(visualizer).toHaveAttribute("data-step", "1");
  await page.keyboard.press("End");
  await expect(visualizer).toHaveAttribute("data-step", String(total - 1));
  await page.keyboard.press("Home");
  await expect(visualizer).toHaveAttribute("data-step", "0");
  // The current step is announced politely.
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("trace-live")).toHaveText(
    `Step 2 of ${total}. Calling factorial (line 1). n is 5.`,
  );
  // Space plays at the chosen speed and pauses again.
  await page.getByLabel("Speed").selectOption("4");
  await visualizer.focus();
  await page.keyboard.press("Space");
  await expect(page.getByTestId("trace-play")).toHaveText("Pause");
  await expect
    .poll(async () => Number(await visualizer.getAttribute("data-step")), { timeout: 10_000 })
    .toBeGreaterThan(3);
  await page.keyboard.press("Space");
  await expect(page.getByTestId("trace-play")).toHaveText("Play");
  const paused = await visualizer.getAttribute("data-step");
  await page.waitForTimeout(600);
  await expect(visualizer).toHaveAttribute("data-step", paused!);
  // Playing to the end stops by itself.
  await page.keyboard.press("End");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Space");
  await expect(visualizer).toHaveAttribute("data-step", String(total - 1));
  await expect(page.getByTestId("trace-play")).toHaveText("Play");
  // Every control is reachable with Tab and labelled.
  for (const name of ["First step", "Step back", "Step forward", "Last step"]) {
    await expect(page.getByRole("button", { name })).toBeVisible();
  }
  await expect(page.getByRole("slider", { name: "Step" })).toHaveAttribute(
    "aria-valuetext",
    `step ${total} of ${total}: call stack empty`,
  );
});

test("the scrubber works by keyboard and the code shows the current line", async ({ page }) => {
  await openExample(page, "loop");
  const scrubber = page.getByRole("slider", { name: "Step" });
  await scrubber.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(scrubber).toHaveAttribute("aria-valuetext", "step 3 of 15: line 4");
  await expect(page.locator(".cm-hoist-trace-line")).toHaveAttribute("data-trace-line", "4");
  await expect(page.locator(".cm-hoist-trace-marker")).toHaveCount(1);
  // The current line is not an error: no error colour or marker.
  await expect(page.locator(".cm-hoist-error-line")).toHaveCount(0);
});

for (const theme of ["light", "dark"] as const) {
  test(`axe: no serious or critical issues on the visualizer (${theme})`, async ({ page }) => {
    await page.addInitScript((t) => {
      try {
        localStorage.setItem("hoist-theme", t);
      } catch {
        // ignore
      }
    }, theme);
    for (const id of ["shared-reference", "event-loop"] as const) {
      const visualizer = await openExample(page, id);
      await visualizer.focus();
      await page.keyboard.press("End");
      await page.keyboard.press("ArrowLeft");
      expect(await serious(page)).toEqual([]);
      if (id === "event-loop") {
        await page.getByRole("tab", { name: "Memory" }).click();
        expect(await serious(page)).toEqual([]);
      }
    }
  });
}

test("360 px: panels stack, nothing scrolls sideways", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const visualizer = await openExample(page, "shared-reference");
  await visualizer.focus();
  await page.keyboard.press("End");
  await expect(page.getByTestId("memory-arrow")).toHaveCount(3);
  await noHorizontalScroll(page);
  const code = await page.locator(".cm-editor").boundingBox();
  const vars = await page.getByTestId("variables-panel").boundingBox();
  expect(vars!.y).toBeGreaterThan(code!.y + code!.height - 1);
  expect(vars!.width).toBeLessThanOrEqual(360);
  // The dialog is full screen on a phone.
  await page.getByTestId("visualize").click();
  const dialog = page.getByTestId("visualizer-dialog");
  await expect(dialog).toBeVisible();
  const box = await dialog.boundingBox();
  expect(Math.round(box!.width)).toBe(360);
  await expect(dialog.getByTestId("visualizer")).toBeVisible({ timeout: 60_000 });
  await noHorizontalScroll(page);
  expect(await serious(page)).toEqual([]);
});

test("a lesson example opens in the visualizer and focus comes back", async ({ page }) => {
  await openLesson(page, "/lessons/first-steps/printing");
  const button = page.getByTestId("visualize");
  await button.click();
  const dialog = page.getByRole("dialog", { name: "Step through the code" });
  await expect(dialog).toBeVisible();
  const visualizer = dialog.getByTestId("visualizer");
  await expect(visualizer).toBeVisible({ timeout: 60_000 });
  await expect(visualizer).toBeFocused();
  await expect(dialog.getByTestId("trace-step-description")).toHaveText("Line 1");
  await page.keyboard.press("ArrowRight");
  await expect(dialog.getByTestId("trace-step-description")).toHaveText("The call stack is empty");
  await expect(dialog.getByTestId("trace-console-line")).toHaveText(["Hello from JavaScript!"]);
  expect(await serious(page)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(button).toBeFocused();
});

test("the visualizer replays the learner's edited example, not the original", async ({ page }) => {
  await openLesson(page, "/lessons/first-steps/printing");
  await page.waitForFunction(() => !!document.querySelector(".cm-editor"), null, {
    timeout: 60_000,
  });
  const editor = page.locator(".cm-content").first();
  await editor.click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type("let total = 2 + 3;\nconsole.log(total);\n");
  await page.getByTestId("visualize").click();
  const dialog = page.getByRole("dialog", { name: "Step through the code" });
  const visualizer = dialog.getByTestId("visualizer");
  await expect(visualizer).toBeVisible({ timeout: 60_000 });
  await page.keyboard.press("End");
  await expect(dialog.locator('[data-testid=trace-var][data-name="total"]')).toContainText("5");
  await expect(dialog.getByTestId("trace-console-line")).toHaveText([
    "Hello from JavaScript!",
    "5",
  ]);
});

test("errors end the recording on the failing line, in the error colour", async ({ page }) => {
  await openExample(page, "loop");
  const files = { "main.js": "const user = { name: null };\nconsole.log(user.name.length);\n" };
  const result = await page.evaluate((f) => window.__hoistTrace!.record(f), files);
  expect(result.trace!.steps.at(-1)).toMatchObject({ event: "throw", line: 2 });
  expect(result.errors[0]).toMatchObject({ name: "TypeError", line: 2 });
  await page.evaluate((f) => window.__hoistTrace!.show(f), files);
  const visualizer = page.getByTestId("visualizer");
  await expect(visualizer).toHaveAttribute("data-total", "3");
  await expect(page.locator(".cm-editor")).toBeVisible({ timeout: 60_000 });
  await visualizer.focus();
  await page.keyboard.press("End");
  await expect(page.getByTestId("trace-step-description")).toHaveText(
    /^Error on line 2: TypeError: Cannot read properties of null/,
  );
  await expect(page.locator(".cm-hoist-error-line")).toHaveAttribute("data-error-line", "2");
  await expect(page.getByTestId("trace-error")).toHaveText(/^TypeError: /);
  // The prepared recording itself is complete and not capped.
  const rec = await recordExample(page, "loop");
  expect(rec.capped).toBe(false);
});

test("a long run stops recording at 2,000 steps and says so", async ({ page }) => {
  await openExample(page, "loop");
  await page.evaluate(() =>
    window.__hoistTrace!.show({
      "main.js":
        "let total = 0;\nfor (let i = 0; i < 5000; i++) {\n  total += i;\n}\nconsole.log(total);\n",
    }),
  );
  const visualizer = page.getByTestId("visualizer");
  await expect(visualizer).toHaveAttribute("data-total", "2000", { timeout: 60_000 });
  await expect(page.getByTestId("trace-capped")).toContainText(
    "Recording stopped after 2,000 steps",
  );
});

test("code that does not parse shows the error instead of a replay", async ({ page }) => {
  await openExample(page, "loop");
  await page.evaluate(() => window.__hoistTrace!.show({ "main.js": "let x = ;\n" }));
  await expect(page.getByTestId("visualizer-empty")).toContainText("stopped before its first step");
  await expect(page.getByTestId("error-card")).toContainText("SyntaxError");
});
