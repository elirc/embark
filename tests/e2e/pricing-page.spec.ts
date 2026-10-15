/**
 * Milestone 11, `/pricing` (SPEC 5.17): one plan with price and guarantee from
 * config/pricing.json, a checkout button that goes through the BillingProvider (default:
 * "Billing is not configured"), an FAQ and links to the legal pages.
 */
import { expect as baseExpect, test } from "@playwright/test";
import pricing from "@/config/pricing.json";
import { hasNoHorizontalScroll, seriousAxeViolations } from "./auth-helpers";
import { setBilling } from "./access-helpers";

// The shared dev server can take a minute or more per page while content is being written.
test.describe.configure({ timeout: 900_000 });
test.use({ navigationTimeout: 300_000, actionTimeout: 120_000 });
const expect = baseExpect.configure({ timeout: 120_000 });

test("with billing on: price and guarantee from config, checkout says billing is not configured", async ({
  page,
  context,
}) => {
  await setBilling(context, true);
  await page.goto("/pricing");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Pricing");
  const plan = page.getByTestId("pricing-plan");
  await expect(plan.getByRole("heading", { level: 2 })).toHaveText(pricing.plan.name);
  await expect(page.getByTestId("pricing-price")).toContainText(`$${pricing.plan.price.amount}`);
  await expect(page.getByTestId("pricing-price")).toContainText(`a ${pricing.plan.price.interval}`);
  await expect(page.getByTestId("pricing-guarantee")).toContainText(
    `${pricing.plan.guarantee.refundDays}-day guarantee`,
  );
  for (const item of pricing.plan.includes) {
    await expect(page.getByTestId("pricing-includes")).toContainText(item);
  }
  await expect(page.getByTestId("pricing-free-note")).toHaveCount(0);

  // The FAQ covers refunds and cancelling from settings, and links the legal pages.
  await expect(page.getByText("Can I get my money back?")).toBeVisible();
  await expect(page.getByText("How do I cancel?")).toBeVisible();
  await expect(page.getByText(/From the Plan section of Settings/)).toBeVisible();
  await expect(page.locator('main a[href="/terms"]').first()).toBeVisible();
  await expect(page.locator('main a[href="/privacy"]').first()).toBeVisible();

  // Checkout: the default provider answers inline.
  const button = page.getByTestId("checkout-button");
  await expect(button).toHaveText(`Get ${pricing.plan.name}`);
  await expect(button).toHaveAttribute("data-hydrated", "true");
  await button.click();
  await expect(page.getByTestId("checkout-message")).toContainText("Billing is not configured");
  await expect(page).toHaveURL(/\/pricing$/);

  expect(await seriousAxeViolations(page)).toEqual([]);
  await page.setViewportSize({ width: 360, height: 800 });
  expect(await hasNoHorizontalScroll(page)).toBe(true);
});

test("with billing off: the plan with a note that everything is free, and no checkout", async ({
  page,
  context,
}) => {
  await setBilling(context, false);
  await page.goto("/pricing");
  await expect(page.getByTestId("pricing-free-note")).toContainText(
    "Everything is free right now.",
  );
  await expect(page.getByTestId("pricing-price")).toContainText(`$${pricing.plan.price.amount}`);
  await expect(page.getByTestId("checkout-button")).toHaveCount(0);
  expect(await seriousAxeViolations(page)).toEqual([]);

  // The API agrees: nothing to buy.
  const response = await context.request.post("/api/billing/checkout", {
    headers: { origin: new URL(page.url()).origin },
    data: {},
  });
  expect(response.status()).toBe(409);
});

test("dark theme passes axe", async ({ page, context }) => {
  await setBilling(context, true);
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/pricing");
  await expect(page.getByTestId("pricing-plan")).toBeVisible();
  expect(await seriousAxeViolations(page)).toEqual([]);
});
