/**
 * Follow-up pass to the UI audit (2026-10-17): the items whose fix lived in files no area owner
 * held. The challenge results at 360 px, the editor's explicit height and its skeleton, the
 * keyboard note on read-only editors, the visualizer dialog's scrim, the practice page's loading
 * skeleton, the difficulty badge in dark mode, code blocks at 360 px and the cancelling copy.
 */
import AxeBuilder from "@axe-core/playwright";
import { test, type Page } from "@playwright/test";
import {
  expect,
  horizontalOverflow,
  overflowingElements,
  SLOW_SERVER,
  useTheme,
  visit,
} from "./a11y-helpers";
import { waitForEditor } from "./workspace-helpers";

test.describe.configure({ timeout: 600_000 });
test.use(SLOW_SERVER);

const PHONE = { width: 360, height: 740 };
const DESKTOP = { width: 1280, height: 800 };
const LONG = { timeout: 300_000 };

async function submitStarter(page: Page, url: string) {
  await visit(page, url);
  await expect(page.getByTestId("challenge-solver")).toHaveAttribute("data-ready", "true", LONG);
  await waitForEditor(page);
  await page.getByTestId("submit").click();
  await expect(page.getByTestId("test-row").first()).toBeVisible(LONG);
}

async function noSidewaysScroll(page: Page) {
  const overflow = await horizontalOverflow(page);
  expect(
    overflow,
    `overflowing: ${(await overflowingElements(page)).join("; ")}`,
  ).toBeLessThanOrEqual(0);
}

