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

/** The engineering handbook (not in SPEC 5.1): its home and one chapter. */
const HANDBOOK_ROUTES = ["/handbook", "/handbook/08-system-design/01-approaching-a-design"];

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

    for (const route of [...ROUTES, ...HANDBOOK_ROUTES]) {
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
  // The missing certificate's page renders the root layout again in the browser: the theme must
  // survive it, and React must not meet the theme's <script> there.
  await useTheme(page, "light");
  await page.emulateMedia({ colorScheme: "dark" });
  const scriptWarnings: string[] = [];
  page.on("console", (message) => {
    if (/Encountered a script tag/.test(message.text())) scriptWarnings.push(message.text());
  });
  await visit(page, "/no-such-page");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await visit(page, "/certificates/aaaaaaaaaa");
  await expect(page.getByTestId("certificate-not-found")).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(scriptWarnings).toEqual([]);
});

test.describe("shell states", () => {
  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 360, height: 740 },
  ]) {
    test(`the focused skip link is padded and covers the wordmark at ${viewport.width} px`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await open(page, "/pricing");
      await page.keyboard.press("Tab");
      const skip = page.getByRole("link", { name: "Skip to content" });
      await expect(skip).toBeFocused();
      // Tailwind's not-sr-only resets padding; the focus: padding must win over it.
      await expect(skip).not.toHaveCSS("padding-left", "0px");
      await expect(skip).not.toHaveCSS("padding-top", "0px");
      const box = (await skip.boundingBox())!;
      const mark = (await page.locator("header a[href='/']").first().boundingBox())!;
      expect(box.y + box.height, "skip link bottom").toBeGreaterThanOrEqual(mark.y + mark.height);
    });
  }

  test("dialog scrims darken the page in the dark theme", async ({ page }) => {
    await useTheme(page, "dark");
    await open(page, "/pricing");
    await page.getByTestId("search-button").click();
    await expect(page.getByRole("dialog", { name: "Search" })).toBeVisible();
    const [scrim, body] = await page.evaluate(() => {
      const overlay = document.querySelector<HTMLElement>("[data-state=open].fixed.inset-0")!;
      return [
        getComputedStyle(overlay).backgroundColor,
        getComputedStyle(document.body).backgroundColor,
      ];
    });
    const rgba = (value: string) => (value.match(/[\d.]+/g) ?? []).map(Number);
    const [r, g, b, a = 1] = rgba(scrim);
    const [br, bg, bb] = rgba(body);
    const lum = (x: number, y: number, z: number) => 0.2126 * x + 0.7152 * y + 0.0722 * z;
    const mixed = [r!, g!, b!].map((c, i) => c * a + [br!, bg!, bb!][i]! * (1 - a));
    expect(lum(mixed[0]!, mixed[1]!, mixed[2]!), `scrim ${scrim} over ${body}`).toBeLessThan(
      lum(br!, bg!, bb!),
    );
  });

  test("the account menu marks the keyboard-highlighted item with a ring", async ({
    page,
    baseURL,
  }) => {
    const email = `menu-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}@example.com`;
    const response = await page.request.post("/api/auth/signup", {
      headers: {
        origin: baseURL!,
        "x-forwarded-for": `10.77.${Date.now() % 250}.${Math.floor(Math.random() * 250)}`,
      },
      data: {
        email,
        password: "lantern-otter-violet",
        displayName: "Ada Lovelace-Byron Certified",
      },
    });
    expect(response.status()).toBe(201);
    await open(page, "/pricing");
    const trigger = page.getByTestId("user-menu");
    await expect(trigger).toBeVisible();
    // The truncated name is in full in a tooltip and at the top of the menu.
    await expect(trigger.locator("[title]")).toHaveAttribute(
      "title",
      "Ada Lovelace-Byron Certified",
    );
    await trigger.focus();
    await page.keyboard.press("Enter");
    const menu = page.getByRole("menu");
    await expect(menu).toContainText("Ada Lovelace-Byron Certified");
    await page.keyboard.press("ArrowDown");
    const highlighted = menu.locator("[data-highlighted]");
    await expect(highlighted).toHaveCount(1);
    expect(await highlighted.evaluate((el) => getComputedStyle(el).boxShadow)).toMatch(/inset/);
  });
});
