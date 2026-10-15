/**
 * Milestone 12 (SPEC 5.18, 10 Quality): every route works at 360 px wide. Nothing scrolls
 * sideways, primary controls meet the WCAG 2.2 minimum target size (24 x 24 CSS px, 2.5.8),
 * code blocks and tables stay inside their boxes, and the dialogs (menu, search, steps drawer,
 * shortcut list) fit the screen. 390 and 768 px get spot checks. The workspace tabs, the
 * sticky Check button and the lesson player's Read/Try tabs are exercised end to end in
 * workspace-mobile.spec.ts.
 */
import { test, type Page } from "@playwright/test";
import {
  expect,
  horizontalOverflow,
  open,
  overflowingElements,
  ROUTES,
  SLOW_SERVER,
} from "./a11y-helpers";

test.describe.configure({ timeout: 900_000 });
test.use(SLOW_SERVER);

const MIN_TARGET = 24;

async function noHorizontalScroll(page: Page) {
  const overflow = await horizontalOverflow(page);
  if (overflow > 0) {
    expect(overflow, `overflowing elements: ${(await overflowingElements(page)).join("; ")}`).toBe(
      0,
    );
  }
}

/**
 * Visible controls that fail WCAG 2.2 success criterion 2.5.8 (target size, minimum): smaller
 * than 24 x 24 CSS px, unless one of the criterion's exceptions applies. A target in a
 * sentence (inline) is exempt, and so is an undersized target whose 24 px circle, centred on
 * it, touches no other target and no other undersized target's circle (spacing).
 */
async function smallTargets(page: Page) {
  return page.evaluate((min) => {
    const selector = [
      "a[href]",
      "button",
      "[role=button]",
      "[role=tab]",
      "[role=menuitem]",
      "[role=menuitemradio]",
      "[role=option]",
      "[role=separator][tabindex]",
      "input:not([type=hidden])",
      "select",
      "textarea",
      "summary",
    ].join(",");
    const visible = (el: HTMLElement) => {
      if (el.closest("iframe, [aria-hidden=true], .sr-only")) return false;
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    /** A link inside running text: its parent has other text around it. */
    const inline = (el: HTMLElement) => {
      if (el.tagName !== "A") return false;
      const parent = el.parentElement;
      if (!parent) return false;
      const own = Array.from(parent.childNodes)
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent?.trim() ?? "")
        .join("");
      return own.length > 0;
    };
    const targets = Array.from(document.querySelectorAll<HTMLElement>(selector)).filter(visible);
    const boxOf = (el: HTMLElement) => {
      // Checkboxes and radios inside a label take the label's size.
      const label = el.closest("label");
      return label ? label.getBoundingClientRect() : el.getBoundingClientRect();
    };
    const small = (el: HTMLElement) => {
      const b = boxOf(el);
      return b.width + 0.5 < min || b.height + 0.5 < min;
    };
    const center = (b: DOMRect) => ({ x: b.left + b.width / 2, y: b.top + b.height / 2 });
    const circleHitsRect = (c: { x: number; y: number }, r: DOMRect) => {
      const dx = Math.max(r.left - c.x, 0, c.x - r.right);
      const dy = Math.max(r.top - c.y, 0, c.y - r.bottom);
      return Math.hypot(dx, dy) < min / 2;
    };
    const out: string[] = [];
    for (const el of targets) {
      if (!small(el) || inline(el)) continue;
      const c = center(boxOf(el));
      const spaced = targets.every((other) => {
        if (other === el || other.contains(el) || el.contains(other)) return true;
        const b = boxOf(other);
        if (small(other)) {
          const oc = center(b);
          return Math.hypot(oc.x - c.x, oc.y - c.y) >= min;
        }
        return !circleHitsRect(c, b);
      });
      if (spaced) continue;
      const b = boxOf(el);
      out.push(
        `${el.tagName.toLowerCase()}${el.dataset.testid ? `[data-testid=${el.dataset.testid}]` : ""} "${(
          el.getAttribute("aria-label") ??
          el.textContent ??
          ""
        )
          .trim()
          .slice(0, 30)}" ${Math.round(b.width)}x${Math.round(b.height)}`,
      );
    }
    return out;
  }, MIN_TARGET);
}

/** Code blocks that spill out of their box (neither wrapped nor scrolling inside). */
async function overflowingCode(page: Page) {
  return page.evaluate(() => {
    const out: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>("pre, .cm-editor")) {
      const style = getComputedStyle(el);
      if (style.display === "none") continue;
      const rect = el.getBoundingClientRect();
      if (rect.right > window.innerWidth + 1)
        out.push(`${el.className.slice(0, 40)} right=${rect.right}`);
      const scrolls = /auto|scroll/.test(style.overflowX) || /auto|scroll/.test(style.overflow);
      if (!scrolls && el.scrollWidth > el.clientWidth + 1 && el.tagName === "PRE")
        out.push(`${el.className.slice(0, 40)} scrollWidth=${el.scrollWidth} > ${el.clientWidth}`);
    }
    return out;
  });
}

