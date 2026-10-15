/**
 * `npm run validate:content` end to end: the execution pass runs content in headless Chromium
 * through the /dev/check harness of the app under test (HOIST_VALIDATE_URL).
 */
import { spawnSync } from "node:child_process";
import { expect, test } from "@playwright/test";

test.describe.configure({ mode: "serial" });

function validate(baseURL: string, args: string[], timeout = 300_000) {
  const command = ["npx", "tsx", "scripts/validate-content.ts", ...args].join(" ");
  const run = spawnSync(command, {
    shell: true,
    encoding: "utf8",
    env: { ...process.env, HOIST_VALIDATE_URL: baseURL, HOIST_VALIDATE_CONCURRENCY: "2" },
    timeout,
  });
  return { code: run.status, output: `${run.stdout}\n${run.stderr}` };
}

test("rejects deliberately broken content with clear reasons", async ({ baseURL }) => {
  test.setTimeout(320_000);
  const solution = validate(baseURL!, [
    "--root",
    "tests/fixtures/content-broken/solution-fails",
    "--skip-standards",
  ]);
  expect(solution.code).toBe(1);
  expect(solution.output).toContain(
    'exercise "say-hello": the solution fails check 1 (output): The console should show the greeting exactly. Found: "Hello, ada"',
  );
  const steps = validate(baseURL!, [
    "--root",
    "tests/fixtures/content-broken/files-after-mismatch",
    "--skip-standards",
  ]);
  expect(steps.code).toBe(1);
  expect(steps.output).toContain(
    'step "first-line" task "move-fifty": the step\'s filesAfter fails check 1 (helperCalls)',
  );
  expect(steps.output).toContain("the last step's files differ from solutionFiles");
});

test("passes the sample content", async ({ baseURL }) => {
  test.setTimeout(600_000);
  // The first track, the glossary and the first cheat sheet: a real execution pass in Chromium
  // that fits a test (the whole curriculum takes far longer; `npm run validate:content` runs it).
  // `--root content` skips the registry sync, so this never rewrites lib/content while the dev
  // server is running.
  const sample = validate(
    baseURL!,
    ["--root", "content", "--only", "tracks/first-steps,glossary,cheatsheets/first-steps"],
    560_000,
  );
  expect(sample.output).toContain("running content in headless Chromium");
  expect(sample.output).toContain("content valid");
  expect(sample.code).toBe(0);
});
