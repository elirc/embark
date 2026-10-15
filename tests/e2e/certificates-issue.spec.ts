/**
 * Milestone 11, certificates (SPEC 5.15; SPEC 9 "completing a track issues a certificate";
 * SPEC 10 "prints on one page"). A signed-in learner syncs the completion of every track 1
 * lesson and project through the real sync API; the server issues the certificate after the
 * last one; the public page renders, verifies and prints on exactly one A4 or Letter page.
 */
import { expect as baseExpect, test, type APIRequestContext } from "@playwright/test";
import firstSteps from "@/content/tracks/first-steps/track";
import { hasNoHorizontalScroll, seriousAxeViolations, uniqueEmail } from "./auth-helpers";
import { BASE_URL, signUpInContext } from "./access-helpers";

// The shared dev server can take a minute or more per page while content is being written.
test.describe.configure({ timeout: 900_000 });
test.use({ navigationTimeout: 300_000, actionTimeout: 120_000 });
const expect = baseExpect.configure({ timeout: 120_000 });

const ORIGIN = process.env.PLAYWRIGHT_BASE_URL ?? BASE_URL;

let seq = 0;
function completion(itemType: "lesson" | "project", itemId: string) {
  seq += 1;
  return {
    id: `m11-${Date.now()}-${seq}`,
    type: "completion",
    completion: {
      itemType,
      itemId,
      xp: itemType === "lesson" ? 50 : 200,
      solutionRevealed: false,
      completedAt: Date.now(),
    },
  };
}

interface SyncResponse {
  certificates: { id: string; track: string; issuedAt: number }[];
}

async function sync(request: APIRequestContext, events: unknown[]) {
  return request.post("/api/progress/sync", {
    headers: { origin: ORIGIN },
    data: { events },
  });
}

/** PDF page objects (`/Type /Page`, not `/Pages`). */
function pdfPageCount(pdf: Buffer): number {
  return (pdf.toString("latin1").match(/\/Type\s*\/Page(?!s)/g) ?? []).length;
}

test("completing every track 1 lesson and project issues a public, printable certificate", async ({
  browser,
  context,
  page,
  request,
}) => {
  const lessons = firstSteps.lessons.map((slug) => `first-steps/${slug}`);
  const projects = [...firstSteps.projects];
  expect(lessons.length).toBeGreaterThan(0);
  expect(projects.length).toBeGreaterThan(0);

  await signUpInContext(context, uniqueEmail("cert"), "Ada Certified");

  // Everything but the last project: no certificate yet.
  const first = await sync(context.request, [
    ...lessons.map((id) => completion("lesson", id)),
    ...projects.slice(0, -1).map((slug) => completion("project", slug)),
  ]);
  expect(first.status()).toBe(200);
  expect(((await first.json()) as SyncResponse).certificates).toEqual([]);

  // The last project completes the track.
  const last = await sync(context.request, [completion("project", projects.at(-1)!)]);
  expect(last.status()).toBe(200);
  const { certificates } = (await last.json()) as SyncResponse;
  expect(certificates).toHaveLength(1);
  const cert = certificates[0]!;
  expect(cert.track).toBe("first-steps");
  expect(cert.id).toMatch(/^[a-z2-7]{10}$/);

  // Syncing again never issues a second one.
  const again = await sync(context.request, [completion("lesson", lessons[0]!)]);
  expect(((await again.json()) as SyncResponse).certificates.map((c) => c.id)).toEqual([cert.id]);

  // The API is public: a request with no cookies reads it.
  const api = await request.get(`/api/certificates/${cert.id}`);
  expect(api.status()).toBe(200);
  expect(await api.json()).toEqual({
    id: cert.id,
    displayName: "Ada Certified",
    trackTitle: firstSteps.title,
    issuedAt: cert.issuedAt,
  });

  // The dashboard lists it.
  await page.goto("/dashboard");
  const card = page.getByTestId("certificates-card");
  await expect(card).toBeVisible({ timeout: 60_000 });
  const link = card.getByRole("link", { name: firstSteps.title });
  await expect(link).toHaveAttribute("href", `/certificates/${cert.id}`);

  // The public page, opened by a guest in a fresh browser.
  const guest = await browser.newContext();
  const view = await guest.newPage();
  const response = await view.goto(`/certificates/${cert.id}`);
  expect(response?.status()).toBe(200);
  await expect(view).toHaveTitle(/First steps certificate: Ada Certified · Hoist/);
  await expect(view.getByRole("heading", { level: 1 })).toHaveText("Certificate of completion");
  await expect(view.getByTestId("certificate-name")).toHaveText("Ada Certified");
  await expect(view.getByTestId("certificate-track")).toHaveText(firstSteps.title);
  await expect(view.getByTestId("certificate-id")).toHaveText(cert.id);
  const issued = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(cert.issuedAt));
  await expect(view.getByTestId("certificate-date")).toHaveText(issued);
  await expect(view.getByTestId("certificate-verify")).toContainText(`/certificates/${cert.id}`);
  expect(await seriousAxeViolations(view)).toEqual([]);
  await view.emulateMedia({ colorScheme: "dark" });
  await view.reload();
  await expect(view.getByTestId("certificate")).toBeVisible();
  expect(await seriousAxeViolations(view)).toEqual([]);
  await view.emulateMedia({ colorScheme: "light" });

  // Print: no site chrome, no print button, the certificate in view.
  await view.emulateMedia({ media: "print" });
  await expect(view.locator("body > header")).toBeHidden();
  await expect(view.locator("body > footer")).toBeHidden();
  await expect(view.getByRole("button", { name: "Print or save as PDF" })).toBeHidden();
  await expect(view.getByTestId("certificate")).toBeVisible();
  for (const format of ["A4", "Letter"] as const) {
    const pdf = await view.pdf({ format, printBackground: true });
    expect(pdfPageCount(pdf), `${format} page count`).toBe(1);
    const landscape = await view.pdf({ format, landscape: true, printBackground: true });
    expect(pdfPageCount(landscape), `${format} landscape page count`).toBe(1);
  }
  await view.emulateMedia({ media: "screen" });

  // 360 px wide.
  await view.setViewportSize({ width: 360, height: 800 });
  expect(await hasNoHorizontalScroll(view)).toBe(true);
  await guest.close();
});

test("guests never get certificates", async ({ request }) => {
  // Certificates are issued by the server after a signed-in sync; guests cannot sync.
  const syncResponse = await sync(request, [completion("lesson", "first-steps/printing")]);
  expect(syncResponse.status()).toBe(401);
  expect((await request.get("/api/certificates")).status()).toBe(401);
});

test("an unknown certificate is a friendly 404", async ({ page, request }) => {
  for (const id of ["aaaaaaaaaa", "sample-id"]) {
    const response = await page.goto(`/certificates/${id}`);
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Certificate not found");
    await expect(page).toHaveTitle(/Hoist/);
    await expect(page.getByRole("link", { name: "Browse tracks" })).toBeVisible();
    expect((await request.get(`/api/certificates/${id}`)).status()).toBe(404);
  }
  expect(await seriousAxeViolations(page)).toEqual([]);
});