test.describe("challenge results", () => {
  test("at 360 px each test is a card that fits: no sideways scroll, every value on screen", async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await submitStarter(page, "/challenges/caesar-shift");
    const region = page.getByRole("region", { name: "Visible tests" });
    // The region may still scroll if it must (mobile-all-routes asserts overflow-x: auto); it
    // does not need to.
    expect(await region.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    await expect(page.getByTestId("test-table")).toHaveCSS("display", "block");
    const box = (await region.boundingBox())!;
    for (const cell of await page.getByTestId("test-actual").all()) {
      const r = (await cell.boundingBox())!;
      expect(r.x + r.width).toBeLessThanOrEqual(box.x + box.width + 1);
      await expect(cell.getByText("Actual", { exact: true })).toBeVisible();
    }
    // "Hello, World!" breaks at its space, not mid-word.
    const long = page.getByTestId("test-input").filter({ hasText: "Hello, World!" });
    expect(await long.innerText()).not.toMatch(/Hell\no|Wor\nld/);
    await noSidewaysScroll(page);
    // Details toggles keep a 24 px target.
    for (const toggle of await page.getByRole("button", { name: /details/i }).all()) {
      const r = (await toggle.boundingBox())!;
      expect(r.height).toBeGreaterThanOrEqual(24);
      expect(r.width).toBeGreaterThanOrEqual(24);
    }
  });

  test("at 1280 px a table with the Details toggle in its own column, and no axe findings", async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await useTheme(page, "dark");
    await submitStarter(page, "/challenges/caesar-shift");
    await expect(page.getByTestId("test-table")).toHaveCSS("display", "table");
    const row = page.getByTestId("test-row").nth(1);
    const toggle = row.getByRole("button", { name: "Details" });
    await expect(toggle).toBeVisible();
    expect(await row.getByTestId("test-actual").getByRole("button").count()).toBe(0);
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    const results = await new AxeBuilder({ page }).include("[data-testid=results]").analyze();
    expect(
      results.violations
        .filter((v) => v.impact === "serious" || v.impact === "critical")
        .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`),
    ).toEqual([]);
  });
});

test.describe("editor height", () => {
  test("an explicit height is honoured, and the skeleton before it is as tall", async ({
    browser,
  }) => {
    // The reference term's example asks for a 10rem editor (components/reference/TermExample).
    const blocked = await browser.newContext({ viewport: DESKTOP });
    const skeletonPage = await blocked.newPage();
    await skeletonPage.route(/codemirror|CodeEditor/i, () => new Promise<void>(() => {}));
    await visit(skeletonPage, "/reference/variable");
    const skeleton = skeletonPage.getByTestId("editor-skeleton").first();
    await expect(skeleton).toBeVisible(LONG);
    const skeletonBox = await skeleton.evaluate((el) =>
      Math.round(el.firstElementChild!.getBoundingClientRect().height),
    );
    await blocked.close();

    const context = await browser.newContext({ viewport: DESKTOP });
    const page = await context.newPage();
    await visit(page, "/reference/variable");
    const editor = page.getByTestId("code-editor").first();
    await expect(editor.locator(".cm-content")).toBeAttached(LONG);
    const host = await editor.evaluate((el) =>
      Math.round(el.firstElementChild!.getBoundingClientRect().height),
    );
    expect(host).toBe(160);
    expect(skeletonBox).toBe(host);
    await context.close();
  });
});

test.describe("read-only editors", () => {
  test("the visualizer's read-only editor has no Escape-then-Tab note; an editable one has", async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await visit(page, "/reference/variable");
    const example = page.getByTestId("example-runner");
    await expect(example.locator(".cm-content")).toBeAttached(LONG);
    await expect(example.getByText("Press Escape then Tab to leave the editor.")).toBeAttached();
    await page.getByTestId("visualize").first().click();
    const dialog = page.getByTestId("visualizer-dialog");
    await expect(dialog.getByTestId("visualizer")).toBeVisible(LONG);
    await expect(dialog.locator(".cm-content")).toHaveAttribute("aria-readonly", "true");
    await expect(dialog.getByText("Press Escape then Tab to leave the editor.")).toHaveCount(0);
  });
});

test.describe("visualizer dialog", () => {
  for (const theme of ["light", "dark"] as const) {
    test(`the scrim is the shell's scrim token (${theme})`, async ({ page }) => {
      await page.setViewportSize(DESKTOP);
      await useTheme(page, theme);
      await visit(page, "/reference/variable");
      // Hydrated once the example's editor is up (a click before that opens nothing).
      await expect(page.getByTestId("example-runner").locator(".cm-content")).toBeAttached(LONG);
      await page.getByTestId("visualize").first().click(LONG);
      const overlay = page.getByTestId("visualizer-overlay");
      await expect(overlay).toBeVisible(LONG);
      const [actual, token] = await overlay.evaluate((el) => {
        const probe = document.createElement("div");
        probe.style.background = "var(--hoist-scrim)";
        document.body.append(probe);
        const expected = getComputedStyle(probe).backgroundColor;
        probe.remove();
        return [getComputedStyle(el).backgroundColor, expected];
      });
      expect(actual).toBe(token);
      expect(actual).not.toBe("rgba(0, 0, 0, 0)");
    });
  }
});

test.describe("practice loading", () => {
  test("the loading skeleton is shaped like the workbench: the footer does not jump", async ({
    browser,
  }) => {
    const url = "/practice/practice-affine-map-010";
    const footerTop = (page: Page) =>
      page.evaluate(() => document.querySelector("footer")!.getBoundingClientRect().top + scrollY);
    const context = await browser.newContext({ viewport: PHONE });
    const page = await context.newPage();
    await visit(page, url);
    await expect(page.getByTestId("challenge-solver")).toBeVisible(LONG);
    await expect(page.locator(".cm-content")).toBeAttached(LONG);
    const loaded = await footerTop(page);
    await context.close();
    // Without JavaScript the streamed HTML keeps app/practice/[id]/loading.tsx on screen (the
    // inline script that swaps in the workbench never runs): the state a learner sees first.
    const still = await browser.newContext({ viewport: PHONE, javaScriptEnabled: false });
    const first = await still.newPage();
    // `load`: the stylesheets must apply before anything is measured.
    await first.goto(url, { waitUntil: "load", timeout: 300_000 });
    const fallback = first.getByTestId("practice-loading");
    if ((await fallback.count()) > 0) {
      await expect(fallback).toBeVisible();
      await expect(fallback).toContainText("Loading your practice variant");
      // Within 10% of the loaded page's footer (it was 615 against 1870 px: a 0.17 shift).
      const loading = await footerTop(first);
      expect(Math.abs(loading - loaded) / loaded).toBeLessThan(0.1);
    } else {
      // Rendered in one piece (no fallback streamed): nothing is swapped, nothing can shift.
      await expect(first.getByTestId("challenge-solver")).toBeVisible();
    }
    await still.close();
  });
});

