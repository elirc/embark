/**
 * Dashboard and settings end to end (SPEC 5.15, 5.16): the empty dashboard teaches the first
 * step; a dashboard with progress shows XP, level, streak, goal ring, reviews, tracks, the
 * activity grid and achievements; settings round-trip (including Vim and the data export) for
 * a guest and through the account; changing the password; deleting the account; axe and 360 px.
 */
import { readFile } from "node:fs/promises";
import { expect as baseExpect, test, type Page } from "@playwright/test";
import {
  expectSignedIn,
  hasNoHorizontalScroll,
  isolate,
  logInViaUi,
  openDashboard,
  PASSWORD,
  seriousAxeViolations,
  signUpViaUi,
  uniqueEmail,
} from "./auth-helpers";
import { openLesson } from "./workspace-helpers";

test.describe.configure({ timeout: 240_000 });

/**
 * Assertions after a form submit wait for an API round trip (argon2id hashing on a dev server
 * that may also be compiling or running a validator pass): a minute, not the 5 s default.
 */
const expect = baseExpect.configure({ timeout: 60_000 });

test.beforeEach(async ({ context }) => {
  await isolate(context);
});

/** Put rows straight into the guest store (IndexedDB `hoist-guest`/`progress`). */
async function seedGuestStore(
  page: Page,
  build: (today: string, yesterday: string, now: number) => [string, unknown][],
) {
  await page.goto("/privacy");
  const days = await page.evaluate(() => {
    const fmt = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const now = new Date();
    const y = new Date(now);
    y.setDate(now.getDate() - 1);
    return { today: fmt(now), yesterday: fmt(y), now: now.getTime() };
  });
  const rows = build(days.today, days.yesterday, days.now);
  await page.evaluate(async (entries) => {
    await new Promise<void>((resolve, reject) => {
      const open = indexedDB.open("hoist-guest");
      open.onupgradeneeded = () => open.result.createObjectStore("progress");
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const tx = db.transaction("progress", "readwrite");
        for (const [key, value] of entries) tx.objectStore("progress").put(value, key);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      };
    });
  }, rows);
  return days;
}

test("an empty dashboard shows the first step to take", async ({ page }) => {
  await openDashboard(page);
  const dashboard = page.getByTestId("dashboard");
  await expect(dashboard).toHaveAttribute("data-empty", "true");
  await expect(page.getByTestId("guest-note")).toContainText("Create a free account to keep this");
  const start = page
    .getByRole("region", { name: "Your first step" })
    .getByRole("link", { name: /^Start/ });
  await expect(start).toHaveAttribute("href", "/lessons/first-steps/what-is-a-program");
  // Audit progress-8 and -19: no arc dot at 0%, and the streak rule matches the streak card.
  await expect(page.getByTestId("goal-arc")).toHaveCount(0);
  await expect(page.getByTestId("streak-rule")).toContainText(
    "a task, exercise, quiz answer, challenge, review card, lesson or project",
  );
  expect(await seriousAxeViolations(page)).toEqual([]);
  await page.setViewportSize({ width: 360, height: 740 });
  expect(await hasNoHorizontalScroll(page)).toBe(true);
});

