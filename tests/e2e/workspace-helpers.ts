/**
 * Shared helpers for the lesson player and workspace end-to-end tests (milestone 4).
 *
 * The sample lesson and project are loaded straight from their content modules (not the whole
 * registry), so tests use the same solutions the validator checks and are not disturbed by
 * other content being written at the same time.
 */
import path from "node:path";
import { expect, type Locator, type Page } from "@playwright/test";
import { buildContent, type RegistryEntry } from "@/lib/content/core";
import type { Lesson, Project } from "@/lib/content/schemas";
import * as printingModule from "@/content/tracks/first-steps/lessons/printing/lesson";
import * as callingModule from "@/content/tracks/first-steps/lessons/calling-functions/lesson";
import * as constellationModule from "@/content/tracks/first-steps/projects/constellation-map/project";

const CONTENT_ROOT = path.join(process.cwd(), "content");

function load(entries: RegistryEntry[]) {
  const { content, issues } = buildContent(entries, CONTENT_ROOT);
  const errors = issues.filter((i) => i.severity === "error");
  if (errors.length > 0) throw new Error(errors.map((e) => `${e.file}: ${e.message}`).join("\n"));
  return content;
}

export function sampleLesson(): Lesson {
  return load([
    {
      kind: "lesson",
      file: "tracks/first-steps/lessons/printing/lesson.ts",
      module: printingModule,
    },
  ]).lessons[0]!;
}

export function sampleProject(): Project {
  return load([
    {
      kind: "project",
      file: "tracks/first-steps/projects/constellation-map/project.ts",
      module: constellationModule,
    },
  ]).projects[0]!;
}

/** Wait until an editor registered the dev test hook (CodeMirror loads lazily). */
export async function waitForEditor(page: Page) {
  await page.waitForFunction(() => !!window.__hoistEditor, null, { timeout: 60_000 });
}

/**
 * The landing tutorial's editor is a static look-alike until a visitor shows up (milestone 12,
 * performance round 2; components/landing/TryIt.tsx): move the mouse over it, as a visitor would,
 * until the real editor has registered its test hook. Retried, because a move before hydration
 * (the listener is attached by an effect) is not seen.
 */
export async function activateLandingEditor(page: Page) {
  const editor = page.getByTestId("landing-editor");
  let step = 0;
  await expect(async () => {
    step++;
    await editor.hover({ position: { x: 10 + (step % 5) * 7, y: 10 + (step % 3) * 7 } });
    await page.waitForFunction(() => !!window.__hoistEditor, null, { timeout: 5_000 });
  }).toPass({ timeout: 120_000 });
}

/** Replace a file's text through the dev-only editor hook (large code entry). */
export async function setDoc(page: Page, file: string, text: string) {
  await waitForEditor(page);
  await page.evaluate(([f, t]) => window.__hoistEditor!.setDoc(f!, t!), [file, text]);
  await expect.poll(() => page.evaluate((f) => window.__hoistEditor!.getDoc(f), file)).toBe(text);
}

export async function getDoc(page: Page, file: string) {
  return page.evaluate((f) => window.__hoistEditor?.getDoc(f), file);
}

/**
 * Press Tab until `target` has focus (keyboard-only navigation). Fails after `max` presses.
 * Shift+Tab with `backwards`.
 */
export async function tabTo(
  page: Page,
  target: Locator,
  options: { max?: number; backwards?: boolean } = {},
) {
  const max = options.max ?? 80;
  for (let i = 0; i < max; i++) {
    if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return;
    // The editor keeps Tab for indentation: Escape, then Tab, leaves it (SPEC 5.18).
    const inEditor = await page.evaluate(() => !!document.activeElement?.closest(".cm-editor"));
    if (inEditor) await page.keyboard.press("Escape");
    await page.keyboard.press(options.backwards ? "Shift+Tab" : "Tab");
  }
  if (await target.evaluate((el) => el === document.activeElement)) return;
  const focused = await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 200));
  throw new Error(`could not reach ${target.toString()} with Tab; focus is on ${focused}`);
}

/** Collect console errors (ignoring the dev-only React/Next noise that is not ours). */
export function trackConsoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

/** The text of the lesson player's current section heading. */
export function sectionHeading(page: Page) {
  return page.getByTestId("section-heading");
}

/** Wait until the lesson player has loaded progress (the resume jump has happened). */
export async function openLesson(page: Page, url: string) {
  await page.goto(url);
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-loaded", "true", {
    timeout: 60_000,
  });
}

/** Open a project workspace and wait for the saved code to load. */
export async function openWorkspace(page: Page, slug: string) {
  await page.goto(`/projects/${slug}/build`);
  await expect(page.getByTestId("workspace")).toHaveAttribute("data-ready", "true", {
    timeout: 60_000,
  });
}

/** A lesson with canvas exercises (hoist/pen): first-steps/calling-functions. */
export function canvasLesson(): Lesson {
  return load([
    {
      kind: "lesson",
      file: "tracks/first-steps/lessons/calling-functions/lesson.ts",
      module: callingModule,
    },
  ]).lessons[0]!;
}
