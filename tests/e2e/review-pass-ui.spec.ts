/**
 * Review pass (agent A), header and search fixes:
 * - the mobile menu closes when the window grows past the xl breakpoint (its drawer is hidden
 *   there, so an open dialog would leave an invisible focus trap and scroll lock);
 * - "Clear" under recent searches keeps focus in the search box, so typing goes on working.
 */
import { expect, test } from "@playwright/test";

test.describe.configure({ timeout: 120_000 });

test("the mobile menu closes when the window grows past the xl breakpoint", async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 900 });
  await page.goto("/learn");
  await expect(page.getByTestId("search-button")).toHaveAttribute("data-hydrated", "true", {
    timeout: 60_000,
  });
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();
  await page.setViewportSize({ width: 1400, height: 900 });
  // Not just hidden by CSS: the dialog is gone from the DOM.
  await expect(page.locator("[role=dialog]")).toHaveCount(0);
  // Nothing is left trapping the page: the header search opens and takes focus.
  await page.getByTestId("search-button").click();
  await expect(page.getByRole("dialog", { name: "Search" }).getByRole("combobox")).toBeFocused();
});

test("clearing recent searches keeps focus in the search box", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("hoist-recent-searches", JSON.stringify(["closure", "array"]));
  });
  await page.goto("/challenges");
  await expect(page.getByTestId("search-button")).toHaveAttribute("data-hydrated", "true", {
    timeout: 60_000,
  });
  await page.getByTestId("search-button").click();
  const dialog = page.getByRole("dialog", { name: "Search" });
  const input = dialog.getByRole("combobox");
  await expect(input).toBeFocused();
  await dialog.getByRole("button", { name: "Clear" }).click();
  await expect(dialog.getByRole("button", { name: "Clear" })).toHaveCount(0);
  await expect(input).toBeFocused();
  await page.keyboard.type("loop");
  await expect(input).toHaveValue("loop");
});
