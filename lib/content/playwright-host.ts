/**
 * An `ExecutionHost` backed by headless Chromium (Playwright), used by
 * `npm run validate:content` so content runs in the same sandbox learners use (SPEC 7).
 *
 * It drives the dev harness page `/dev/check` (app/dev/check), which exposes the real runner
 * and the checker as `window.__hoistCheck`. Where the page comes from:
 *   1. `HOIST_VALIDATE_URL` (e.g. http://localhost:3000), when set;
 *   2. otherwise the dev server already running for this folder (Next.js records it in
 *      `.next/dev/lock`, and refuses to start a second one in the same folder);
 *   3. otherwise a dev server already answering on http://localhost:3000 or :3977 (reused);
 *   4. otherwise it starts `npx next dev -p 3977` with HOIST_DEV_HARNESS=1, waits for
 *      /dev/check, and stops it on `close()`.
 *
 * Several pages run operations in parallel (`HOIST_VALIDATE_CONCURRENCY`, default 4).
 * Everything starts lazily on the first operation, so validating empty content never launches
 * a browser. Node-only.
 */
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import type { Browser, BrowserType, Page } from "@playwright/test";
import type { ExecutionHost } from "./execution";
import { HostUnavailableError } from "./execution";
import { decode, encode, type Encoded } from "./transport";

export const HARNESS_PATH = "/dev/check";
export const HARNESS_MARKER = "data-hoist-check";
const SPAWN_PORT = 3977;

export interface PlaywrightHostOptions {
  /** Base URL of a running app (overrides HOIST_VALIDATE_URL and probing). */
  url?: string;
  /** Pages used in parallel. */
  concurrency?: number;
  /** How long to wait for a dev server to compile the harness (ms). */
  startTimeoutMs?: number;
  /** Longest a single operation may take (ms). */
  operationTimeoutMs?: number;
  /** Progress messages (server start, browser launch). */
  log?: (message: string) => void;
}

type HarnessMethod = "run" | "check" | "exercise" | "challenge";

interface HarnessWindow {
  __hoistCheck?: {
    ready: boolean;
    probe(): Promise<string | null>;
    call(
      method: HarnessMethod,
      args: Encoded,
    ): Promise<{ ok: true; value: unknown } | { ok: false; error: string }>;
  };
}

function portOpen(port: number, host = "127.0.0.1"): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host });
    const done = (open: boolean) => {
      socket.destroy();
      resolve(open);
    };
    socket.setTimeout(1_000);
    socket.once("connect", () => done(true));
    socket.once("timeout", () => done(false));
    socket.once("error", () => done(false));
  });
}

/** True when `base` serves the harness page (a dev server compiles it on first request). */
async function harnessAt(base: string, timeoutMs: number): Promise<boolean> {
  try {
    const res = await fetch(new URL(HARNESS_PATH, base), {
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return false;
    return (await res.text()).includes(HARNESS_MARKER);
  } catch {
    return false;
  }
}

async function waitFor(check: () => Promise<boolean>, timeoutMs: number, everyMs = 1_000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    if (await check()) return true;
    await new Promise((r) => setTimeout(r, everyMs));
  }
  return false;
}

/** The URL of the `next dev` server Next.js has recorded for this folder, if any. */
function runningDevServer(): string | undefined {
  try {
    const lock = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), ".next", "dev", "lock"), "utf8"),
    ) as { appUrl?: unknown };
    return typeof lock.appUrl === "string" ? lock.appUrl : undefined;
  } catch {
    return undefined;
  }
}

function killTree(child: ChildProcess) {
  if (child.pid === undefined || child.exitCode !== null) return;
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  } else {
    try {
      process.kill(-child.pid, "SIGTERM");
    } catch {
      child.kill("SIGTERM");
    }
  }
}

