/**
 * The landing page's visualizer demo (milestone 7): it records the loop example when it scrolls
 * into view and plays by itself, except under reduced motion, where it waits for Play.
 */
import { expect, test } from "@playwright/test";

test.describe.configure({ timeout: 180_000 });

test("the demo plays the loop example on its own", async ({ page }) => {
  await page.goto("/");
  const demo = page.getByTestId("visualizer-demo");
  await demo.scrollIntoViewIfNeeded();
  const visualizer = demo.getByTestId("visualizer");
  await expect(visualizer).toBeVisible({ timeout: 60_000 });
  await expect(demo.getByTestId("trace-play")).toHaveText("Pause");
  await expect
    .poll(async () => Number(await visualizer.getAttribute("data-step")), { timeout: 15_000 })
    .toBeGreaterThan(1);
  // Compact: code, variables and controls only.
  await expect(demo.getByTestId("variables-panel")).toBeVisible();
  await expect(demo.getByTestId("call-stack")).toHaveCount(0);
  await expect(demo.getByRole("button", { name: "First step" })).toHaveCount(0);
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("the demo waits for Play", async ({ page }) => {
    await page.goto("/");
    const demo = page.getByTestId("visualizer-demo");
    await demo.scrollIntoViewIfNeeded();
    const visualizer = demo.getByTestId("visualizer");
    await expect(visualizer).toBeVisible({ timeout: 60_000 });
    await page.waitForTimeout(1_500);
    await expect(visualizer).toHaveAttribute("data-step", "0");
    await expect(demo.getByTestId("trace-play")).toHaveText("Play");
    await demo.getByTestId("trace-play").click();
    await expect
      .poll(async () => Number(await visualizer.getAttribute("data-step")), { timeout: 15_000 })
      .toBeGreaterThan(0);
    // No flash animation on changed values.
    await expect(demo.locator(".hoist-trace-flash")).toHaveCount(0);
  });
});