test.describe("difficulty badge", () => {
  test("the empty dots keep 3:1 against the surface in dark mode", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await useTheme(page, "dark");
    await visit(page, "/challenges");
    const badge = page.locator("[data-difficulty=easy]").first();
    await expect(badge).toBeVisible(LONG);
    const ratio = await badge.evaluate((el) => {
      const rgb = (c: string) =>
        c
          .match(/\d+(\.\d+)?/g)!
          .slice(0, 3)
          .map(Number);
      const lum = (c: string) => {
        const [r, g, b] = rgb(c).map((v) => {
          const s = v / 255;
          return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
      };
      const dot = el.querySelectorAll<HTMLElement>("[aria-hidden] > span")[2]!;
      let bg = el as HTMLElement | null;
      while (bg && getComputedStyle(bg).backgroundColor === "rgba(0, 0, 0, 0)") {
        bg = bg.parentElement;
      }
      const a = lum(getComputedStyle(dot).backgroundColor);
      const b = lum(getComputedStyle(bg ?? document.body).backgroundColor);
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    });
    expect(ratio).toBeGreaterThanOrEqual(3);
  });
});

test.describe("code blocks at 360 px", () => {
  test("cheat sheets never scroll sideways; code wraps or scrolls inside its block", async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    for (const sheet of ["async", "the-dom"]) {
      await visit(page, `/reference/${sheet}`);
      await expect(page.getByTestId("cheatsheet-body")).toBeVisible(LONG);
      await noSidewaysScroll(page);
      const blocks = await page.evaluate(() =>
        [...document.querySelectorAll("pre")].map((pre) => ({
          right: pre.getBoundingClientRect().right,
          overflowX: getComputedStyle(pre).overflowX,
        })),
      );
      for (const block of blocks) {
        expect(block.right).toBeLessThanOrEqual(PHONE.width);
        expect(block.overflowX).toBe("auto");
      }
    }
    // A token that cannot wrap, in a code block inside a flex card (a catalogue card's shape):
    // with `break-words` its min-content width pushed the page 881 px sideways (audit
    // catalogue-12); now it breaks inside the block.
    const overflow = await page.evaluate(() => {
      const pre = document.querySelector("[data-testid=cheatsheet-body] pre")!.cloneNode(true);
      (pre as HTMLElement).querySelector("code")!.textContent =
        `const url = "https://example.com/${"a".repeat(120)}";`;
      const card = document.createElement("div");
      card.style.display = "flex";
      const item = document.createElement("div");
      item.append(pre);
      card.append(item);
      document.querySelector("[data-testid=cheatsheet-body]")!.prepend(card);
      const result = document.documentElement.scrollWidth - window.innerWidth;
      card.remove();
      return result;
    });
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test.describe("cancelling copy", () => {
  test("no dead 'contact us': the pricing FAQ and the terms point somewhere real", async ({
    page,
  }) => {
    for (const route of ["/pricing", "/terms"]) {
      await visit(page, route);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible(LONG);
      await expect(page.locator("main")).not.toContainText(/contact(ing)? us/i);
    }
    // The e2e server runs without HOIST_CONTACT_EMAIL: the terms point at Settings instead.
    const terms = page.getByTestId("terms-cancel");
    const mail = terms.locator("a[href^='mailto:']");
    if ((await mail.count()) === 0) {
      await expect(terms.locator("a[href='/settings#settings-data']")).toBeVisible();
    }
  });
});
