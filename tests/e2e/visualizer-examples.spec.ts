/**
 * The five prepared examples replay correctly in the browser (SPEC 9 milestone 7 "done when"):
 * each is recorded in the real sandbox, then the UI is scrubbed to key steps and the variables
 * panel, the call stack, the memory view's arrows and the event-loop queues are checked.
 */
import { expect, test } from "@playwright/test";
import { openExample, recordExample, seek, variable } from "./visualizer-helpers";

test.describe.configure({ timeout: 180_000 });

test("loop: sum grows by each number", async ({ page }) => {
  await openExample(page, "loop");
  const rec = await recordExample(page, "loop");
  await expect(page.getByTestId("visualizer")).toHaveAttribute(
    "data-total",
    String(rec.steps.length),
  );
  const changes = rec.steps.filter((s) =>
    s.scopes.some((sc) => sc.vars.some((v) => v.name === "sum" && v.changed)),
  );
  expect(changes).toHaveLength(6);
  for (const [i, expected] of ["0", "1", "3", "6", "10", "15"].entries()) {
    await seek(page, changes[i]!.step);
    await expect(variable(page, "sum")).toHaveText(`${expected} (changed)`);
    await expect(page.getByTestId("call-frame")).toHaveCount(1);
  }
  // Inside the loop body the loop variable has its own block scope.
  const inside = rec.steps.find((s) => s.line === 5)!;
  await seek(page, inside.step);
  await expect(variable(page, "n", "for...of loop")).toHaveText("1");
  await expect(page.locator(".cm-hoist-trace-line")).toHaveAttribute("data-trace-line", "5");
  await expect(page.getByTestId("memory-arrow")).toHaveCount(1);
  // The last step: the stack is empty and the console shows the total.
  await seek(page, rec.steps.length - 1);
  await expect(page.getByTestId("trace-step-description")).toHaveText("The call stack is empty");
  await expect(page.getByTestId("call-frame")).toHaveCount(0);
  await expect(page.getByTestId("trace-console-line")).toHaveText(["The total is 15"]);
});

test("closure: count persists in makeCounter's scope across calls", async ({ page }) => {
  await openExample(page, "closure");
  const rec = await recordExample(page, "closure");
  const returns = rec.steps.filter((s) => s.event === "return" && s.fn === "increment");
  expect(returns).toHaveLength(3);
  for (const [i, step] of returns.entries()) {
    await seek(page, step.step);
    await expect(variable(page, "count", "makeCounter")).toHaveText(String(i + 1));
    await expect(page.getByTestId("call-frame")).toHaveCount(2);
    await expect(page.getByTestId("call-frame").first()).toHaveAttribute("data-fn", "increment");
    await expect(page.getByTestId("trace-step-description")).toHaveText(
      `increment returns ${i + 1} (line 5)`,
    );
  }
  // makeCounter itself returned long ago: it is not on the stack, yet its count lives on.
  await expect(page.locator('[data-testid=call-frame][data-fn="makeCounter"]')).toHaveCount(0);
});

test("recursion: the stack grows to five factorial frames and unwinds", async ({ page }) => {
  await openExample(page, "recursion");
  const rec = await recordExample(page, "recursion");
  const deepest = rec.steps.reduce((a, s) => (s.callStack.length > a.callStack.length ? s : a));
  await seek(page, deepest.step);
  await expect(page.locator('[data-testid=call-frame][data-fn="factorial"]')).toHaveCount(5);
  await expect(variable(page, "n", "factorial")).toHaveText(/^1/);
  const returns = rec.steps.filter((s) => s.event === "return");
  const values = ["1", "2", "6", "24", "120"];
  for (const [i, step] of returns.entries()) {
    await seek(page, step.step);
    await expect(page.locator('[data-testid=call-frame][data-fn="factorial"]')).toHaveCount(5 - i);
    await expect(page.getByTestId("trace-step-description")).toHaveText(
      new RegExp(`^factorial returns ${values[i]} `),
    );
  }
  await seek(page, rec.steps.length - 1);
  await expect(variable(page, "result")).toHaveText("120");
});

test("shared reference: two arrows to one array, which changes for both", async ({ page }) => {
  await openExample(page, "shared-reference");
  const rec = await recordExample(page, "shared-reference");
  const beforePush = rec.steps.find((s) => s.line === 5)!;
  await seek(page, beforePush.step);
  await expect(variable(page, "sameScores")).toHaveText("[10, 20, 30]");
  await expect(page.getByTestId("memory-arrow")).toHaveCount(3);
  const afterPush = rec.steps.find((s) => s.line === 7)!;
  await seek(page, afterPush.step);
  await expect(variable(page, "scores")).toHaveText("[10, 20, 30, 40]");
  await expect(variable(page, "sameScores")).toHaveText("[10, 20, 30, 40]");
  await expect(variable(page, "copy")).toHaveText("[10, 20, 30]");
  const arrows = page.getByTestId("memory-arrow");
  await expect(arrows).toHaveCount(3);
  const targets = await arrows.evaluateAll((els) =>
    els.map((el) => [el.getAttribute("data-from"), el.getAttribute("data-to")]),
  );
  expect(targets[0]![1]).toBe(targets[1]![1]);
  expect(targets[2]![1]).not.toBe(targets[0]![1]);
  await expect(page.getByTestId("memory-box")).toHaveCount(2);
  await expect(
    page.locator(`[data-testid=memory-box][data-heap-id="${targets[0]![1]}"]`),
  ).toHaveAttribute("data-mutated", "true");
});

test("event loop: microtasks run before the timeout, as the queues show", async ({ page }) => {
  await openExample(page, "event-loop");
  const rec = await recordExample(page, "event-loop");
  await expect(page.getByRole("tab", { name: "Event loop" })).toHaveAttribute(
    "aria-selected",
    "true",
  );

  // The script has finished: two microtasks are queued, one then waits, the timeout is ready.
  const idle = rec.steps.find((s) => s.event === "idle")!;
  await seek(page, idle.step);
  await expect(page.getByTestId("loop-running")).toHaveText("The call stack is empty.");
  await expect(page.getByTestId("loop-microtask")).toHaveCount(2);
  await expect(page.getByTestId("loop-microtask").first()).toHaveAttribute("data-kind", "then");
  await expect(page.getByTestId("loop-waiting")).toHaveCount(1);
  await expect(page.getByTestId("loop-task")).toHaveCount(1);
  await expect(page.getByTestId("loop-log-entry").last()).toHaveText(/runs the next microtask/);
  await expect(page.getByTestId("trace-console-line")).toHaveText([
    "A: the script starts",
    "B: the script ends",
  ]);

  // Inside the timeout callback every microtask has already run.
  const inTimeout = rec.steps.find((s) => s.line === 4)!;
  await seek(page, inTimeout.step);
  await expect(page.getByTestId("loop-running")).toHaveText("Running: setTimeout callback");
  await expect(page.getByTestId("loop-microtask")).toHaveCount(0);
  await expect(page.getByTestId("loop-task")).toHaveCount(0);
  await expect(page.getByTestId("loop-frame")).toHaveText(["setTimeout callback()"]);
  await expect(page.getByTestId("trace-console-line")).toHaveCount(5);

  await seek(page, rec.steps.length - 1);
  await expect(page.getByTestId("trace-console-line").last()).toHaveText(
    "F: the timeout callback runs",
  );
  await expect(page.getByTestId("loop-log-entry").last()).toHaveText(/nothing left to run/);
});