test("the dashboard shows progress from the device's store", async ({ page }) => {
  await seedGuestStore(page, (today, yesterday, now) => [
    [
      "completion:exercise:first-steps/printing/say-hello",
      {
        itemType: "exercise",
        itemId: "first-steps/printing/say-hello",
        xp: 10,
        solutionRevealed: false,
        completedAt: now - 60_000,
      },
    ],
    [
      "completion:task:constellation-map/first-star",
      {
        itemType: "task",
        itemId: "constellation-map/first-star",
        xp: 10,
        solutionRevealed: false,
        completedAt: now - 1000,
      },
    ],
    [`activity:${yesterday}`, { day: yesterday, minutes: 5, xp: 10, items: 1 }],
    [`activity:${today}`, { day: today, minutes: 12, xp: 10, items: 1 }],
    [
      "review:first-steps/printing/q1",
      {
        cardId: "first-steps/printing/q1",
        lessonId: "first-steps/printing",
        kind: "quiz",
        box: 1,
        dueOn: today,
      },
    ],
  ]);
  await openDashboard(page);
  await expect(page.getByTestId("dashboard")).toHaveAttribute("data-empty", "false");
  await expect(page.getByTestId("xp-total")).toHaveText("20 XP");
  await expect(page.getByTestId("level-card")).toContainText("Level 1");
  await expect(page.getByRole("progressbar", { name: "Progress to level 2" })).toHaveAttribute(
    "aria-valuenow",
    "20",
  );
  await expect(page.getByTestId("streak-days")).toHaveText("2 days");
  await expect(page.getByTestId("streak-freezes")).toContainText("0 streak freezes of 2");
  const ring = page.getByRole("progressbar", { name: "Active minutes today" });
  await expect(ring).toHaveAttribute("aria-valuenow", "12");
  await expect(ring).toHaveAttribute("aria-valuemax", "20");
  await expect(page.getByTestId("reviews-due")).toHaveText("1 card");
  await expect(
    page.getByTestId("reviews-card").getByRole("link", { name: "Start review" }),
  ).toHaveAttribute("href", "/review");
  await expect(page.getByTestId("continue-card")).toContainText("Constellation map");
  await expect(
    page.getByTestId("continue-card").getByRole("link", { name: /Continue/ }),
  ).toHaveAttribute("href", "/projects/constellation-map/build");
  await expect(page.getByRole("progressbar", { name: "First steps progress" })).toBeVisible();
  const cells = page.getByTestId("activity-card").getByRole("img");
  await expect(cells).toHaveCount(84);
  await expect(
    page.getByTestId("activity-card").getByRole("img", { name: /12 active minutes, 10 XP/ }),
  ).toHaveCount(1);
  // Opening the dashboard awarded the achievements this progress qualifies for.
  const achievements = page.getByTestId("achievements-card");
  await expect(achievements).toContainText("First task");
  await expect(achievements).toContainText("Warmed up");
  expect(await seriousAxeViolations(page)).toEqual([]);
  await page.setViewportSize({ width: 360, height: 740 });
  await expect(page.getByTestId("xp-total")).toBeVisible();
  expect(await hasNoHorizontalScroll(page)).toBe(true);
});

/** Sum of layout-shift scores without recent input, observed from before the first paint. */
async function watchLayoutShift(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __cls: number };
    w.__cls = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & {
        value: number;
        hadRecentInput: boolean;
      })[]) {
        if (!entry.hadRecentInput) w.__cls += entry.value;
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
  return () => page.evaluate(() => (window as unknown as { __cls: number }).__cls);
}

test("progress pages load in place: skeletons match, cards fit, Saved shows on screen", async ({
  page,
}) => {
  // Audit progress-1, -2, -3 and -4. 1280 x 800 is where the old 2-column skeleton and the
  // stretched 4-column grid were worst.
  await page.setViewportSize({ width: 1280, height: 800 });
  await seedGuestStore(page, (today, yesterday, now) => [
    [
      "completion:task:constellation-map/first-star",
      {
        itemType: "task",
        itemId: "constellation-map/first-star",
        xp: 10,
        solutionRevealed: false,
        completedAt: now - 1000,
      },
    ],
    [`activity:${yesterday}`, { day: yesterday, minutes: 5, xp: 10, items: 1 }],
    [`activity:${today}`, { day: today, minutes: 12, xp: 10, items: 1 }],
  ]);
  await page.addInitScript(() => localStorage.setItem("hoist-theme", "dark"));
  const cls = await watchLayoutShift(page);

  await openDashboard(page);
  await expect(page.getByTestId("achievements-card")).toContainText("First task");
  await page.waitForTimeout(500);
  expect(await cls()).toBeLessThan(0.1);
  // Short cards no longer stretch to the Tracks card's height (they were about 550 px).
  for (const id of ["goal-card", "reviews-card", "level-card"]) {
    const box = await page.getByTestId(id).boundingBox();
    expect(box!.height, id).toBeLessThan(320);
  }

  await page.goto("/settings");
  await expect(page.getByTestId("settings")).toHaveAttribute("data-auth", "guest");
  // The stored theme, never the server's "Match system".
  await expect(
    page.getByRole("group", { name: "Theme" }).getByRole("radio", { name: "Dark" }),
  ).toBeChecked();
  await page.waitForTimeout(500);
  expect(await cls()).toBeLessThan(0.1);
  await page.getByRole("radio", { name: "4 spaces" }).check();
  await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeInViewport();
});

