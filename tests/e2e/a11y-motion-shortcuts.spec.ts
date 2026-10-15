/**
 * Milestone 12 (SPEC 5.18, 8): reduced motion and the keyboard escape from the editor.
 *
 * - With `prefers-reduced-motion: reduce`, passing a task runs no CSS animation or transition
 *   (the `.hoist-pass` pulse is off and nothing is animating afterwards) and the pen draws
 *   without animation (`animate: false` in the run request the host posts to the sandbox).
 * - The `?` list in the workspace shows every SPEC 8 shortcut.
 * - Every editor (lesson, workspace, playground, challenge) shows the "Escape then Tab" note
 *   and the note is true: Tab inside the editor indents, Escape then Tab leaves it.
 */
import { test, type Page } from "@playwright/test";
import { expect, open, openLessonSlow, openWorkspaceSlow, SLOW_SERVER } from "./a11y-helpers";
import { sampleLesson, sampleProject, setDoc } from "./workspace-helpers";

test.describe.configure({ timeout: 900_000 });
test.use(SLOW_SERVER);

declare global {
  interface Window {
    __hoistPosted?: unknown[];
  }
}

test.describe("reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("a passed task animates nothing and the pen draws instantly", async ({ page }) => {
    // Record every message the host posts to a sandbox (lib/runner/frame-transport uses a
    // MessagePort), so the test can read the `animate` flag of the run requests.
    await page.addInitScript(() => {
      const original = MessagePort.prototype.postMessage;
      window.__hoistPosted = [];
      MessagePort.prototype.postMessage = function (this: MessagePort, ...args: unknown[]) {
        window.__hoistPosted!.push(args[0]);
        return (original as (...a: unknown[]) => void).apply(this, args);
      };
    });
    const project = sampleProject();
    const practice = project.steps.findIndex((s) => s.kind === "practice");
    const step = project.steps[practice]!;
    await openWorkspaceSlow(page, project.slug);
    await expect(page.getByTestId("result-pane").getByTestId("canvas-description")).toContainText(
      /drew|empty/,
      { timeout: 300_000 },
    );
    expect(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(
      true,
    );

    for (let i = 0; i < practice; i++) await page.getByTestId("next-step").click();
    await setDoc(page, "main.js", step.filesAfter["main.js"]!);
    await page.getByTestId("check").click();
    await expect(page.locator(`[data-task="${step.tasks[0]!.id}"]`)).toHaveAttribute(
      "data-done",
      "true",
      { timeout: 300_000 },
    );
    const mark = page.locator(".hoist-pass").first();
    await expect(mark).toBeVisible();
    await expect(mark).toHaveCSS("animation-name", "none");

    // Nothing is animating: no running or pending CSS animation or transition longer than 0 ms
    // (the reduced-motion rule clamps durations to 0.01 ms, which counts as none).
    const running = await page.evaluate(() =>
      document
        .getAnimations()
        .filter((a) => a.playState === "running" || a.pending)
        .map((a) => {
          const duration = Number(a.effect?.getComputedTiming().duration ?? 0);
          const target = (a.effect as KeyframeEffect | null)?.target as Element | null;
          const name =
            a instanceof CSSTransition
              ? a.transitionProperty
              : a instanceof CSSAnimation
                ? a.animationName
                : "script";
          return {
            duration,
            label: `${name} on ${target?.tagName ?? "?"}.${String(target?.className ?? "")} ${duration}ms`,
          };
        })
        .filter((a) => a.duration > 0.01)
        .map((a) => a.label),
    );
    expect(running).toEqual([]);

    // Every run request the page posted to a sandbox asked for no pen animation.
    const requests = await page.evaluate(() =>
      (window.__hoistPosted ?? [])
        .filter(
          (m): m is { type: string; request: { animate?: boolean } } =>
            typeof m === "object" && m !== null && (m as { type?: string }).type === "run",
        )
        .map((m) => m.request.animate),
    );
    expect(requests.length).toBeGreaterThan(0);
    expect(requests.every((a) => a === false)).toBe(true);
  });
});

test("the workspace's ? dialog lists every SPEC 8 shortcut", async ({ page }) => {
  const project = sampleProject();
  await openWorkspaceSlow(page, project.slug);
  await page.locator("body").focus();
  await page.keyboard.press("?");
  const dialog = page.getByRole("dialog", { name: "Keyboard shortcuts" });
  await expect(dialog).toBeVisible();
  const rows = dialog.getByRole("row");
  const texts = (await rows.allInnerTexts()).map((t) => t.replace(/\s+/g, " ").trim());
  const expected: RegExp[] = [
    /^Ctrl \+ Enter Run/,
    /^Ctrl \+ Shift \+ Enter Check the current task/,
    /^Alt \+ → Next step/,
    /^Alt \+ ← Previous step/,
    /^Ctrl \+ \/ Comment or uncomment/,
    /^Esc then Tab Leave the editor/,
    /^Ctrl \+ K Search/,
    /^\? Show this list/,
  ];
  for (const pattern of expected) {
    expect(
      texts.some((t) => pattern.test(t)),
      `${pattern} is listed in ${texts}`,
    ).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

/**
 * The note under an editor is visible, is its accessible description, and is true: Tab in the
 * editor indents, Escape then Tab moves focus out to the next control.
 */
async function escapeNoteIsTrue(page: Page, editorName: RegExp) {
  const editor = page.getByRole("textbox", { name: editorName });
  await expect(editor).toBeVisible({ timeout: 300_000 });
  const note = page
    .getByText("Press Escape then Tab to leave the editor.")
    .filter({ visible: true })
    .first();
  await expect(note).toBeVisible();
  await expect(editor).toHaveAccessibleDescription(/Press Escape then Tab to leave the editor/);

  await editor.click();
  await expect(editor).toBeFocused();
  await page.keyboard.press("Control+End");
  const before = await editor.innerText();
  await page.keyboard.press("Tab");
  await expect(editor).toBeFocused();
  expect((await editor.innerText()).length).toBeGreaterThan(before.length);
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Tab");
  await expect(editor).not.toBeFocused();
  const focused = await page.evaluate(() => {
    const el = document.activeElement;
    return el
      ? `${el.tagName.toLowerCase()} ${el.closest(".cm-editor") ? "in-editor" : "out"}`
      : "";
  });
  expect(focused).toMatch(/ out$/);
}

test("Escape then Tab leaves the editor: lesson, workspace, playground, challenge", async ({
  page,
}) => {
  // Four routes, each possibly compiled on first visit by the shared dev server.
  test.setTimeout(1_500_000);
  const lesson = sampleLesson();
  await openLessonSlow(page, `/lessons/${lesson.track}/${lesson.slug}`);
  await escapeNoteIsTrue(page, /^Example code/);

  await openWorkspaceSlow(page, sampleProject().slug);
  await escapeNoteIsTrue(page, /^Project code/);

  await open(page, "/playground");
  await escapeNoteIsTrue(page, /^Playground editor/);

  await open(page, "/challenges/shout");
  await escapeNoteIsTrue(page, /^Code editor for/);
});
