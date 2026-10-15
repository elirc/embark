import AxeBuilder from "@axe-core/playwright";
import { expect as baseExpect, test } from "@playwright/test";
import { STUDIO_CONCEPTS } from "@/content/studio";

test.use({ actionTimeout: 60_000, navigationTimeout: 180_000 });
test.setTimeout(240_000);
const expect = baseExpect.configure({ timeout: 60_000 });
const concept = STUDIO_CONCEPTS[0]!;

test("session recipes save exact activity queues and survive reload", async ({ page }) => {
  await page.goto("/studio?tab=recipes");
  await page
    .getByRole("combobox", { name: "Recipe topic", exact: true })
    .selectOption("foundations");
  await page.getByRole("combobox", { name: "Concepts per recipe" }).selectOption("1");
  const queue = await page.getByRole("link", { name: "Start recipe" }).getAttribute("href");
  expect(decodeURIComponent(queue!).split("items=")[1]!.split(",")).toHaveLength(3);
  await page.getByRole("textbox", { name: "Saved session name" }).fill("My focused warm-up");
  await page.getByRole("button", { name: "Save session", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Session saved");
  await page.reload();
  const launch = page.getByRole("link", { name: "Launch saved session" });
  await expect(launch).toHaveAttribute("href", queue!);
  await launch.click();
  await expect(page.getByText(/Activity 1 of 3/)).toBeVisible();
});

test("weekly goals and confidence ratings persist and guide recommendations", async ({ page }) => {
  await page.goto("/studio?tab=insights");
  await page.getByRole("combobox", { name: "Weekly activity goal" }).selectOption("24");
  await page.getByRole("searchbox", { name: "Find a concept to rate" }).fill(concept.title);
  await page
    .getByRole("combobox", { name: `Confidence for ${concept.title}`, exact: true })
    .selectOption("1");
  await page.reload();
  await expect(page.getByRole("combobox", { name: "Weekly activity goal" })).toHaveValue("24");
  await expect(page.getByRole("article").first()).toContainText(concept.title);
  await expect(page.getByRole("article").first()).toContainText("You marked this as unsure");
  await page.getByRole("checkbox", { name: "Only unsure concepts" }).check();
  await expect(
    page.getByRole("combobox", { name: `Confidence for ${concept.title}`, exact: true }),
  ).toHaveValue("1");
  await expect(
    page.getByRole("list", { name: "Daily study activity, oldest first" }).getByRole("listitem"),
  ).toHaveCount(28);
});

test("mode trials compare the same concepts and preserve teaching feedback", async ({ page }) => {
  await page.goto("/studio?tab=trials");
  await page.getByRole("combobox", { name: "First mode", exact: true }).selectOption("quiz");
  await page.getByRole("combobox", { name: "Second mode", exact: true }).selectOption("predict");
  const href = await page.getByRole("link", { name: /Try both modes/ }).getAttribute("href");
  const items = decodeURIComponent(href!).split("items=")[1]!.split(",");
  expect(items).toHaveLength(6);
  expect(items.map((item) => item.split(":")[1])).toEqual([
    "quiz",
    "predict",
    "predict",
    "quiz",
    "quiz",
    "predict",
  ]);
  await page
    .getByRole("textbox", { name: "Notes about Concept check" })
    .fill("Keep the short questions.");
  await page.getByRole("combobox", { name: "Your verdict for Concept check" }).selectOption("keep");
  await page.reload();
  await page.getByRole("combobox", { name: "First mode", exact: true }).selectOption("quiz");
  await expect(page.getByRole("textbox", { name: "Notes about Concept check" })).toHaveValue(
    "Keep the short questions.",
  );
  await expect(page.getByRole("combobox", { name: "Your verdict for Concept check" })).toHaveValue(
    "keep",
  );
});

test("knowledge checks save quiz evidence and create a follow-up for missed ideas", async ({
  page,
}) => {
  await page.goto("/studio/check");
  await page
    .getByRole("combobox", { name: "Check topic", exact: true })
    .selectOption("foundations");
  await page.getByRole("button", { name: "Start knowledge check" }).click();
  for (let index = 0; index < 6; index++) {
    const heading = await page.locator("section h2").innerText();
    const current = STUDIO_CONCEPTS.find((item) => item.question.prompt === heading)!;
    expect(current).toBeTruthy();
    await page
      .getByRole("radio")
      .nth(index === 0 ? (current.question.answer + 1) % 4 : current.question.answer)
      .check();
    if (!index)
      await page
        .getByRole("combobox", { name: "Confidence before checking (optional)" })
        .selectOption("3");
    await page.getByRole("button", { name: "Check answer", exact: true }).click();
    await page
      .getByRole("button", { name: index === 5 ? "See my results" : "Next question", exact: true })
      .click();
  }
  await expect(page.getByText("5 / 6 correct", { exact: true })).toBeVisible();
  await expect(page.getByText(/1 confident answers need another look/)).toBeVisible();
  await page.getByRole("link", { name: /Study the 1 gaps/ }).click();
  await expect(page.getByText(/Activity 1 of 1/)).toBeVisible();
});

test("new discovery tools remain accessible on mobile and the full library is searchable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  for (const route of [
    "/studio?tab=recipes",
    "/studio?tab=insights",
    "/studio?tab=trials",
    "/studio/check",
  ]) {
    await page.goto(route);
    await expect(page.locator("h1")).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      .toBe(true);
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(
      result.violations.filter((item) => ["serious", "critical"].includes(item.impact ?? "")),
      route,
    ).toEqual([]);
  }
  await page.goto("/studio");
  await expect(page.getByRole("article")).toHaveCount(48);
  await page.getByRole("button", { name: "Show more concepts" }).click();
  await expect(page.getByRole("article")).toHaveCount(96);
  const last = STUDIO_CONCEPTS.at(-1)!;
  await page.getByRole("searchbox", { name: "Search concepts" }).fill(last.title);
  await expect(page.getByRole("heading", { name: last.title, exact: true })).toBeVisible();
});
