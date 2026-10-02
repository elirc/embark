/**
 * Helpers for the milestone 6 end-to-end tests (accounts, sync, dashboard, settings).
 *
 * Every browser context gets its own `X-Forwarded-For` address so the auth rate limiter (one
 * bucket per IP and route) never couples tests that run in parallel or back to back.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, type APIRequestContext, type BrowserContext, type Page } from "@playwright/test";

export const PASSWORD = "lantern-otter-violet";

let counter = 0;
export function uniqueEmail(prefix = "e2e"): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}-${process.pid}-${counter}-${Math.random().toString(36).slice(2, 7)}@example.com`;
}

export function randomIp(): string {
  const b = () => 1 + Math.floor(Math.random() * 250);
  return `10.${b()}.${b()}.${b()}`;
}

/** Give a context its own rate-limit bucket. */
export async function isolate(context: BrowserContext): Promise<void> {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": randomIp() });
}

/** Wait until the auth form has hydrated (typing earlier could be lost). */
export async function waitForForm(page: Page): Promise<void> {
  await expect(page.getByTestId("auth-form")).toHaveAttribute("data-hydrated", "true", {
    timeout: 30_000,
  });
}

export async function signUpViaUi(
  page: Page,
  {
    email,
    password = PASSWORD,
    name = "Test Learner",
    redirect,
  }: {
    email: string;
    password?: string;
    name?: string;
    redirect?: string;
  },
): Promise<void> {
  await page.goto(redirect ? `/signup?redirect=${encodeURIComponent(redirect)}` : "/signup");
  await waitForForm(page);
  await page.getByLabel("Display name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
}

export async function logInViaUi(
  page: Page,
  { email, password = PASSWORD, redirect }: { email: string; password?: string; redirect?: string },
): Promise<void> {
  await page.goto(redirect ? `/login?redirect=${encodeURIComponent(redirect)}` : "/login");
  await waitForForm(page);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
}

/** Sign up through the API (same origin), for tests that only need an account. */
export async function signUpViaApi(
  request: APIRequestContext,
  baseURL: string,
  email: string,
  password = PASSWORD,
): Promise<void> {
  const response = await request.post("/api/auth/signup", {
    headers: { origin: baseURL, "x-forwarded-for": randomIp() },
    data: { email, password, displayName: "API Learner" },
  });
  expect(response.status()).toBe(201);
}

/** Wait until the dashboard has read the store. */
export async function openDashboard(page: Page): Promise<void> {
  await page.goto("/dashboard");
  await expect(page.getByTestId("dashboard")).toHaveAttribute("data-ready", "true", {
    timeout: 60_000,
  });
}

/** Wait until the header knows who is signed in. */
export async function expectSignedIn(page: Page): Promise<void> {
  await expect(page.getByTestId("user-menu")).toBeVisible({ timeout: 30_000 });
}

export async function seriousAxeViolations(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page }).exclude("iframe").analyze();
  return results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`);
}

export async function hasNoHorizontalScroll(page: Page): Promise<boolean> {
  return page.evaluate(
    () => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
  );
}