test("guest settings apply at once and survive a reload", async ({ page }) => {
  await page.goto("/settings");
  await expect(page.getByTestId("settings")).toHaveAttribute("data-auth", "guest");
  await page.getByRole("radio", { name: "Vim" }).check();
  await page.getByRole("radio", { name: "4 spaces" }).check();
  await page.getByRole("radio", { name: "40 minutes" }).check();
  await page.getByLabel("Editor font size").selectOption("18");
  await page.getByRole("group", { name: "Theme" }).getByRole("radio", { name: "Dark" }).check();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page
    .getByRole("group", { name: "Reduce motion" })
    .getByRole("radio", { name: "On" })
    .check();
  await page.reload();
  await expect(page.getByRole("radio", { name: "Vim" })).toBeChecked();
  await expect(page.getByRole("radio", { name: "4 spaces" })).toBeChecked();
  await expect(page.getByRole("radio", { name: "40 minutes" })).toBeChecked();
  await expect(page.getByLabel("Editor font size")).toHaveValue("18");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByTestId("plan-status")).toContainText("Free");
  expect(await seriousAxeViolations(page)).toEqual([]);
  await page.setViewportSize({ width: 360, height: 740 });
  expect(await hasNoHorizontalScroll(page)).toBe(true);
});

test("settings round-trip through the account, Vim reaches the editor, and export downloads", async ({
  page,
  browser,
}) => {
  const email = uniqueEmail("settings");
  await signUpViaUi(page, { email, redirect: "/settings" });
  await page.waitForURL("**/settings");
  await expectSignedIn(page);
  await expect(page.getByTestId("settings")).toHaveAttribute("data-auth", "user");
  await page.getByRole("radio", { name: "Vim" }).check();
  await page.getByRole("radio", { name: "40 minutes" }).check();
  await page.getByRole("radio", { name: "4 spaces" }).check();
  // Profile: a new display name shows in the header.
  await page.getByLabel("Display name").fill("Grace Hopper");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(page.getByTestId("user-menu")).toHaveAccessibleName("Account menu for Grace Hopper");
  expect(await seriousAxeViolations(page)).toEqual([]);

  // Wait for the settings event to reach the server.
  await expect
    .poll(
      async () => {
        const response = await page.request.get("/api/progress");
        return ((await response.json()) as { settings: { keymap?: string } }).settings.keymap;
      },
      { timeout: 60_000 },
    )
    .toBe("vim");

  // The editor uses Vim: normal mode draws a block cursor.
  await openLesson(page, "/lessons/first-steps/printing");
  await page.getByTestId("continue").click();
  await page.locator(".cm-content").first().click();
  await expect(page.locator(".cm-fat-cursor").first()).toBeAttached({ timeout: 60_000 });

  // Data export.
  await page.goto("/settings");
  await expect(page.getByTestId("settings")).toHaveAttribute("data-auth", "user");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export data (JSON)" }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^hoist-data-\d{4}-\d{2}-\d{2}\.json$/);
  const exported = JSON.parse(await readFile((await download.path())!, "utf8"));
  expect(exported).toMatchObject({
    app: "hoist",
    account: { email, displayName: "Grace Hopper", plan: "free" },
    settings: { values: { keymap: "vim", dailyGoalMinutes: 40, tabWidth: 4 } },
  });
  expect(exported.progress).toHaveProperty("completions");
  expect(exported.progress).toHaveProperty("savedCode");

  // Another browser logs in and gets the same settings.
  const other = await browser.newContext();
  await isolate(other);
  const second = await other.newPage();
  await logInViaUi(second, { email, redirect: "/settings" });
  await second.waitForURL("**/settings");
  await expect(second.getByRole("radio", { name: "Vim" })).toBeChecked();
  await expect(second.getByRole("radio", { name: "40 minutes" })).toBeChecked();
  await expect(second.getByRole("radio", { name: "4 spaces" })).toBeChecked();
  await other.close();
});

