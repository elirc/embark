import { expect, test } from "@playwright/test";

// The shared dev server answers slowly while other suites run (a reload once hit the 30 s default).
test.describe.configure({ timeout: 120_000 });

test("home page renders with title, landmarks and skip link", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });

  await page.goto("/");
  await expect(page).toHaveTitle(/Hoist/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("banner")).toBeVisible();
  await expect(page.getByRole("main")).toBeVisible();
  await expect(page.getByRole("contentinfo")).toBeVisible();

  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();

  expect(errors).toEqual([]);
});

test("theme toggle persists the choice across reloads", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /change theme/i }).click();
  await page.getByRole("menuitemradio", { name: "Dark" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload({ waitUntil: "domcontentloaded", timeout: 100_000 });
  // The head script applies the stored theme before the first paint, without hydration.
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark", { timeout: 30_000 });
});

test("layout works at 360px wide with the mobile menu", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/learn");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.getByRole("dialog").getByRole("link", { name: "Projects" })).toBeVisible();
});
