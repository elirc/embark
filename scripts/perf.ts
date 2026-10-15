/**
 * `npm run perf` (milestone 12): the whole performance check, end to end.
 *
 *   1. `npm run build` (skip with `--skip-build` when `.next` is fresh), then V8 compile hints on
 *      the chunks (scripts/compile-hints.ts; `postbuild` already does it, idempotent)
 *   2. size budgets over the build output (scripts/perf-budgets.ts)
 *   3. start `next start -p 3100` (`--port` to change) with its own database file
 *   4. the Playwright perf suite (tests/perf: editor time-to-interactive, budgets)
 *   5. Lighthouse on the landing and a lesson page (scripts/lighthouse.ts)
 *   6. stop the server, exit 1 if any step failed
 *
 * Usage: `npm run perf`, `npm run perf -- --skip-build`, `npm run perf -- --port 3101`.
 *
 * Cross-platform: the server is a child of this Node process and is stopped with `taskkill /T`
 * on Windows and SIGTERM elsewhere, so no port is left busy. Nothing here touches the dev server
 * on :3000.
 */
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import path from "node:path";

const PORT = Number(argValue("--port", "3100"));
const BASE = `http://localhost:${PORT}`;
const ROOT = process.cwd();

function argValue(name: string, fallback: string): string {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
}

/** Run a command to completion with inherited output; returns its exit code. */
function run(
  command: string,
  args: string[],
  env: Record<string, string | undefined> = {},
): number {
  console.log(`\n> ${command} ${args.join(" ")}\n`);
  const result = spawnSync(command, args, {
    cwd: ROOT,
    stdio: "inherit",
    shell: process.platform === "win32",
    env: { ...process.env, ...env },
  });
  return result.status ?? 1;
}

function killTree(child: ChildProcess) {
  if (child.pid === undefined || child.exitCode !== null) return;
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  } else {
    child.kill("SIGTERM");
  }
}

async function waitForServer(url: string, timeoutMs: number, child: ChildProcess) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`the server exited with code ${child.exitCode}`);
    try {
      const response = await fetch(url, { redirect: "manual" });
      if (response.status < 500) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`${url} did not answer within ${timeoutMs / 1000} s`);
}

/** True when something already answers on the port (a stale server would be measured instead). */
async function portAnswers(url: string): Promise<boolean> {
  try {
    await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(3000) });
    return true;
  } catch {
    return false;
  }
}

async function main() {
  const failures: string[] = [];

  if (await portAnswers(`${BASE}/`)) {
    console.error(
      `perf: something already answers on ${BASE}. Stop it, or pick another port with --port <n>.`,
    );
    process.exit(1);
  }

  if (!process.argv.includes("--skip-build")) {
    if (run("npm", ["run", "build"]) !== 0) {
      console.error("\nnpm run build failed; nothing to measure.");
      process.exit(1);
    }
  }

  // `npm run build` adds V8 compile hints to the chunks (`postbuild`); a `--skip-build` run over
  // an older build gets them here (idempotent), so every measurement is of the shipped output.
  if (run("npx", ["tsx", "scripts/compile-hints.ts"]) !== 0) failures.push("compile hints");

  if (run("npx", ["tsx", "scripts/perf-budgets.ts"]) !== 0) failures.push("size budgets");

  const nextBin = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
  console.log(`\n> next start -p ${PORT}\n`);
  const server = spawn(process.execPath, [nextBin, "start", "-p", String(PORT)], {
    cwd: ROOT,
    stdio: ["ignore", "inherit", "inherit"],
    env: {
      ...process.env,
      NODE_ENV: "production",
      // Keep perf runs out of the development database.
      HOIST_DB_PATH: process.env.HOIST_DB_PATH ?? "data/perf.db",
    },
  });
  const stop = () => killTree(server);
  process.on("exit", stop);
  process.on("SIGINT", () => {
    stop();
    process.exit(130);
  });

  try {
    await waitForServer(`${BASE}/`, 120_000, server);

    const env = { PLAYWRIGHT_BASE_URL: BASE };
    if (run("npx", ["playwright", "test", "-c", "tests/perf/playwright.config.ts"], env) !== 0) {
      failures.push("Playwright perf suite");
    }
    if (run("npx", ["tsx", "scripts/lighthouse.ts", "--base", BASE]) !== 0) {
      failures.push("Lighthouse budget");
    }
  } finally {
    stop();
  }

  if (failures.length > 0) {
    console.error(`\nperf: failed: ${failures.join(", ")}`);
    process.exit(1);
  }
  console.log("\nperf: every budget met.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
