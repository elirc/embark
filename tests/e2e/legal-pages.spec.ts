/**
 * Milestone 11, `/privacy` and `/terms` (SPEC 5.19): short pages about what Hoist actually
 * stores, each headed by a visible legal-review notice; refund terms on /terms.
 */
import { expect as baseExpect, test } from "@playwright/test";
import pricing from "@/config/pricing.json";
import { hasNoHorizontalScroll, seriousAxeViolations } from "./auth-helpers";

// The shared dev server can take a minute or more per page while content is being written.
test.describe.configure({ timeout: 900_000 });
test.use({ navigationTimeout: 300_000, actionTimeout: 120_000 });
const expect = baseExpect.configure({ timeout: 120_000 });

for (const { url, title, mentions } of [
  {
    url: "/privacy",
    title: "Privacy",
    mentions: [
      "password",
      "display name",
      "hoist_session",
      "IndexedDB",
      "No analytics, advertising or third-party trackers",
      "Delete account",
      "JSON",
      "server console",
    ],
  },
  {
    url: "/terms",
    title: "Terms",
    mentions: [
      `within ${pricing.plan.guarantee.refundDays} days`,
      "full amount",
      "Plan section of Settings",
      "not an accredited qualification",
    ],
  },
]) {
  test(`${url} renders with the legal-review notice`, async ({ page }) => {
    await page.goto(url);
    const notice = page.getByTestId("legal-review-notice");
    await expect(notice).toBeVisible();
    await expect(notice).toHaveText("This page needs legal review before public launch.");
    // The notice heads the page: it comes before the h1.
    const order = await page.evaluate(() => {
      const n = document.querySelector('[data-testid="legal-review-notice"]')!;
      const h1 = document.querySelector("main h1")!;
      return n.compareDocumentPosition(h1) & Node.DOCUMENT_POSITION_FOLLOWING;
    });
    expect(order).toBeTruthy();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    const text = await page.locator("main").innerText();
    for (const m of mentions) expect(text).toContain(m);

    expect(await seriousAxeViolations(page)).toEqual([]);
    await page.emulateMedia({ colorScheme: "dark" });
    await page.reload();
    await expect(notice).toBeVisible();
    expect(await seriousAxeViolations(page)).toEqual([]);
    await page.setViewportSize({ width: 360, height: 800 });
    expect(await hasNoHorizontalScroll(page)).toBe(true);
  });
}

test("the footer links the pricing and legal pages", async ({ page }) => {
  await page.goto("/");
  const footer = page.getByRole("navigation", { name: "Footer" });
  for (const href of ["/pricing", "/privacy", "/terms"]) {
    await expect(footer.locator(`a[href="${href}"]`)).toBeVisible();
  }
});
