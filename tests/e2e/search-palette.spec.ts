/**
 * Milestone 8, global search (SPEC 5.14, 8): Ctrl/Cmd+K opens the palette anywhere, results are
 * grouped by type, arrows + Enter open a result, Escape closes, recent searches come back, and
 * the palette passes axe.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { trackConsoleErrors } from "./workspace-helpers";

/** Ctrl/Cmd+K works once the header has hydrated (its key listener is attached). */
async function waitForSearch(page: Page) {
  await expect(page.getByTestId("search-button")).toHaveAttribute("data-hydrated", "true", {
    timeout: 60_000,
  });
}

test.describe.configure({ timeout: 120_000 });

test("Ctrl+K, type, arrows and Enter open a glossary term", async ({ page }) => {
  const errors = trackConsoleErrors(page);
  await page.goto("/challenges");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await waitForSearch(page);

  await page.keyboard.press("Control+k");
  const dialog = page.getByRole("dialog", { name: "Search" });
  await expect(dialog).toBeVisible();
  const input = dialog.getByRole("combobox");
  await expect(input).toBeFocused();

  await input.fill("template literal");
  const results = dialog.getByTestId("search-results");
  await expect(dialog.getByTestId("search-status")).toContainText(/\d+ results?/, {
    timeout: 60_000,
  });
  // Grouped by type, in a fixed order.
  const labels = await results.locator("[role=group] > p").allTextContents();
  expect(labels.length).toBeGreaterThanOrEqual(2);
  expect(labels).toContain("Glossary");
  const order = ["Lessons", "Projects", "Challenges", "Glossary", "Cheat sheets", "Handbook"];
  expect(labels).toEqual(order.filter((l) => labels.includes(l)));
  await expect(
    results.getByRole("group", { name: "Glossary" }).getByRole("option").first(),
  ).toContainText("Template literal");

  // The first option is active; arrows move the active option (aria-activedescendant).
  const options = results.getByRole("option");
  const first = await options.first().getAttribute("id");
  await expect(input).toHaveAttribute("aria-activedescendant", first!);
  await input.press("ArrowDown");
  await expect(input).toHaveAttribute(
    "aria-activedescendant",
    (await options.nth(1).getAttribute("id"))!,
  );
  await input.press("ArrowUp");
  await expect(input).toHaveAttribute("aria-activedescendant", first!);

  // Walk down to the term and open it.
  const hrefs = await options.evaluateAll((els) => els.map((e) => e.getAttribute("data-href")));
  const target = hrefs.indexOf("/reference/template-literal");
  expect(target).toBeGreaterThanOrEqual(0);
  for (let i = 0; i < target; i++) await input.press("ArrowDown");
  await expect(options.nth(target)).toHaveAttribute("aria-selected", "true");
  await input.press("Enter");
  await expect(page).toHaveURL(/\/reference\/template-literal$/, { timeout: 60_000 });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Template literal");
  await expect(dialog).toBeHidden();

  // Reopen: the query is remembered as a recent search; Escape closes.
  await page.keyboard.press("Control+k");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("option", { name: "template literal" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  expect(errors).toEqual([]);
});

test("the search button opens the palette; empty results say so; it works from inside the editor", async ({
  page,
}) => {
  await page.goto("/playground");
  await expect(page.getByTestId("playground")).toHaveAttribute("data-ready", "true", {
    timeout: 60_000,
  });
  await page.getByTestId("search-button").click();
  const dialog = page.getByRole("dialog", { name: "Search" });
  await dialog.getByRole("combobox").fill("xyzzyqq");
  await expect(dialog.getByTestId("search-status")).toHaveText("No results for “xyzzyqq”.", {
    timeout: 60_000,
  });
  await dialog.getByRole("combobox").fill("shout");
  await expect(
    dialog.getByRole("group", { name: "Challenges" }).getByRole("option").first(),
  ).toContainText("Shout it");
  await dialog.getByRole("group", { name: "Challenges" }).getByRole("option").first().click();
  await expect(page).toHaveURL(/\/challenges\/shout$/, { timeout: 60_000 });

  // Ctrl+K inside the code editor opens search too.
  await page.waitForFunction(() => !!window.__hoistEditor, null, { timeout: 60_000 });
  await page.locator(".cm-content").click();
  await page.keyboard.press("Control+k");
  await expect(dialog).toBeVisible();
});

test("a handbook chapter is found under its own label and opens at /handbook/<slug>", async ({
  page,
}) => {
  await page.goto("/reference");
  await waitForSearch(page);
  await page.keyboard.press("Control+k");
  const dialog = page.getByRole("dialog", { name: "Search" });
  await dialog.getByRole("combobox").fill("managing technical debt");
  const group = dialog.getByRole("group", { name: "Handbook" });
  const option = group.getByRole("option").first();
  await expect(option).toContainText("Managing technical debt", { timeout: 60_000 });
  await expect(option).toContainText("Quality · handbook chapter");
  await expect(option).toHaveAttribute(
    "data-href",
    "/handbook/03-quality/08-managing-technical-debt",
  );
  await option.click();
  await expect(page).toHaveURL(/\/handbook\/03-quality\/08-managing-technical-debt$/, {
    timeout: 120_000,
  });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Managing technical debt", {
    timeout: 120_000,
  });
});

test("the open palette has no serious or critical axe violations and fits 360 px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 760 });
  await page.goto("/reference");
  await waitForSearch(page);
  await page.keyboard.press("Control+k");
  const dialog = page.getByRole("dialog", { name: "Search" });
  await dialog.getByRole("combobox").fill("string");
  await expect(dialog.getByRole("option").first()).toBeVisible({ timeout: 60_000 });
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations
      .filter((v) => v.impact === "serious" || v.impact === "critical")
      .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`),
  ).toEqual([]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
});
