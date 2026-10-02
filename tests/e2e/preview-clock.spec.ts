/**
 * Content tooling pass 3: visible previews run on the real clock even when the project's checks
 * use the fake one (flashcard-quiz has `fakeClock: true`), and the workspace preview's
 * localStorage stays current between runs (no reload needed).
 */
import fs from "node:fs";
import path from "node:path";
import { expect, test, type FrameLocator } from "@playwright/test";
import { openWorkspace, setDoc } from "./workspace-helpers";

test.describe.configure({ timeout: 240_000 });

const projectFile = (slug: string, file: string) =>
  fs
    .readFileSync(path.join(process.cwd(), "content/tracks/the-dom/projects", slug, file), "utf8")
    .replace(/\r\n?/g, "\n");

async function secondsLeft(frame: FrameLocator): Promise<number> {
  const text = (await frame.locator("#timer").textContent()) ?? "";
  const match = /(\d+)/.exec(text);
  return match ? Number(match[1]) : NaN;
}

async function expectCountdown(frame: FrameLocator) {
  await expect(frame.locator("#timer")).toHaveText(/Time: \d+/, { timeout: 60_000 });
  const start = await secondsLeft(frame);
  expect(start).toBeGreaterThan(50);
  // Real time passes in the preview: the countdown ticks down by itself.
  await expect.poll(() => secondsLeft(frame), { timeout: 15_000 }).toBeLessThan(start);
}

test("the project overview preview counts down on the real clock", async ({ page }) => {
  await page.goto("/projects/flashcard-quiz");
  const preview = page.getByTestId("project-preview");
  await preview.scrollIntoViewIfNeeded();
  await expect(preview).toHaveAttribute("data-status", "done", { timeout: 90_000 });
  await expectCountdown(preview.frameLocator("iframe"));
});

test("the workspace preview counts down on the real clock", async ({ page }) => {
  await openWorkspace(page, "flashcard-quiz");
  await setDoc(page, "index.html", projectFile("flashcard-quiz", "solution/index.html"));
  await setDoc(page, "main.js", projectFile("flashcard-quiz", "solution/main.js"));
  const result = page.getByTestId("result-pane");
  await result.getByRole("button", { name: "Run", exact: true }).click();
  await expectCountdown(result.getByTestId("preview-frame").frameLocator("iframe"));
});

test("the workspace preview keeps localStorage current between runs", async ({ page }) => {
  await openWorkspace(page, "todo-list");
  await setDoc(page, "index.html", projectFile("todo-list", "solution/index.html"));
  await setDoc(page, "main.js", projectFile("todo-list", "solution/main.js"));
  const result = page.getByTestId("result-pane");
  const run = result.getByRole("button", { name: "Run", exact: true });
  const frame = () => result.getByTestId("preview-frame").frameLocator("iframe");
  await run.click();
  const item = `Buy milk ${Date.now()}`;
  await frame().locator("#new-item").fill(item);
  await frame().locator("#new-item").press("Enter");
  await expect(frame().locator("#list")).toContainText(item);
  // Run again: the new run starts from what the page just saved, without reloading the tab.
  await run.click();
  await expect(frame().locator("#list")).toContainText(item, { timeout: 30_000 });
});