export function createPlaywrightHost(options: PlaywrightHostOptions = {}): ExecutionHost {
  const concurrency = Math.max(
    1,
    options.concurrency ?? Number(process.env.HOIST_VALIDATE_CONCURRENCY ?? 4),
  );
  const startTimeout = options.startTimeoutMs ?? 240_000;
  const opTimeout = options.operationTimeoutMs ?? 60_000;
  const log = options.log ?? (() => {});

  let server: ChildProcess | undefined;
  let browser: Browser | undefined;
  const idle: Page[] = [];
  const waiting: ((page: Page) => void)[] = [];
  let starting: Promise<void> | undefined;

  async function resolveBase(): Promise<string> {
    const explicit = options.url ?? process.env.HOIST_VALIDATE_URL;
    if (explicit) {
      if (await harnessAt(explicit, startTimeout)) return explicit;
      throw new HostUnavailableError(
        `${explicit}${HARNESS_PATH} did not answer with the check harness`,
      );
    }
    const running = runningDevServer();
    if (running && (await harnessAt(running, 120_000))) return running;
    for (const port of [3000, SPAWN_PORT]) {
      if (await portOpen(port)) {
        const base = `http://localhost:${port}`;
        log(`checking for the harness on ${base} ...`);
        if (await harnessAt(base, 120_000)) return base;
      }
    }
    const base = `http://localhost:${SPAWN_PORT}`;
    log(`starting a dev server on ${base} for the execution pass ...`);
    const env = { ...process.env, HOIST_DEV_HARNESS: "1" };
    server =
      process.platform === "win32"
        ? spawn(`npx next dev -p ${SPAWN_PORT}`, {
            cwd: process.cwd(),
            env,
            shell: true,
            stdio: "ignore",
          })
        : spawn("npx", ["next", "dev", "-p", String(SPAWN_PORT)], {
            cwd: process.cwd(),
            env,
            detached: true,
            stdio: "ignore",
          });
    let exited = false;
    server.once("exit", () => {
      exited = true;
    });
    const up = await waitFor(
      async () => exited || (await harnessAt(base, 60_000)),
      startTimeout,
      1_500,
    );
    if (!up || exited) {
      throw new HostUnavailableError(
        exited
          ? `the dev server on port ${SPAWN_PORT} exited before serving ${HARNESS_PATH}`
          : `the dev server did not serve ${HARNESS_PATH} within ${Math.round(startTimeout / 1000)} seconds`,
      );
    }
    return base;
  }

  async function start(): Promise<void> {
    const base = await resolveBase();
    let chromium: BrowserType;
    try {
      ({ chromium } = await import("@playwright/test"));
      browser = await chromium.launch({ headless: true });
    } catch (error) {
      throw new HostUnavailableError(
        `could not launch headless Chromium (${(error as Error).message.split("\n")[0]}). Run \`npx playwright install chromium\``,
      );
    }
    log(`running content in headless Chromium on ${base}${HARNESS_PATH} (${concurrency} pages)`);
    const context = await browser.newContext({ reducedMotion: "reduce" });
    for (let i = 0; i < concurrency; i++) {
      const page = await context.newPage();
      await page.goto(new URL(HARNESS_PATH, base).href, { timeout: startTimeout });
      await page.waitForFunction(
        () => (window as HarnessWindow).__hoistCheck?.ready === true,
        null,
        {
          timeout: startTimeout,
        },
      );
      if (i === 0) {
        const problem = await page.evaluate(() => (window as HarnessWindow).__hoistCheck!.probe());
        if (problem) throw new HostUnavailableError(`the runner is not available: ${problem}`);
      }
      idle.push(page);
    }
  }

  async function acquire(): Promise<Page> {
    starting ??= start().catch((error: unknown) => {
      throw error instanceof HostUnavailableError
        ? error
        : new HostUnavailableError((error as Error).message.split("\n")[0] ?? String(error));
    });
    await starting;
    const page = idle.pop();
    if (page) return page;
    return new Promise((resolve) => waiting.push(resolve));
  }

  function release(page: Page) {
    const next = waiting.shift();
    if (next) next(page);
    else idle.push(page);
  }

  async function call<T>(method: HarnessMethod, args: unknown[]): Promise<T> {
    const page = await acquire();
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const reply = await Promise.race([
        page.evaluate(([m, a]) => (window as HarnessWindow).__hoistCheck!.call(m, a), [
          method,
          encode(args),
        ] as const),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error(`timed out after ${opTimeout / 1000}s`)),
            opTimeout,
          );
        }),
      ]);
      if (!reply.ok) throw new Error(reply.error);
      return decode<T>(reply.value as Encoded);
    } finally {
      clearTimeout(timer);
      release(page);
    }
  }

  return {
    concurrency,
    run: (request) => call("run", [request]),
    check: (request, checks) => call("check", [request, checks]),
    exercise: (exercise, submission) => call("exercise", [exercise, submission]),
    challenge: (challenge, code) => call("challenge", [challenge, code]),
    async close() {
      try {
        await browser?.close();
      } catch {
        // already gone
      }
      if (server) killTree(server);
    },
  };
}