/** Tables wider than the screen must sit in a container that scrolls. */
async function overflowingTables(page: Page) {
  return page.evaluate(() => {
    const out: string[] = [];
    for (const table of document.querySelectorAll<HTMLElement>("table")) {
      const rect = table.getBoundingClientRect();
      if (rect.width === 0) continue;
      if (rect.right <= window.innerWidth + 1) continue;
      const parent = table.parentElement;
      const style = parent ? getComputedStyle(parent) : null;
      const scrolls = style ? /auto|scroll/.test(style.overflowX) : false;
      if (!scrolls) out.push(`table right=${Math.round(rect.right)} without a scrolling container`);
    }
    return out;
  });
}

/** A dialog's panel is inside the viewport. */
async function fitsViewport(page: Page, testIdOrRole: string) {
  const dialog = page.getByRole("dialog", { name: testIdOrRole });
  await expect(dialog).toBeVisible();
  const box = await dialog.boundingBox();
  const viewport = page.viewportSize()!;
  expect(box, `${testIdOrRole} has a box`).not.toBeNull();
  expect(box!.x, `${testIdOrRole} left edge`).toBeGreaterThanOrEqual(-1);
  expect(box!.x + box!.width, `${testIdOrRole} right edge`).toBeLessThanOrEqual(viewport.width + 1);
  expect(box!.y, `${testIdOrRole} top edge`).toBeGreaterThanOrEqual(-1);
  expect(box!.y + box!.height, `${testIdOrRole} bottom edge`).toBeLessThanOrEqual(
    viewport.height + 1,
  );
  return dialog;
}

test.describe("360 px", () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });

  for (const route of ROUTES) {
    test(`${route} fits, with tappable controls and contained code and tables`, async ({
      page,
    }) => {
      await open(page, route);
      await noHorizontalScroll(page);
      expect(await smallTargets(page), "controls under 24 x 24 px").toEqual([]);
      expect(await overflowingCode(page), "code blocks that overflow").toEqual([]);
      expect(await overflowingTables(page), "tables that overflow").toEqual([]);
    });
  }

  test("the menu, search, steps drawer and shortcut list fit the screen", async ({ page }) => {
    await open(page, "/reference/first-steps");
    await page.getByRole("button", { name: "Open menu" }).tap();
    const menu = await fitsViewport(page, "Menu");
    await expect(menu.getByRole("link", { name: "Learn" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();

    await page.getByTestId("search-button").tap();
    const search = await fitsViewport(page, "Search");
    await search.getByRole("combobox").fill("function");
    await expect(search.getByTestId("search-status")).toContainText(/\d+ results?/, {
      timeout: 300_000,
    });
    await fitsViewport(page, "Search");
    await noHorizontalScroll(page);
    await page.keyboard.press("Escape");
    await expect(search).toBeHidden();

    await open(page, "/projects/constellation-map/build");
    await page.getByTestId("open-steps").tap();
    const drawer = await fitsViewport(page, "Steps");
    expect(await smallTargets(page), "drawer controls under 24 x 24 px").toEqual([]);
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await page.getByRole("button", { name: "Keyboard shortcuts" }).tap();
    const shortcuts = await fitsViewport(page, "Keyboard shortcuts");
    expect(await overflowingTables(page)).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(shortcuts).toBeHidden();
  });

  test("the challenge solver's test table scrolls inside its box", async ({ page }) => {
    await open(page, "/challenges/shout");
    await page.getByTestId("run-tests").tap();
    await expect(page.getByTestId("test-table")).toBeVisible({ timeout: 300_000 });
    await noHorizontalScroll(page);
    expect(await overflowingTables(page)).toEqual([]);
    const region = page
      .getByRole("region", { name: /test/i })
      .filter({ has: page.getByTestId("test-table") });
    await expect(region).toHaveCSS("overflow-x", "auto");
  });
});

for (const width of [390, 768] as const) {
  test.describe(`${width} px`, () => {
    test.use({ viewport: { width, height: 844 } });
    for (const route of [
      "/",
      "/lessons/first-steps/printing",
      "/projects/constellation-map/build",
      "/challenges/shout",
      "/dashboard",
      "/settings",
      "/pricing",
    ] as const) {
      test(`${route} has no horizontal scroll and tappable controls`, async ({ page }) => {
        await open(page, route);
        await noHorizontalScroll(page);
        expect(await smallTargets(page)).toEqual([]);
      });
    }
  });
}