test("changing the password logs out other devices", async ({ page, browser }) => {
  const email = uniqueEmail("password");
  await signUpViaUi(page, { email, redirect: "/settings" });
  await page.waitForURL("**/settings");
  const other = await browser.newContext();
  await isolate(other);
  const second = await other.newPage();
  await logInViaUi(second, { email });
  await second.waitForURL("**/dashboard");

  await page.getByLabel("Current password").fill(PASSWORD);
  await page.getByLabel("New password").fill("a-different-passphrase");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("Password changed. Other devices were logged out.")).toBeVisible();
  // This device stays signed in; the other one is out.
  expect(
    ((await (await page.request.get("/api/auth/session")).json()) as { user: unknown }).user,
  ).not.toBeNull();
  expect(
    ((await (await second.request.get("/api/auth/session")).json()) as { user: unknown }).user,
  ).toBeNull();
  await other.close();
});

test("deleting the account removes everything and logs out", async ({ page, browser }) => {
  const email = uniqueEmail("delete");
  await signUpViaUi(page, { email, redirect: "/settings" });
  await page.waitForURL("**/settings");
  await expectSignedIn(page);
  // Some progress in the account.
  const sync = await page.request.post("/api/progress/sync", {
    headers: { origin: new URL(page.url()).origin },
    data: {
      events: [
        {
          id: "e1",
          type: "completion",
          completion: {
            itemType: "task",
            itemId: "constellation-map/first-star",
            xp: 10,
            solutionRevealed: false,
            completedAt: Date.now(),
          },
        },
      ],
    },
  });
  expect(sync.ok()).toBe(true);

  await page.getByRole("button", { name: "Delete account…" }).click();
  const dialog = page.getByRole("dialog", { name: "Delete your account?" });
  await dialog.getByLabel("Password").fill("not-my-password");
  await dialog.getByRole("button", { name: "Delete my account" }).click();
  await expect(dialog.getByText("That password is not right.")).toBeVisible();
  expect(await seriousAxeViolations(page)).toEqual([]);
  await dialog.getByLabel("Password").fill(PASSWORD);
  await dialog.getByRole("button", { name: "Delete my account" }).click();
  await page.waitForURL((url) => url.pathname === "/");
  await expect(page.getByRole("banner").getByRole("link", { name: "Log in" })).toBeVisible();
  expect(
    ((await (await page.request.get("/api/auth/session")).json()) as { user: unknown }).user,
  ).toBeNull();
  expect((await page.request.get("/api/progress")).status()).toBe(401);

  // The device copy is gone too, and the account cannot be used again.
  await openDashboard(page);
  await expect(page.getByTestId("dashboard")).toHaveAttribute("data-empty", "true");
  const fresh = await browser.newContext();
  await isolate(fresh);
  const again = await fresh.newPage();
  await logInViaUi(again, { email });
  await expect(again.getByText(/don't match/)).toBeVisible();
  await fresh.close();
});
