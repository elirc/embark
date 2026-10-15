import AxeBuilder from "@axe-core/playwright";
import { expect as baseExpect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { STUDIO_CONCEPTS } from "@/content/studio";
import { STUDIO_MODES } from "@/lib/studio/modes";

const concept = STUDIO_CONCEPTS[0]!;
const modes = STUDIO_MODES.slice(24);
const expect = baseExpect.configure({ timeout: 60_000 });

test.use({ actionTimeout: 60_000, navigationTimeout: 180_000 });
test.setTimeout(360_000);

test("all new Studio modes render their activities and stay usable on a narrow screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 844 });
  await page.goto(`/studio/${concept.id}?mode=elimination`);
  const selector = page.getByRole("combobox", { name: "Try another mode" });
  const activity = page.getByRole("region", { name: "Learning activity" });
  for (const mode of modes) {
    await selector.selectOption(mode.id);
    await expect(activity.getByRole("heading", { name: mode.title })).toBeVisible();
    await expect(activity.locator("button, textarea, input, select").first()).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(overflow, `${mode.id} overflows a mobile viewport`).toBe(false);
    const audit = await new AxeBuilder({ page })
      .include('[aria-label="Learning activity"]')
      .analyze();
    expect(
      audit.violations.filter((issue) => issue.impact === "serious" || issue.impact === "critical"),
      `${mode.id} has a serious accessibility issue`,
    ).toEqual([]);
  }
  await mkdir("playwright-report", { recursive: true });
  await page.screenshot({ path: "playwright-report/studio-wave4-mobile.png", fullPage: true });
});

test("staged writing survives reload and passes a focused accessibility scan", async ({ page }) => {
  await page.goto(`/studio/${concept.id}?mode=requirements`);
  const response = page.getByRole("textbox", { name: /Clarify:/ });
  await response.fill("Who will use this build?");
  await page.reload();
  await expect(response).toHaveValue("Who will use this build?");
  const issues = await new AxeBuilder({ page })
    .include('[aria-label="Learning activity"]')
    .analyze();
  expect(issues.violations).toEqual([]);
});
