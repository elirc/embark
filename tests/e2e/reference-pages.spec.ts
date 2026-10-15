/**
 * Milestone 8, reference (SPEC 5.14): the glossary index filters, a term page runs its example
 * and links to its lessons, a cheat sheet prints without the site chrome, every glossary link
 * in a lesson resolves, 360 px, and axe.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import path from "node:path";
import { buildContent } from "@/lib/content/core";
import { registry } from "@/lib/content/registry.generated";
import { trackConsoleErrors } from "./workspace-helpers";

test.describe.configure({ timeout: 180_000 });

async function seriousViolations(page: Page) {
  const results = await new AxeBuilder({ page }).exclude("iframe").analyze();
  return results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`);
}

test("the reference index groups terms A–Z and filters as you type", async ({ page }) => {
  const errors = trackConsoleErrors(page);
  await page.goto("/reference");
  await expect(page.getByRole("heading", { level: 1, name: "Reference" })).toBeVisible();
  await expect(
    page.getByTestId("cheatsheet-list").getByRole("link", { name: "First steps cheat sheet" }),
  ).toHaveAttribute("href", "/reference/first-steps");
  const groups = page.getByTestId("glossary-groups");
  await expect(groups.locator("section#letter-t")).toContainText("Template literal");
  const total = await groups.locator("[data-term-slug]").count();
  expect(total).toBeGreaterThanOrEqual(58);

  await page.getByTestId("glossary-filter").fill("template");
  await expect(page.getByTestId("glossary-count")).toContainText(`of ${total} terms match`);
  await expect(groups.locator("[data-term-slug='template-literal']")).toBeVisible();
  await expect(groups.locator("[data-term-slug='variable']")).toHaveCount(0);

  await page.getByTestId("glossary-filter").fill("qqqq");
  await expect(page.getByText("No term matches “qqqq”")).toBeVisible();
  await page.getByTestId("glossary-filter").fill("");
  await expect(groups.locator("[data-term-slug]")).toHaveCount(total);

  // Letter index jumps to its section.
  await page
    .getByRole("navigation", { name: "Glossary letters" })
    .getByRole("link", { name: "V", exact: true })
    .click();
  await expect(page).toHaveURL(/#letter-v$/);
  expect(errors).toEqual([]);
});

test("a term page explains, runs its example and links to the lessons that teach it", async ({
  page,
}) => {
  const errors = trackConsoleErrors(page);
  await page.goto("/reference/template-literal");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Template literal");
  await expect(page.getByTestId("term-definition")).toContainText("backticks");
  await expect(page.getByRole("heading", { name: "Common mistakes" })).toBeVisible();
  // Several lessons teach template literals: the list includes the one that introduces them,
  // and every entry is a lesson link.
  const lessonLinks = page.getByTestId("term-lessons").getByRole("link");
  await expect(lessonLinks.and(page.locator('[href="/lessons/first-steps/strings"]'))).toHaveCount(
    1,
  );
  const hrefs = await lessonLinks.evaluateAll((els) => els.map((e) => e.getAttribute("href")));
  expect(hrefs.length).toBeGreaterThan(0);
  for (const href of hrefs) expect(href).toMatch(/^\/lessons\/[^/]+\/[^/]+$/);
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.getByTestId("console-output")).toContainText("We made 3 bowls of soup.", {
    timeout: 30_000,
  });
  // Related terms (same lessons) link to other term pages.
  await page
    .getByRole("region", { name: "Related terms" })
    .getByRole("link", { name: "Interpolation" })
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Interpolation", {
    timeout: 60_000,
  });
  expect(errors).toEqual([]);
});

test("a cheat sheet prints without the site chrome", async ({ page }) => {
  await page.goto("/reference/first-steps");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("First steps cheat sheet");
  const body = page.getByTestId("cheatsheet-body");
  await expect(body.locator("table").first()).toBeVisible();
  await expect(body.getByRole("heading", { name: "Template literals" })).toBeVisible();
  await expect(page.getByTestId("print")).toBeVisible();
  await expect(page.locator("body > header")).toBeVisible();

  await page.emulateMedia({ media: "print" });
  await expect(page.locator("body > header")).toBeHidden();
  await expect(page.locator("body > footer")).toBeHidden();
  await expect(page.getByTestId("print")).toBeHidden();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(body.locator("table").first()).toBeVisible();
  // Printed in the light palette on white, even in the dark theme.
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
    "rgb(255, 255, 255)",
  );
  // Code blocks are not split across pages.
  expect(
    await body
      .locator("pre")
      .first()
      .evaluate((el) => getComputedStyle(el).breakInside),
  ).toBe("avoid");

  // The Print button opens the browser's print dialog.
  await page.emulateMedia({ media: "screen" });
  await page.evaluate(() => {
    (window as unknown as { __printed: number }).__printed = 0;
    window.print = () => {
      (window as unknown as { __printed: number }).__printed += 1;
    };
  });
  await page.getByTestId("print").click();
  expect(await page.evaluate(() => (window as unknown as { __printed: number }).__printed)).toBe(1);
});

test("glossary links in lessons and the cheat sheet resolve", async ({ page, request }) => {
  const hrefs = new Set<string>();
  for (const url of [
    "/lessons/first-steps/strings",
    "/lessons/first-steps/printing",
    "/reference/first-steps",
  ]) {
    await page.goto(url);
    for (const href of await page
      .locator('a[href^="/reference/"]')
      .evaluateAll((els) => els.map((e) => e.getAttribute("href")!))) {
      hrefs.add(href.split("#")[0]!);
    }
  }
  expect(hrefs.size).toBeGreaterThan(10);
  // Every linked slug is a glossary term or cheat sheet, i.e. one of the statically generated
  // pages (dynamicParams = false makes anything else a 404)...
  const { content } = buildContent(registry, path.join(process.cwd(), "content"));
  const known = new Set([
    ...content.glossary.map((t) => `/reference/${t.slug}`),
    ...content.cheatsheets.map((c) => `/reference/${c.slug}`),
  ]);
  expect([...hrefs].filter((h) => !known.has(h))).toEqual([]);
  // ...and a sample answers 200 over HTTP (one at a time: the dev server may be busy).
  for (const href of [...hrefs].slice(0, 5)) {
    expect((await request.get(href, { timeout: 120_000 })).status(), href).toBe(200);
  }
  expect((await request.get("/reference/no-such-term")).status()).toBe(404);
});

test("reference pages fit 360 px and have no serious or critical axe violations", async ({
  page,
}) => {
  for (const url of ["/reference", "/reference/template-literal", "/reference/first-steps"]) {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(url);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await seriousViolations(page), url).toEqual([]);
    await page.setViewportSize({ width: 360, height: 760 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      url,
    ).toBeLessThanOrEqual(0);
  }
});
