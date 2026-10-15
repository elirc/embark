/**
 * Milestone 11, access gating (SPEC 5.17; SPEC 9 "toggling BILLING_ENABLED locks and unlocks
 * Pro items in tests"). Billing is switched per browser context with the dev/test-only
 * override cookie (see access-helpers.ts).
 *
 * Fixtures from the curriculum: track 1 is free; in track 2 every lesson is Pro, the project
 * crossing-signal is Pro and pixel-quilt is free; track 3's challenges are Pro.
 */
import fs from "node:fs";
import path from "node:path";
import { expect as baseExpect, test, type Page } from "@playwright/test";
import { hasNoHorizontalScroll, seriousAxeViolations, uniqueEmail } from "./auth-helpers";
import { seedPlan, setBilling, signUpInContext } from "./access-helpers";

// The shared dev server can take a minute or more per page while content is being written.
test.describe.configure({ timeout: 900_000 });
test.use({ navigationTimeout: 300_000, actionTimeout: 120_000 });
const expect = baseExpect.configure({ timeout: 120_000 });

const PRO_LESSON = "/lessons/decisions-and-loops/if-else";
const FREE_LESSON = "/lessons/first-steps/printing";
const PRO_PROJECT = "crossing-signal";
const FREE_PROJECT = "pixel-quilt";
const PRO_CHALLENGE = "/challenges/digit-sum";
const FREE_CHALLENGE = "/challenges/shout";

/** A line of the Pro project's solution that would appear verbatim in the page if it leaked. */
function solutionLine(): string {
  const file = path.join(
    process.cwd(),
    "content/tracks/decisions-and-loops/projects",
    PRO_PROJECT,
    "solution/main.js",
  );
  const lines = fs
    .readFileSync(file, "utf8")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length >= 20 && /^[A-Za-z0-9 ,.:()/;=]+$/.test(l))
    .sort((a, b) => b.length - a.length);
  expect(lines.length).toBeGreaterThan(0);
  return lines[0]!;
}

async function expectLocked(page: Page, url: string, kind: string, title: RegExp | string) {
  const response = await page.goto(url);
  expect(response?.status()).toBe(200);
  const lock = page.getByTestId("lock-screen");
  await expect(lock).toBeVisible();
  await expect(lock).toHaveAttribute("data-kind", kind);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(lock.locator('[data-testid="access-badge"][data-access="pro"]')).toBeVisible();
  await expect(page.getByTestId("upgrade-pricing-link")).toHaveAttribute("href", "/pricing");
}

test("a guest meets a lock screen on Pro items, and free items stay open", async ({
  page,
  context,
}) => {
  await setBilling(context, true);

  // Pro lesson: the lock screen, with pricing and a log-in link that comes back here.
  await expectLocked(page, PRO_LESSON, "lesson", "if, else if, else");
  await expect(page.getByTestId("lock-details")).toContainText("Track 2");
  await expect(page.getByTestId("upgrade-card")).toContainText("$199 a year");
  await expect(page.getByTestId("upgrade-login-link")).toHaveAttribute(
    "href",
    `/login?redirect=${encodeURIComponent(PRO_LESSON)}`,
  );
  await expect(page.getByTestId("lesson-player")).toHaveCount(0);
  expect(await seriousAxeViolations(page)).toEqual([]);
  await page.setViewportSize({ width: 360, height: 800 });
  expect(await hasNoHorizontalScroll(page)).toBe(true);
  await page.setViewportSize({ width: 1280, height: 800 });

  // The link reaches /pricing.
  await page.getByTestId("upgrade-pricing-link").click();
  await expect(page).toHaveURL(/\/pricing$/);
  await expect(page.getByTestId("checkout-button")).toBeVisible();

  // Free lesson: the player as usual.
  await page.goto(FREE_LESSON);
  await expect(page.getByTestId("lesson-player")).toBeVisible();
  await expect(page.getByTestId("lock-screen")).toHaveCount(0);

  // Pro challenge locked, free challenge open.
  await expectLocked(page, PRO_CHALLENGE, "challenge", "Sum of the digits");
  await expect(page.getByTestId("challenge-solver")).toHaveCount(0);
  await page.goto(FREE_CHALLENGE);
  await expect(page.getByTestId("challenge-solver")).toBeVisible();

  // Pro project workspace locked.
  await expectLocked(page, `/projects/${PRO_PROJECT}/build`, "project", /Crossing signal/i);
});

test("a locked project overview shows its steps but no Start button and no solution preview", async ({
  page,
  context,
}) => {
  await setBilling(context, true);
  await page.goto(`/projects/${PRO_PROJECT}`);
  await expect(
    page.locator('[data-testid="access-badge"][data-access="pro"]').first(),
  ).toBeVisible();
  await expect(page.getByTestId("project-pitch")).toBeVisible();
  await expect(page.getByTestId("step-list").locator("li").first()).toBeVisible();
  await expect(page.getByTestId("locked-preview")).toBeVisible();
  await expect(page.getByTestId("project-preview")).toHaveCount(0);
  await expect(page.getByTestId("project-start-button")).toHaveCount(0);
  await expect(page.getByTestId("upgrade-card")).toBeVisible();
  expect(await seriousAxeViolations(page)).toEqual([]);

  // The free project in the same track keeps its live preview and Start button.
  await page.goto(`/projects/${FREE_PROJECT}`);
  await expect(
    page.locator('[data-testid="access-badge"][data-access="free"]').first(),
  ).toBeVisible();
  await expect(page.getByTestId("project-preview")).toBeVisible();
  await expect(page.getByTestId("project-start-button")).toBeVisible();
  await expect(page.getByTestId("locked-preview")).toHaveCount(0);
});

