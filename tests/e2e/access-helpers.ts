/**
 * Helpers for the milestone 11 end-to-end tests (gating, pricing, certificates).
 *
 * Billing is toggled per browser context with the dev/test-only `hoist-billing-override`
 * cookie (lib/access/flags.ts), so these tests run against the one shared `next dev` server
 * whatever its `BILLING_ENABLED` is. Pro is granted with the real seed script.
 */
import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, type BrowserContext } from "@playwright/test";
import { PASSWORD, randomIp } from "./auth-helpers";

export const BASE_URL = `http://localhost:${process.env.PORT ?? 3000}`;

export async function setBilling(context: BrowserContext, on: boolean): Promise<void> {
  const url = process.env.PLAYWRIGHT_BASE_URL ?? BASE_URL;
  await context.addCookies([{ name: "hoist-billing-override", value: on ? "true" : "false", url }]);
}

/** Sign up inside a browser context (its request API shares the context's cookies). */
export async function signUpInContext(
  context: BrowserContext,
  email: string,
  displayName = "Gate Tester",
): Promise<void> {
  const url = process.env.PLAYWRIGHT_BASE_URL ?? BASE_URL;
  const response = await context.request.post("/api/auth/signup", {
    headers: { origin: url, "x-forwarded-for": randomIp() },
    data: { email, password: PASSWORD, displayName },
  });
  expect(response.status()).toBe(201);
}

/**
 * `npm run db:seed-pro -- <email>` against the database the dev server uses: Playwright's own
 * server writes to data/e2e.db (playwright.config.ts), a reused `npm run dev` to data/hoist.db.
 * The account exists in exactly one of them; the script exits 1 for the other.
 */
export function seedPlan(email: string, plan: "pro" | "free" = "pro"): string {
  const root = process.cwd();
  const cli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
  const candidates = [
    ...(process.env.HOIST_DB_PATH ? [process.env.HOIST_DB_PATH] : []),
    "data/e2e.db",
    "data/hoist.db",
  ];
  const failures: string[] = [];
  for (const db of candidates) {
    try {
      return execFileSync(
        process.execPath,
        [cli, "scripts/db-seed-pro.ts", email, ...(plan === "free" ? ["--free"] : [])],
        { cwd: root, env: { ...process.env, HOIST_DB_PATH: db }, encoding: "utf8", stdio: "pipe" },
      );
    } catch (error) {
      failures.push(`${db}: ${(error as { stderr?: string }).stderr ?? String(error)}`);
    }
  }
  throw new Error(`db:seed-pro failed for ${email}:\n${failures.join("\n")}`);
}
