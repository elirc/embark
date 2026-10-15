/**
 * Milestone 8, playground (SPEC 5.12). The acceptance criterion: a share link reproduces its
 * files and mode in a fresh browser context (a clean profile), both for links made by the
 * Share button and for links made with `encodeShare` (the format the project finish screen and
 * Visualize use). Also: running code, templates (pen, DOM, mock fetch), a broken link, guest
 * snippets, 360 px and axe.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { encodeShare } from "@/lib/share/encode";
import { getDoc, setDoc, trackConsoleErrors, waitForEditor } from "./workspace-helpers";

test.describe.configure({ timeout: 180_000 });

async function openPlayground(page: Page, url = "/playground") {
  await page.goto(url);
  await expect(page.getByTestId("playground")).toHaveAttribute("data-ready", "true", {
    timeout: 60_000,
  });
  await waitForEditor(page);
}

async function useTemplate(page: Page, id: string) {
  await page.getByTestId("open-templates").click();
  await page.locator(`[data-template="${id}"]`).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await waitForEditor(page);
}

const modeButton = (page: Page, name: string) =>
  page.getByTestId("mode-switch").getByRole("button", { name, exact: true });

test("code runs, and a shared link opens with the same files and mode in a fresh browser", async ({
  page,
  browser,
}) => {
  const errors = trackConsoleErrors(page);
  await openPlayground(page);
  await setDoc(page, "main.js", 'const who = "world";\nconsole.log(`Hello, ${who}!`);\n');
  await page.getByTestId("run").click();
  await expect(page.getByTestId("console-output")).toContainText("Hello, world!", {
    timeout: 30_000,
  });

  // Page mode: HTML, CSS and JS tabs with a live preview.
  await modeButton(page, "Page").click();
  await expect(page.getByTestId("playground")).toHaveAttribute("data-mode", "dom");
  await expect(page.getByTestId("file-tabs").getByRole("button")).toHaveText([
    "index.html",
    "style.css",
    "main.js",
  ]);
  await page.getByTestId("file-tabs").getByRole("button", { name: "index.html" }).click();
  await setDoc(
    page,
    "index.html",
    '<h1 id="title">Shared page</h1>\n<script src="main.js"></script>\n',
  );
  await page.getByTestId("file-tabs").getByRole("button", { name: "main.js" }).click();
  await setDoc(
    page,
    "main.js",
    'document.querySelector("#title").textContent += "!";\nconsole.log("page ready");\n',
  );
  await expect(
    page.frameLocator("[data-testid=preview-frame] iframe").locator("#title"),
  ).toHaveText("Shared page!", { timeout: 30_000 });

  const files = {
    "index.html": await getDoc(page, "index.html"),
    "style.css": await getDoc(page, "style.css"),
    "main.js": await getDoc(page, "main.js"),
  };

  await page.getByTestId("share").click();
  const link = await page.getByTestId("share-link").inputValue();
  expect(link).toMatch(/^http:\/\/[^/]+\/playground#v1\.[A-Za-z0-9_-]+$/);

  // A clean profile: nothing in storage, only the link.
  const fresh = await browser.newContext();
  try {
    const other = await fresh.newPage();
    const otherErrors = trackConsoleErrors(other);
    await openPlayground(other, link);
    await expect(other.getByTestId("playground")).toHaveAttribute("data-mode", "dom");
    await expect(modeButton(other, "Page")).toHaveAttribute("aria-pressed", "true");
    for (const [path, text] of Object.entries(files)) {
      await other.getByTestId("file-tabs").getByRole("button", { name: path }).click();
      expect(await getDoc(other, path)).toBe(text);
    }
    await expect(
      other.frameLocator("[data-testid=preview-frame] iframe").locator("#title"),
    ).toHaveText("Shared page!", { timeout: 30_000 });
    expect(otherErrors).toEqual([]);
  } finally {
    await fresh.close();
  }
  expect(errors).toEqual([]);
});

test("a link made by encodeShare (finish screen, Visualize) opens in a fresh browser", async ({
  browser,
}) => {
  const files = {
    "main.js":
      'import { move, turn } from "hoist/pen";\nfor (let i = 0; i < 3; i++) {\n  move(80);\n  turn(120);\n}\n',
  };
  const encoded = await encodeShare({ mode: "canvas", files, helpers: ["hoist/pen"] });
  const fresh = await browser.newContext();
  try {
    const page = await fresh.newPage();
    await openPlayground(page, `/playground#${encoded}`);
    await expect(page.getByTestId("playground")).toHaveAttribute("data-mode", "canvas");
    expect(await getDoc(page, "main.js")).toBe(files["main.js"]);
    await expect(page.getByTestId("canvas-description")).toContainText(/triangle/i, {
      timeout: 30_000,
    });
    await expect(page.getByTestId("helper-reference")).toBeVisible();
  } finally {
    await fresh.close();
  }
});

test("a template or mode switch after opening a link survives a reload (the link is dropped)", async ({
  page,
}) => {
  const files = { "main.js": 'console.log("from the link");\n' };
  const encoded = await encodeShare({ mode: "console", files, helpers: [] });
  await openPlayground(page, `/playground#${encoded}`);
  expect(await getDoc(page, "main.js")).toBe(files["main.js"]);

  // No typing: a template replaces the code, so the address must stop pointing at the link.
  await useTemplate(page, "pen");
  await expect(page.getByTestId("playground")).toHaveAttribute("data-mode", "canvas");
  await expect.poll(() => page.evaluate(() => window.location.hash)).toBe("");
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("hoist-playground-draft") ?? ""))
    .toContain('"mode":"canvas"');
  await page.reload();
  await expect(page.getByTestId("playground")).toHaveAttribute("data-ready", "true", {
    timeout: 60_000,
  });
  await expect(page.getByTestId("playground")).toHaveAttribute("data-mode", "canvas");
  await expect(page.getByText("Opened a shared program")).toHaveCount(0);

  // Same for a mode switch straight after opening a link.
  await openPlayground(page, `/playground#${encoded}`);
  await expect(page.getByTestId("playground")).toHaveAttribute("data-mode", "console");
  await modeButton(page, "Page").click();
  await expect(page.getByTestId("playground")).toHaveAttribute("data-mode", "dom");
  await expect.poll(() => page.evaluate(() => window.location.hash)).toBe("");
});

test("a damaged link explains itself and leaves a working editor", async ({ page }) => {
  await openPlayground(page, "/playground#v1.this-is-not-a-real-link");
  await expect(page.getByTestId("link-error")).toContainText("This share link could not be opened");
  await setDoc(page, "main.js", 'console.log("still works");\n');
  await page.keyboard.press("Control+Enter");
  await expect(page.getByTestId("console-output")).toContainText("still works", {
    timeout: 30_000,
  });
});

test("templates load: pen drawing, DOM starter and fetch with mock data", async ({ page }) => {
  await openPlayground(page);
  await useTemplate(page, "pen");
  await expect(page.getByTestId("playground")).toHaveAttribute("data-mode", "canvas");
  await expect(page.getByTestId("canvas-description")).toContainText(/square/i, {
    timeout: 30_000,
  });

  await useTemplate(page, "dom");
  await expect(page.getByTestId("playground")).toHaveAttribute("data-mode", "dom");
  const frame = page.frameLocator("[data-testid=preview-frame] iframe");
  await frame.getByRole("button", { name: "Click me" }).click({ timeout: 30_000 });
  await expect(frame.locator("#count")).toHaveText("Clicked 1 time.");

  await useTemplate(page, "fetch");
  await expect(page.getByTestId("file-tabs").getByRole("button")).toHaveText([
    "main.js",
    "fixtures.json",
  ]);
  await page.getByTestId("run").click();
  const output = page.getByTestId("console-output");
  await expect(output).toContainText("Earth: 1 moon(s)", { timeout: 30_000 });
  await expect(output).toContainText("Pluto: 404");

  // Edit the mock data: the next run uses it; broken JSON is explained.
  await page.getByTestId("file-tabs").getByRole("button", { name: "fixtures.json" }).click();
  await setDoc(
    page,
    "fixtures.json",
    '[{ "url": "/planets", "body": [{ "name": "Vulcan", "moons": 7 }] }]\n',
  );
  await page.getByTestId("run").click();
  await expect(output).toContainText("Vulcan: 7 moon(s)", { timeout: 30_000 });
  await setDoc(page, "fixtures.json", "[{ oops");
  await expect(page.getByTestId("fixtures-error")).toContainText("fixtures.json is not valid JSON");
});

test("a guest saves, lists, opens and deletes snippets on the device", async ({ page }) => {
  await openPlayground(page);
  await useTemplate(page, "pen");
  await setDoc(page, "main.js", 'import { circle } from "hoist/pen";\ncircle(50);\n');
  await page.getByTestId("save-snippet").click();
  await page.getByTestId("snippet-name-input").fill("Big circle");
  await page.getByTestId("confirm-save").click();
  await expect(page.getByText("Saved “Big circle” on this device.")).toBeVisible();
  await expect(page.getByTestId("snippet-name")).toHaveText("Big circle");

  // Replace the code, then reopen the snippet (after a reload, from IndexedDB).
  await useTemplate(page, "blank");
  await page.reload();
  await expect(page.getByTestId("playground")).toHaveAttribute("data-ready", "true");
  await page.getByTestId("open-snippets").click();
  const item = page.getByTestId("snippet-list").locator("li", { hasText: "Big circle" });
  await expect(item).toContainText("Canvas");
  await item.getByRole("button", { name: "Open Big circle" }).click();
  await waitForEditor(page);
  await expect(page.getByTestId("playground")).toHaveAttribute("data-mode", "canvas");
  expect(await getDoc(page, "main.js")).toBe('import { circle } from "hoist/pen";\ncircle(50);\n');

  await page.getByTestId("open-snippets").click();
  await page.getByRole("button", { name: "Delete Big circle" }).click();
  await expect(page.getByText("No snippets yet.")).toBeVisible();
});

test("the playground fits 360 px and has no serious or critical axe violations", async ({
  page,
}) => {
  await openPlayground(page);
  await page.getByTestId("run").click();
  await expect(page.getByTestId("console-output")).not.toContainText("Press Run", {
    timeout: 30_000,
  });
  let results = await new AxeBuilder({ page }).exclude("iframe").analyze();
  expect(
    results.violations
      .filter((v) => v.impact === "serious" || v.impact === "critical")
      .map((v) => v.id),
  ).toEqual([]);
  await page.getByTestId("open-templates").click();
  results = await new AxeBuilder({ page }).exclude("iframe").analyze();
  expect(
    results.violations
      .filter((v) => v.impact === "serious" || v.impact === "critical")
      .map((v) => v.id),
  ).toEqual([]);
  await page.keyboard.press("Escape");

  await page.setViewportSize({ width: 360, height: 760 });
  await modeButton(page, "Page").click();
  await expect(page.getByTestId("file-tabs")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
});
