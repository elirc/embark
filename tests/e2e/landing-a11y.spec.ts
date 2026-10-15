/**
 * Accessibility and small screens for milestone 5c's pages (SPEC 5.18, 8, 10): axe reports no
 * serious or critical issues in either theme, and nothing scrolls sideways at 360 px.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { activateLandingEditor } from "./workspace-helpers";

test.describe.configure({ timeout: 180_000 });

const PAGES = ["/", "/learn", "/tracks/first-steps", "/projects", "/projects/constellation-map"];

/** Wait until the page's client parts are ready (editor, progress, preview). */
async function settle(page: Page, route: string) {
  if (route === "/") {
    await activateLandingEditor(page); // static until a visitor shows up
    await expect(page.getByTestId("try-it").getByTestId("canvas-description")).toContainText(
      "Pen drew",
      { timeout: 60_000 },
    );
  } else if (route === "/learn") {
    await expect(page.getByTestId("skill-map")).toHaveAttribute("data-loaded", "true", {
      timeout: 60_000,
    });
  } else if (route.startsWith("/tracks/")) {
    await expect(page.getByTestId("track-continue")).toHaveAttribute("data-loaded", "true", {
      timeout: 60_000,
    });
  } else if (route === "/projects") {
    await expect(page.getByTestId("catalogue")).toHaveAttribute("data-loaded", "true", {
      timeout: 60_000,
    });
  } else {
    await expect(page.getByTestId("step-list")).toHaveAttribute("data-loaded", "true", {
      timeout: 60_000,
    });
    await expect(page.getByTestId("project-preview")).toHaveAttribute("data-status", "done", {
      timeout: 60_000,
    });
  }
}

async function serious(page: Page) {
  // Learner previews are sandboxed frames with their own content; axe checks the app.
  const results = await new AxeBuilder({ page }).exclude("iframe").analyze();
  return results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`);
}

for (const theme of ["light", "dark"] as const) {
  test.describe(`${theme} theme`, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript((t) => {
        try {
          localStorage.setItem("hoist-theme", t);
        } catch {
          // sandboxed frames have no storage
        }
      }, theme);
    });

    for (const route of PAGES) {
      test(`${route} has no serious or critical axe violations`, async ({ page }) => {
        await page.goto(route);
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        await settle(page, route);
        expect(await serious(page)).toEqual([]);
      });
    }
  });
}

test("the placement quiz and a failed tutorial check have no serious axe violations", async ({
  page,
}) => {
  await page.goto("/learn");
  await page.getByTestId("placement-start").click();
  await expect(page.getByTestId("placement-quiz")).toBeVisible();
  expect(await serious(page)).toEqual([]);

  await page.goto("/");
  await settle(page, "/");
  await page.getByTestId("tutorial-check").click();
  await expect(page.getByTestId("first-failure")).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: /Show a hint/ }).click();
  expect(await serious(page)).toEqual([]);
});

test.describe("360 px", () => {
  test.use({ viewport: { width: 360, height: 740 } });

  for (const route of PAGES) {
    test(`${route} has no horizontal scroll`, async ({ page }) => {
      await page.goto(route);
      await settle(page, route);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});
