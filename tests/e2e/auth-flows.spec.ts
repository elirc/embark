/**
 * Accounts end to end (SPEC 5.16): sign up, log in and out through the header, `?redirect=`,
 * password reset through the dev outbox, rate limiting (429), Origin checks (403), axe and
 * 360 px on the auth pages.
 */
import { expect as baseExpect, test } from "@playwright/test";
import {
  expectSignedIn,
  hasNoHorizontalScroll,
  isolate,
  logInViaUi,
  PASSWORD,
  randomIp,
  seriousAxeViolations,
  signUpViaApi,
  signUpViaUi,
  uniqueEmail,
  waitForForm,
} from "./auth-helpers";

test.describe.configure({ timeout: 180_000 });

/**
 * Assertions after a form submit wait for an API round trip (argon2id hashing on a dev server
 * that may also be compiling or running a validator pass): a minute, not the 5 s default.
 */
const expect = baseExpect.configure({ timeout: 60_000 });

test.beforeEach(async ({ context }) => {
  await isolate(context);
});

test("sign up, log out from the user menu and log back in", async ({ page }) => {
  const email = uniqueEmail("flow");
  await signUpViaUi(page, { email, name: "Ada Lovelace" });
  await page.waitForURL("**/dashboard");
  await expectSignedIn(page);
  const menu = page.getByTestId("user-menu");
  await expect(menu).toHaveAccessibleName("Account menu for Ada Lovelace");
  await menu.click();
  await expect(page.getByRole("menuitem", { name: "Dashboard" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Settings" })).toBeVisible();
  await page.getByRole("menuitem", { name: "Log out" }).click();
  await page.waitForURL((url) => url.pathname === "/");
  await expect(page.getByRole("banner").getByRole("link", { name: "Log in" })).toBeVisible();
  // The session is gone on the server too.
  const session = await page.request.get("/api/auth/session");
  expect((await session.json()).user).toBeNull();

  await logInViaUi(page, { email, redirect: "/settings" });
  await page.waitForURL("**/settings");
  await expectSignedIn(page);
  await expect(page.getByTestId("settings")).toHaveAttribute("data-auth", "user");
});

test("shows field errors for a weak password, a taken email and wrong credentials", async ({
  page,
  baseURL,
}) => {
  const email = uniqueEmail("errors");
  await signUpViaUi(page, { email, password: "short" });
  await expect(page.getByText("Use at least 10 characters.")).toBeVisible();
  await expect(page.getByLabel("Password")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByLabel("Password")).toBeFocused();
  await signUpViaUi(page, { email, password: "password123" });
  await expect(page.getByText(/too common/)).toBeVisible();

  await signUpViaApi(page.request, baseURL!, email);
  await signUpViaUi(page, { email });
  await expect(page.getByText(/already exists/).first()).toBeVisible();

  await logInViaUi(page, { email, password: "not-the-right-one" });
  await expect(page.getByText(/don't match/)).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

test("redirects only to same-site paths after log-in", async ({ page, baseURL }) => {
  const email = uniqueEmail("redirect");
  await signUpViaApi(page.request, baseURL!, email);
  await page.context().clearCookies();
  await logInViaUi(page, { email, redirect: "https://evil.example/steal" });
  await page.waitForURL("**/dashboard");
  expect(new URL(page.url()).origin).toBe(new URL(baseURL!).origin);
  await page.context().clearCookies();
  await logInViaUi(page, { email, redirect: "/projects/constellation-map/build" });
  await page.waitForURL("**/projects/constellation-map/build");
});

test("resets a forgotten password with the emailed link", async ({ page, baseURL }) => {
  const email = uniqueEmail("reset");
  await signUpViaApi(page.request, baseURL!, email);
  await page.context().clearCookies();

  await page.goto("/login");
  await page.getByRole("link", { name: "Forgot your password?" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Forgot your password?" }),
  ).toBeVisible();
  await waitForForm(page);
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByText(/If an account uses that email/)).toBeVisible();

  // ConsoleMailer prints the link to the dev server log; the dev outbox exposes the same text.
  const mail = await page.request.get(`/api/dev/outbox?to=${encodeURIComponent(email)}`);
  expect(mail.ok()).toBe(true);
  const { text } = (await mail.json()) as { text: string };
  const link = /https?:\/\/\S+\/login\/reset\?token=[A-Za-z0-9_%-]+/.exec(text)?.[0];
  expect(link).toBeTruthy();
  const path = new URL(link!).pathname + new URL(link!).search;

  await page.goto(path);
  await waitForForm(page);
  await page.getByLabel("New password").fill("a-brand-new-passphrase");
  await page.getByRole("button", { name: "Set new password" }).click();
  await expect(page.getByText(/Your password is changed/)).toBeVisible();

  // The link works once.
  await page.goto(path);
  await waitForForm(page);
  await page.getByLabel("New password").fill("another-new-passphrase");
  await page.getByRole("button", { name: "Set new password" }).click();
  await expect(page.getByText(/expired or was already used/)).toBeVisible();

  await logInViaUi(page, { email, password: PASSWORD });
  await expect(page.getByText(/don't match/)).toBeVisible();
  await logInViaUi(page, { email, password: "a-brand-new-passphrase" });
  await page.waitForURL("**/dashboard");
  await expectSignedIn(page);
});

test("rate-limits auth routes with 429 and Retry-After", async ({ request, baseURL }) => {
  // Per IP: one address, a fresh email each time (so the per-email bucket stays out of it).
  const ip = randomIp();
  const statuses: number[] = [];
  let retryAfter: string | undefined;
  for (let i = 0; i < 7; i++) {
    const response = await request.post("/api/auth/reset-request", {
      headers: { origin: baseURL!, "x-forwarded-for": ip },
      data: { email: uniqueEmail("limit") },
    });
    statuses.push(response.status());
    if (response.status() === 429) {
      retryAfter = response.headers()["retry-after"];
      expect((await response.json()).error.code).toBe("rate_limited");
    }
  }
  expect(statuses.slice(0, 5)).toEqual([200, 200, 200, 200, 200]);
  expect(statuses.slice(5)).toEqual([429, 429]);
  expect(Number(retryAfter)).toBeGreaterThan(0);
});

test("limits log-in per email across rotating addresses, without revealing the account", async ({
  request,
  baseURL,
}) => {
  const known = uniqueEmail("per-email");
  await signUpViaApi(request, baseURL!, known);
  const unknown = uniqueEmail("per-email-ghost");
  const blocked: Record<string, { code: string; message: string; retryAfter: number }> = {};
  for (const email of [known, unknown]) {
    // Eleven attempts at once, each from a new address: only the per-email bucket (10, then one
    // a minute) can stop one. Sent together so a slow server cannot refill a token meanwhile.
    const responses = await Promise.all(
      Array.from({ length: 11 }, () =>
        request.post("/api/auth/login", {
          headers: { origin: baseURL!, "x-forwarded-for": randomIp() },
          data: { email, password: "not-the-right-one" },
        }),
      ),
    );
    const statuses = responses.map((response) => response.status()).sort();
    expect(statuses).toEqual([...Array(10).fill(401), 429]);
    const limited = responses.find((response) => response.status() === 429)!;
    const { error } = await limited.json();
    blocked[email] = {
      code: error.code,
      // The wait depends only on timing (the bucket refills continuously): mask it.
      message: error.message.replace(/\d+ seconds?/, "N seconds"),
      retryAfter: Number(limited.headers()["retry-after"]),
    };
  }
  // The same 429 whether or not the account exists.
  for (const email of [known, unknown]) {
    expect(blocked[email]!.retryAfter).toBeGreaterThan(0);
    expect(blocked[email]!.retryAfter).toBeLessThanOrEqual(60);
  }
  const { retryAfter: _a, ...knownShape } = blocked[known]!;
  const { retryAfter: _b, ...unknownShape } = blocked[unknown]!;
  expect(knownShape).toEqual(unknownShape);
  expect(knownShape.code).toBe("rate_limited");
});

test("rejects mutations whose Origin is another site, or missing", async ({ request, baseURL }) => {
  const email = uniqueEmail("origin");
  for (const headers of [
    { origin: "https://evil.example" },
    { origin: "http://localhost:9999" },
    {} as Record<string, string>,
  ]) {
    const response = await request.post("/api/auth/signup", {
      headers: { ...headers, "x-forwarded-for": randomIp() },
      data: { email, password: PASSWORD, displayName: "X" },
    });
    expect(response.status()).toBe(403);
    expect((await response.json()).error).toMatchObject({ code: "forbidden_origin" });
  }
  // The same request from this site works.
  await signUpViaApi(request, baseURL!, email);
  // Signed-in mutations are checked too.
  const sync = await request.post("/api/progress/sync", {
    headers: { origin: "https://evil.example" },
    data: { events: [] },
  });
  expect(sync.status()).toBe(403);
});

test("user routes answer 401 when logged out", async ({ request, baseURL }) => {
  expect((await request.get("/api/progress")).status()).toBe(401);
  expect((await request.get("/api/code/project/constellation-map")).status()).toBe(401);
  const sync = await request.post("/api/progress/sync", {
    headers: { origin: baseURL! },
    data: {},
  });
  expect(sync.status()).toBe(401);
  expect((await sync.json()).error.code).toBe("unauthorized");
  const del = await request.delete("/api/account", {
    headers: { origin: baseURL! },
    data: { password: "x" },
  });
  expect(del.status()).toBe(401);
  expect((await request.get("/api/certificates/aaaaaaaaaa")).status()).toBe(404);
});

test("the auth pages have no serious axe violations and fit 360 px", async ({ page }) => {
  for (const path of ["/login", "/signup", "/login/forgot", "/login/reset?token=abc"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await seriousAxeViolations(page), path).toEqual([]);
  }
  // Errors shown, too.
  await page.goto("/signup");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Enter a display name.")).toBeVisible();
  expect(await seriousAxeViolations(page)).toEqual([]);

  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of ["/login", "/signup"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await hasNoHorizontalScroll(page), path).toBe(true);
  }
  // The mobile drawer carries the auth links.
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.getByRole("dialog").getByRole("link", { name: "Log in" })).toBeVisible();
});
