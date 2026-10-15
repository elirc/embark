/**
 * Accessibility (SPEC 5.18, 10): axe reports no serious or critical issues on the lesson player
 * and the project workspace, in both themes, including an exercise section and a practice step.
 */
import { test, type Page } from "@playwright/test";
import {
  animationsSettled,
  editorsReady,
  expect,
  LONG,
  openLessonSlow,
  openWorkspaceSlow,
  serious,
  SLOW_SERVER,
  useTheme,
} from "./a11y-helpers";
import { sampleLesson, sampleProject } from "./workspace-helpers";

test.describe.configure({ timeout: 900_000 });
test.use(SLOW_SERVER);

const BACKGROUND = { light: "rgb(250, 247, 242)", dark: "rgb(15, 27, 45)" } as const;

/**
 * Wait until the page is interactive and themed before axe runs (milestone 12: the dark-theme
 * lesson test failed under load when axe read the editor skeleton, a half-styled editor or a
 * colour mid-transition):
 * - <html data-theme> is the requested theme and the body has that theme's background token;
 * - the lazily loaded editor is mounted (no skeleton; the first section's example editor has no
 *   dev test hook, so the hook is not what we wait for) and every CodeMirror
 *   instance has its themed surface background (only the themed editor has one);
 * - the header has hydrated; no finite transition is still running.
 */
async function settled(page: Page, theme: "light" | "dark") {
  await expect(page.locator("html")).toHaveAttribute("data-theme", theme, LONG);
  await expect(page.locator("body")).toHaveCSS("background-color", BACKGROUND[theme], LONG);
  await editorsReady(page);
  await page.waitForFunction(
    () =>
      Array.from(document.querySelectorAll<HTMLElement>(".cm-editor")).every((el) => {
        const bg = getComputedStyle(el).backgroundColor;
        return bg !== "" && bg !== "rgba(0, 0, 0, 0)" && bg !== "transparent";
      }),
    null,
    LONG,
  );
  await expect(page.getByTestId("search-button")).toHaveAttribute("data-hydrated", "true", LONG);
  // Move the pointer off the controls so no hover transition is in flight when axe samples.
  await page.mouse.move(0, 0);
  await animationsSettled(page);
}

for (const theme of ["light", "dark"] as const) {
  test.describe(`${theme} theme`, () => {
    test.beforeEach(async ({ page }) => {
      await useTheme(page, theme);
    });

    test("the lesson player has no serious or critical axe violations", async ({ page }) => {
      const lesson = sampleLesson();
      await openLessonSlow(page, `/lessons/${lesson.track}/${lesson.slug}`);
      // Under load the example editor and the header arrive late; axe must see the settled page
      // (CodeMirror mounted and themed, the header hydrated), not the skeleton (milestone 12).
      await settled(page, theme);
      await page.getByRole("button", { name: "Run", exact: true }).click();
      await expect(page.getByTestId("console-output")).not.toContainText(
        "Nothing printed yet",
        LONG,
      );
      expect(await serious(page)).toEqual([]);
      // An exercise section with its editor, hints and feedback.
      await page.getByTestId("continue").click();
      await settled(page, theme);
      await page.getByRole("button", { name: "Check", exact: true }).click();
      await expect(page.getByTestId("first-failure")).toBeVisible({ timeout: 300_000 });
      await page.getByRole("button", { name: /Show a hint/ }).click();
      expect(await serious(page)).toEqual([]);
    });

    test("the project workspace has no serious or critical axe violations", async ({ page }) => {
      const project = sampleProject();
      await openWorkspaceSlow(page, project.slug);
      await settled(page, theme);
      expect(await serious(page)).toEqual([]);
      const practice = project.steps.findIndex((s) => s.kind === "practice");
      for (let i = 0; i < practice; i++) await page.getByTestId("next-step").click();
      await page.getByTestId("check").click();
      await expect(page.getByTestId("first-failure")).toBeVisible({ timeout: 300_000 });
      await page.getByRole("tab", { name: "Tests" }).click();
      expect(await serious(page)).toEqual([]);
      await page.getByTestId("open-steps").click();
      await expect(page.getByRole("dialog", { name: "Steps" })).toBeVisible();
      expect(await serious(page)).toEqual([]);
    });
  });
}
