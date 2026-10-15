import { expect, test } from "@playwright/test";

// The shared dev server compiles each route on first visit and is slow while other suites run;
// the default 30 s test timeout failed `/learn` under load (milestone 12).
test.describe.configure({ timeout: 300_000 });

/** One URL per route in SPEC 5.1 (dynamic segments use sample values). */
const ROUTES = [
  "/",
  "/learn",
  "/tracks/first-steps",
  "/lessons/first-steps/printing",
  "/projects",
  "/projects/constellation-map",
  "/projects/constellation-map/build",
  "/challenges",
  "/challenges/shout",
  "/playground",
  "/review",
  "/reference",
  "/reference/variable",
  "/reference/first-steps",
  "/dashboard",
  "/login",
  "/signup",
  "/settings",
  "/pricing",
  "/privacy",
  "/terms",
];

for (const route of ROUTES) {
  test(`${route} renders with a title, description and heading`, async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    const response = await page.goto(route);
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(/Hoist/);
    const description = await page.locator('meta[name="description"]').getAttribute("content");
    expect(description?.length ?? 0).toBeGreaterThan(20);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(errors).toEqual([]);
  });
}

// Milestone 11: certificates are real now; an unknown id is a friendly 404 (a real certificate
// is covered by certificates-issue.spec.ts).
test("/certificates/[id] renders a friendly not-found page for an unknown id", async ({ page }) => {
  const response = await page.goto("/certificates/sample-id");
  expect(response?.status()).toBe(404);
  await expect(page).toHaveTitle(/Hoist/);
  const description = await page.locator('meta[name="description"]').getAttribute("content");
  expect(description?.length ?? 0).toBeGreaterThan(20);
  await expect(
    page.getByRole("heading", { level: 1, name: "Certificate not found" }),
  ).toBeVisible();
});

test("unknown routes show the not-found page", async ({ page }) => {
  const response = await page.goto("/no-such-page");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});
