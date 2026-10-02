/**
 * Shared helpers for the runner end-to-end tests: they drive the real sandbox through the dev
 * harness page (`/dev/sandbox`, `window.__hoist`).
 */
import { expect, type Page } from "@playwright/test";
import type { EvalReply, Sandbox } from "@/lib/runner";
import type { EvalOperation, RunRequestInput, RunResult } from "@/lib/runner/types";

type Mode = "console" | "dom" | "canvas";

declare global {
  interface Window {
    __sandboxes?: Record<string, Sandbox>;
    __pending?: Record<string, Promise<unknown>>;
  }
}

export async function openHarness(page: Page): Promise<void> {
  await page.goto("/dev/sandbox");
  await page.waitForFunction(() => window.__hoist?.ready === true, null, { timeout: 90_000 });
}

export type TimedResult = RunResult & { wallMs: number };

export interface RunOptions extends Partial<Omit<RunRequestInput, "mode" | "files">> {
  /** Name of the sandbox to (re)use; a new one is created on first use. */
  key?: string;
  /** Mount dom/canvas frames in the visible container (default true). */
  visible?: boolean;
}

/** Run files in the real sandbox and return the RunResult plus wall-clock time. */
export async function runCode(
  page: Page,
  mode: Mode,
  files: Record<string, string>,
  options: RunOptions = {},
): Promise<TimedResult> {
  const { key = "default", visible = true, ...extra } = options;
  return page.evaluate(
    async ({ mode, files, key, visible, extra }) => {
      const hoist = window.__hoist!;
      window.__sandboxes ??= {};
      let sandbox = window.__sandboxes[key];
      if (!sandbox || sandbox.mode !== mode) {
        sandbox?.dispose();
        sandbox = hoist.createSandbox(mode, visible ? { container: hoist.container } : {});
        window.__sandboxes[key] = sandbox;
      }
      const started = performance.now();
      const result = await sandbox.run({
        id: `run-${Math.random().toString(36).slice(2)}`,
        mode,
        files,
        entry: mode === "dom" ? "index.html" : "main.js",
        helpers: [],
        ...extra,
      } as never);
      return { ...result, wallMs: Math.round(performance.now() - started) };
    },
    { mode, files, key, visible, extra },
  );
}

/** Start a run without waiting for it; collect it later with `finishRun`. */
export async function startRun(
  page: Page,
  mode: Mode,
  files: Record<string, string>,
  name: string,
): Promise<void> {
  await page.evaluate(
    ({ mode, files, name }) => {
      const hoist = window.__hoist!;
      window.__pending ??= {};
      const sandbox = hoist.createSandbox(mode);
      const started = performance.now();
      window.__pending[name] = sandbox
        .run({ id: name, mode, files, entry: "main.js", helpers: [] } as never)
        .then((result) => ({ ...result, wallMs: Math.round(performance.now() - started) }));
    },
    { mode, files, name },
  );
}

export async function finishRun(page: Page, name: string): Promise<TimedResult> {
  return page.evaluate((name) => window.__pending![name] as Promise<TimedResult>, name);
}

export async function evalOp(
  page: Page,
  runId: string,
  op: EvalOperation,
  key = "default",
): Promise<EvalReply> {
  return page.evaluate(({ runId, op, key }) => window.__sandboxes![key]!.eval(runId, op), {
    runId,
    op,
    key,
  });
}

/** Round-trip time of a trivial evaluate: the page's main thread is responsive. */
export async function pageRoundTrip(page: Page): Promise<number> {
  const start = Date.now();
  await page.evaluate(() => document.title);
  return Date.now() - start;
}

/** Plain text of one console entry's arguments (strings and numbers only, for assertions). */
export function consoleText(result: RunResult): string[] {
  return result.console.map((entry) =>
    entry.args.map((a) => ("value" in a ? String(a.value) : a.type)).join(" "),
  );
}

export function expectNoErrors(result: RunResult): void {
  expect(result.errors, JSON.stringify(result.errors)).toEqual([]);
  expect(result.ok).toBe(true);
}
