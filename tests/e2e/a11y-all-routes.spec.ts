/**
 * Milestone 12 (SPEC 5.18, 10 Quality): axe reports no serious or critical issues on any route
 * in SPEC 5.1, in both themes, once the page's client parts have settled. Moderate and minor
 * findings are attached to the report (not failures) so they can be read in one place.
 *
 * Interactive states that other specs do not cover are checked here too: the mobile menu, the
 * search palette, a dialog in the workspace, the shortcut list, and the certificate page for a
 * learner who finished the first track.
 */
import { test, type Page } from "@playwright/test";
import {
  axeViolations,
  createCertificate,
  expect,
  formatFinding,
  open,
  ROUTES,
  serious,
  SLOW_SERVER,
  useTheme,
  visit,
} from "./a11y-helpers";

test.describe.configure({ timeout: 900_000 });
test.use(SLOW_SERVER);

async function auditRoute(page: Page, label: string) {
  const findings = await axeViolations(page);
  const minor = findings.filter((v) => v.impact !== "serious" && v.impact !== "critical");
  if (minor.length > 0) {
    await test.info().attach(`axe-moderate ${label}`, {
      body: minor.map(formatFinding).join("\n"),
      contentType: "text/plain",
    });
    // Also on stdout, so the list reporter shows them (PROGRESS.md records the remaining ones).
    for (const v of minor) console.log(`[axe-moderate] ${label}: ${formatFinding(v)}`);
  }
  return findings
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map(formatFinding);
}

for (const theme of ["light", "dark"] as const) {
  test.describe(`${theme} theme`, () => {
    test.beforeEach(async ({ page }) => {
      await useTheme(page, theme);
    });

    for (const route of ROUTES) {
      test(`${route} has no serious or critical axe violations`, async ({ page }) => {
        await open(page, route);
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        expect(await auditRoute(page, `${route} ${theme}`)).toEqual([]);
      });
    }

    test("a certificate page has no serious or critical axe violations", async ({
      page,
      request,
    }) => {
      const id = await createCertificate(request);
      await open(page, `/certificates/${id}`);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expect(page.getByTestId("certificate-name")).toHaveText("Ada Lovelace");
      expect(await auditRoute(page, `/certificates ${theme}`)).toEqual([]);
    });
  });
}

test("the mobile menu, the search palette and the workspace dialogs pass axe", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await open(page, "/reference");
  await page.getByRole("button", { name: "Open menu" }).click();
  const menu = page.getByRole("dialog", { name: "Menu" });
  await expect(menu).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(page.getByRole("button", { name: "Open menu" })).toBeFocused();

  await page.getByTestId("search-button").click();
  const search = page.getByRole("dialog", { name: "Search" });
  await expect(search).toBeVisible();
  await search.getByRole("combobox").fill("loop");
  await expect(search.getByTestId("search-status")).toContainText(/\d+ results?/, {
    timeout: 300_000,
  });
  expect(await serious(page)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(search).toBeHidden();

  await open(page, "/projects/constellation-map/build");
  await page.getByRole("button", { name: "Keyboard shortcuts" }).click();
  const shortcuts = page.getByRole("dialog", { name: "Keyboard shortcuts" });
  await expect(shortcuts).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(shortcuts).toBeHidden();
  await expect(page.getByRole("button", { name: "Keyboard shortcuts" })).toBeFocused();
});

test("the not-found page and a missing certificate pass axe", async ({ page }) => {
  await visit(page, "/no-such-page");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await visit(page, "/certificates/aaaaaaaaaa");
  await expect(page.getByTestId("certificate-not-found")).toBeVisible();
  expect(await serious(page)).toEqual([]);
});