test("locked pages never send Pro content to the browser", async ({ context }) => {
  const line = solutionLine();
  const html = async (url: string) => (await context.request.get(url, { timeout: 300_000 })).text();

  // Billing off: the content is in the page (so the checks below can fail).
  await setBilling(context, false);
  expect(await html(PRO_LESSON)).toContain("Frost warning");
  expect(await html(`/projects/${PRO_PROJECT}`)).toContain(line);
  expect(await html(`/projects/${PRO_PROJECT}/build`)).toContain(line);
  // Hidden test labels and the worked explanation (the statement opens the meta description).
  const open = await html(PRO_CHALLENGE);
  expect(open).toContain("zeros in the middle");
  expect(open).toContain("one digit fewer");

  // Billing on, as a guest: none of it.
  await setBilling(context, true);
  const lesson = await html(PRO_LESSON);
  expect(lesson).toContain("lock-screen");
  expect(lesson).not.toContain("Frost warning");
  expect(lesson).not.toContain("frost-warning");
  for (const url of [`/projects/${PRO_PROJECT}`, `/projects/${PRO_PROJECT}/build`]) {
    const body = await html(url);
    expect(body).toContain("Crossing signal");
    expect(body).not.toContain(line);
  }
  const challenge = await html(PRO_CHALLENGE);
  expect(challenge).toContain("lock-screen");
  expect(challenge).not.toContain("zeros in the middle");
  expect(challenge).not.toContain("one digit fewer");
});

test("Pro badges show on every list while billing is on, and on none while it is off", async ({
  page,
  context,
}) => {
  await setBilling(context, true);
  const pro = page.locator('[data-testid="access-badge"][data-access="pro"]');
  const any = page.getByTestId("access-badge");

  await page.goto("/projects");
  await expect(pro.first()).toBeVisible();
  await page.goto("/tracks/decisions-and-loops");
  await expect(pro.first()).toBeVisible();
  await page.goto("/challenges?track=functions");
  await expect(page.getByTestId("challenge-list")).toBeVisible();
  await expect(
    page.getByTestId("challenge-list").locator('[data-access="pro"]').first(),
  ).toBeVisible();
  await page.goto("/");
  await expect(any.first()).toBeVisible();

  // Search results.
  await page.goto("/learn");
  await expect(page.getByTestId("search-button")).toHaveAttribute("data-hydrated", "true", {
    timeout: 60_000,
  });
  await page.keyboard.press("Control+k");
  const dialog = page.getByRole("dialog", { name: "Search" });
  await dialog.getByRole("combobox").fill("else if");
  const lessons = dialog.getByTestId("search-results").getByRole("group", { name: "Lessons" });
  await expect(lessons.locator('[data-access="pro"]').first()).toBeVisible({ timeout: 60_000 });
  await page.keyboard.press("Escape");

  // Off again: everything opens and no badge is left anywhere.
  await setBilling(context, false);
  for (const url of [
    "/projects",
    "/tracks/decisions-and-loops",
    "/challenges",
    "/",
    `/projects/${PRO_PROJECT}`,
  ]) {
    await page.goto(url);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(any).toHaveCount(0);
  }
  await page.goto(PRO_LESSON);
  await expect(page.getByTestId("lesson-player")).toBeVisible();
  await expect(page.getByTestId("lock-screen")).toHaveCount(0);
  await page.goto(PRO_CHALLENGE);
  await expect(page.getByTestId("challenge-solver")).toBeVisible();
  await page.goto(`/projects/${PRO_PROJECT}`);
  await expect(page.getByTestId("project-preview")).toBeVisible();
  await expect(page.getByTestId("project-start-button")).toBeVisible();
});

test("a free account is still locked out; the same account with Pro opens everything", async ({
  page,
  context,
}) => {
  await setBilling(context, true);
  const email = uniqueEmail("gate");
  await signUpInContext(context, email, "Gate Tester");

  await expectLocked(page, PRO_LESSON, "lesson", "if, else if, else");
  await expect(page.getByTestId("upgrade-signed-in")).toContainText("Gate Tester");
  await expect(page.getByTestId("upgrade-login-link")).toHaveCount(0);

  // npm run db:seed-pro -- <email>
  expect(seedPlan(email, "pro")).toContain("is now on the pro plan");
  await page.goto(PRO_LESSON);
  await expect(page.getByTestId("lesson-player")).toBeVisible();
  await page.goto(PRO_CHALLENGE);
  await expect(page.getByTestId("challenge-solver")).toBeVisible();
  await page.goto(`/projects/${PRO_PROJECT}`);
  await expect(page.getByTestId("project-preview")).toBeVisible();
  await expect(page.getByTestId("project-start-button")).toBeVisible();
  await page.goto(`/projects/${PRO_PROJECT}/build`);
  await expect(page.getByTestId("lock-screen")).toHaveCount(0);

  // Settings shows the plan; pricing says there is nothing more to buy.
  await page.goto("/settings");
  await expect(page.getByTestId("plan-status")).toContainText("Pro", { timeout: 30_000 });
  await page.goto("/pricing");
  await expect(page.getByTestId("checkout-already-pro")).toBeVisible({ timeout: 30_000 });

  // Back to free: locked again.
  expect(seedPlan(email, "free")).toContain("is now on the free plan");
  await page.goto(PRO_LESSON);
  await expect(page.getByTestId("lock-screen")).toBeVisible();
});
