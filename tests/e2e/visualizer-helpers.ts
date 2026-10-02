/**
 * Helpers for the visualizer end-to-end tests (milestone 7): the dev harness `/dev/visualizer`
 * plays a prepared example and exposes `window.__hoistTrace.record` (a traced run in the real
 * sandbox), so a test can find the step it wants in the recording, then scrub the UI there.
 */
import { expect, type Locator, type Page } from "@playwright/test";
import type { RunResult } from "@/lib/runner/types";
import type { TraceExampleId } from "@/lib/tracer/examples";
import { traceExample } from "@/lib/tracer/examples";
import type { TraceRecording } from "@/lib/tracer/types";

export async function openExample(page: Page, id: TraceExampleId): Promise<Locator> {
  await page.goto(`/dev/visualizer?example=${id}`);
  await page.waitForFunction(() => window.__hoistTrace?.ready === true, null, { timeout: 90_000 });
  const visualizer = page.getByTestId("visualizer");
  await expect(visualizer).toBeVisible({ timeout: 60_000 });
  await expect(page.locator(".cm-editor")).toBeVisible({ timeout: 60_000 });
  return visualizer;
}

/** Record the example's files in the real sandbox (the same recording the page replays). */
export async function recordExample(page: Page, id: TraceExampleId): Promise<TraceRecording> {
  const example = traceExample(id);
  const result: RunResult = await page.evaluate(
    ({ files, mode }) => window.__hoistTrace!.record(files, mode),
    { files: example.files, mode: example.mode },
  );
  expect(result.trace?.complete).toBe(true);
  return result.trace!;
}

/** Move the scrubber to a 0-based step and wait for the visualizer to show it. */
export async function seek(page: Page, step: number): Promise<void> {
  await page.getByTestId("trace-scrubber").fill(String(step + 1));
  await expect(page.getByTestId("visualizer")).toHaveAttribute("data-step", String(step));
}

/** Text of a variable in the variables panel (`scope` narrows to one scope by name). */
export function variable(page: Page, name: string, scope?: string): Locator {
  const root = scope
    ? page.locator(`[data-testid=trace-scope][data-scope-name="${scope}"]`)
    : page.getByTestId("variables-panel");
  return root.locator(`[data-testid=trace-var][data-name="${name}"] [data-testid=trace-var-value]`);
}

export async function noHorizontalScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}
