// @vitest-environment node
/**
 * The `/api` route handlers end to end in-process (SPEC 5.16, SPEC 7 "API"), on an in-memory
 * database: typed errors, cookies, Origin checks, rate limits, 401s, resets, deletion, sync,
 * saved code and certificates.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.HOIST_DB_PATH = ":memory:";
});

import { NextRequest } from "next/server";
import { DELETE as deleteAccount, PATCH as patchAccount } from "@/app/api/account/route";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as logout } from "@/app/api/auth/logout/route";
import { POST as changePassword } from "@/app/api/auth/password/route";
import { POST as resetConfirm } from "@/app/api/auth/reset-confirm/route";
import { POST as resetRequest } from "@/app/api/auth/reset-request/route";
import { GET as session } from "@/app/api/auth/session/route";
import { POST as signup } from "@/app/api/auth/signup/route";
import { GET as getCertificate } from "@/app/api/certificates/[id]/route";
import {
  DELETE as deleteCode,
  GET as getCode,
  PUT as putCode,
} from "@/app/api/code/[scope]/[id]/route";
import { GET as outbox } from "@/app/api/dev/outbox/route";
import { GET as getProgress } from "@/app/api/progress/route";
import { POST as postSync } from "@/app/api/progress/sync/route";
import { getDb } from "@/lib/db/client";
import { certificates, users } from "@/lib/db/schema";
import { authLimiter } from "@/lib/auth/rate-limit";

const BASE = "http://localhost:3000";
let ip = 0;
let currentIp = "";

beforeEach(() => {
  authLimiter().reset();
  currentIp = `198.51.100.${++ip}`;
  vi.spyOn(console, "info").mockImplementation(() => {});
});

function request(
  path: string,
  init: { method?: string; body?: unknown; cookie?: string; origin?: string | null } = {},
) {
  const headers: Record<string, string> = {
    host: "localhost:3000",
    "x-forwarded-for": currentIp,
  };
  if (init.origin !== null) headers.origin = init.origin ?? BASE;
  if (init.cookie) headers.cookie = init.cookie;
  if (init.body !== undefined) headers["content-type"] = "application/json";
  return new NextRequest(`${BASE}${path}`, {
    method: init.method ?? (init.body === undefined ? "GET" : "POST"),
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
}

/** `name=value` from a response's Set-Cookie. */
function cookieOf(response: Response): string {
  const header = response.headers.get("set-cookie") ?? "";
  return header.split(";")[0]!;
}

const params = <T>(value: T) => ({ params: Promise.resolve(value) });

let n = 0;
async function newAccount(password = "lantern-otter-violet") {
  const email = `learner${++n}@example.com`;
  const response = await signup(
    request("/api/auth/signup", { body: { email, password, displayName: `Learner ${n}` } }),
  );
  expect(response.status).toBe(201);
  return { email, password, cookie: cookieOf(response), body: await response.json() };
}

describe("sign up, log in, log out", () => {
  it("creates an account with a secure session cookie", async () => {
    const response = await signup(
      request("/api/auth/signup", {
        body: { email: "New@Example.com", password: "lantern-otter-violet", displayName: "New" },
      }),
    );
    expect(response.status).toBe(201);
    const setCookie = response.headers.get("set-cookie")!;
    expect(setCookie).toMatch(/^hoist_session=[A-Za-z0-9_-]{43};/);
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=lax/i);
    expect(setCookie).toMatch(/Path=\//);
    const body = await response.json();
    expect(body.user).toMatchObject({ email: "new@example.com", displayName: "New", plan: "free" });
    expect(JSON.stringify(body)).not.toContain("argon2");
    const me = await session(request("/api/auth/session", { cookie: cookieOf(response) }));
    expect((await me.json()).user.email).toBe("new@example.com");
  });

  it("returns typed errors for bad input, weak passwords and taken emails", async () => {
    const bad = await signup(
      request("/api/auth/signup", { body: { email: "x", password: "", displayName: "" } }),
    );
    expect(bad.status).toBe(400);
    const badBody = await bad.json();
    expect(badBody.error.code).toBe("validation");
    expect(Object.keys(badBody.error.fields).sort()).toEqual(["displayName", "email", "password"]);
    const weak = await signup(
      request("/api/auth/signup", {
        body: { email: "w@example.com", password: "password123", displayName: "W" },
      }),
    );
    expect(weak.status).toBe(400);
    expect((await weak.json()).error).toMatchObject({
      code: "weak_password",
      fields: { password: expect.stringMatching(/common/) },
    });
    const short = await signup(
      request("/api/auth/signup", {
        body: { email: "w@example.com", password: "abc", displayName: "W" },
      }),
    );
    expect((await short.json()).error.fields.password).toMatch(/10 characters/);
    const { email } = await newAccount();
    const taken = await signup(
      request("/api/auth/signup", {
        body: { email, password: "lantern-otter-violet", displayName: "Again" },
      }),
    );
    expect(taken.status).toBe(409);
    expect((await taken.json()).error.code).toBe("email_taken");
    currentIp = "203.0.113.50"; // five sign-ups per IP: use a fresh bucket
    const notJson = await signup(
      new NextRequest(`${BASE}/api/auth/signup`, {
        method: "POST",
        headers: { origin: BASE, host: "localhost:3000", "x-forwarded-for": currentIp },
        body: "{",
      }),
    );
    expect((await notJson.json()).error.code).toBe("bad_request");
    const huge = await signup(
      request("/api/auth/signup", {
        body: { email: "h@example.com", password: "x".repeat(20_000), displayName: "H" },
      }),
    );
    expect(huge.status).toBe(413);
  });

  it("logs in with the right password only, then logs out", async () => {
    const { email, password } = await newAccount();
    const wrong = await login(
      request("/api/auth/login", { body: { email, password: "not-the-password" } }),
    );
    expect(wrong.status).toBe(401);
    expect((await wrong.json()).error.code).toBe("invalid_credentials");
    const unknown = await login(
      request("/api/auth/login", { body: { email: "ghost@example.com", password } }),
    );
    expect((await unknown.json()).error.message).toBe(
      (
        await (
          await login(request("/api/auth/login", { body: { email, password: "nope-nope-nope" } }))
        ).json()
      ).error.message,
    );
    const ok = await login(
      request("/api/auth/login", { body: { email: email.toUpperCase(), password } }),
    );
    expect(ok.status).toBe(200);
    const cookie = cookieOf(ok);
    const out = await logout(request("/api/auth/logout", { body: {}, cookie }));
    expect(out.headers.get("set-cookie")).toMatch(/hoist_session=;/);
    expect(
      (await (await session(request("/api/auth/session", { cookie }))).json()).user,
    ).toBeNull();
    expect((await (await session(request("/api/auth/session"))).json()).user).toBeNull();
  });
});

describe("CSRF and rate limits", () => {
  it("rejects mutations from another origin or without an Origin header", async () => {
    for (const origin of ["https://evil.example", null]) {
      const response = await login(
        request("/api/auth/login", { body: { email: "a@example.com", password: "x" }, origin }),
      );
      expect(response.status).toBe(403);
      expect((await response.json()).error.code).toBe("forbidden_origin");
    }
    const { cookie } = await newAccount();
    const sync = await postSync(
      request("/api/progress/sync", { body: {}, cookie, origin: "https://evil.example" }),
    );
    expect(sync.status).toBe(403);
    const put = await putCode(
      request("/api/code/snippet/a", {
        method: "PUT",
        body: { files: {} },
        cookie,
        origin: "http://localhost:3001",
      }),
      params({ scope: "snippet", id: "a" }),
    );
    expect(put.status).toBe(403);
  });

  it("answers 429 with Retry-After after too many attempts from one IP", async () => {
    const statuses: number[] = [];
    let last: Response | undefined;
    for (let i = 0; i < 12; i++) {
      last = await login(
        request("/api/auth/login", {
          body: { email: "nobody@example.com", password: "whatever-123" },
        }),
      );
      statuses.push(last.status);
    }
    expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(statuses.slice(10)).toEqual([429, 429]);
    expect(Number(last!.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await last!.json()).error.code).toBe("rate_limited");
    // Another IP is not affected for another email; the per-email bucket for this one is empty
    // too (10 attempts per email), so rotating the address does not buy more guesses at it.
    currentIp = "203.0.113.99";
    const attempt = (email: string) =>
      login(request("/api/auth/login", { body: { email, password: "whatever-123" } }));
    expect((await attempt("somebody-else@example.com")).status).toBe(401);
    expect((await attempt("nobody@example.com")).status).toBe(429);
  });
});

describe("password change and reset", () => {
  it("changes the password, ends other sessions and keeps this device signed in", async () => {
    const { email, password, cookie: first } = await newAccount();
    const second = cookieOf(await login(request("/api/auth/login", { body: { email, password } })));
    const wrong = await changePassword(
      request("/api/auth/password", {
        body: { currentPassword: "nope-nope-nope", newPassword: "violet-lantern-otter" },
        cookie: first,
      }),
    );
    expect((await wrong.json()).error.fields.currentPassword).toBeTruthy();
    const weak = await changePassword(
      request("/api/auth/password", {
        body: { currentPassword: password, newPassword: "qwertyuiop" },
        cookie: first,
      }),
    );
    expect((await weak.json()).error.code).toBe("weak_password");
    const changed = await changePassword(
      request("/api/auth/password", {
        body: { currentPassword: password, newPassword: "violet-lantern-otter" },
        cookie: first,
      }),
    );
    expect(changed.status).toBe(200);
    const fresh = cookieOf(changed);
    for (const old of [first, second]) {
      expect(
        (await (await session(request("/api/auth/session", { cookie: old }))).json()).user,
      ).toBeNull();
    }
    expect(
      (await (await session(request("/api/auth/session", { cookie: fresh }))).json()).user.email,
    ).toBe(email);
    const anon = await changePassword(
      request("/api/auth/password", { body: { currentPassword: "a", newPassword: "b" } }),
    );
    expect(anon.status).toBe(401);
  });

  it("emails a single-use reset link without revealing whether the account exists", async () => {
    const { email, cookie } = await newAccount();
    const unknown = await resetRequest(
      request("/api/auth/reset-request", { body: { email: "ghost@example.com" } }),
    );
    const known = await resetRequest(request("/api/auth/reset-request", { body: { email } }));
    expect(unknown.status).toBe(200);
    expect(known.status).toBe(200);
    expect(await unknown.json()).toEqual(await known.json());
    const mail = await outbox(
      new NextRequest(`${BASE}/api/dev/outbox?to=${encodeURIComponent(email)}`),
    );
    const { text } = await mail.json();
    const link = /http:\/\/localhost:3000\/login\/reset\?token=([A-Za-z0-9_-]+)/.exec(text);
    expect(link).not.toBeNull();
    expect(
      (await outbox(new NextRequest(`${BASE}/api/dev/outbox?to=ghost@example.com`))).status,
    ).toBe(404);
    const token = link![1]!;
    const weak = await resetConfirm(
      request("/api/auth/reset-confirm", { body: { token, password: "short" } }),
    );
    expect((await weak.json()).error.code).toBe("weak_password");
    const done = await resetConfirm(
      request("/api/auth/reset-confirm", { body: { token, password: "fresh-lantern-otter" } }),
    );
    expect(done.status).toBe(200);
    const again = await resetConfirm(
      request("/api/auth/reset-confirm", { body: { token, password: "other-lantern-otter" } }),
    );
    expect((await again.json()).error.code).toBe("invalid_token");
    expect(
      (await (await session(request("/api/auth/session", { cookie }))).json()).user,
    ).toBeNull();
    expect(
      (
        await login(
          request("/api/auth/login", { body: { email, password: "fresh-lantern-otter" } }),
        )
      ).status,
    ).toBe(200);
  });
});

describe("account", () => {
  it("renames, and deletes everything only with the password", async () => {
    const { cookie, password, email, body } = await newAccount();
    const renamed = await patchAccount(
      request("/api/account", { method: "PATCH", body: { displayName: "Grace" }, cookie }),
    );
    expect((await renamed.json()).user.displayName).toBe("Grace");
    await postSync(
      request("/api/progress/sync", {
        cookie,
        body: {
          events: [
            {
              id: "1",
              type: "completion",
              completion: {
                itemType: "task",
                itemId: "p/t",
                xp: 10,
                solutionRevealed: false,
                completedAt: Date.now(),
              },
            },
          ],
        },
      }),
    );
    const wrong = await deleteAccount(
      request("/api/account", { method: "DELETE", body: { password: "nope-nope-nope" }, cookie }),
    );
    expect(wrong.status).toBe(400);
    const deleted = await deleteAccount(
      request("/api/account", { method: "DELETE", body: { password }, cookie }),
    );
    expect(deleted.status).toBe(200);
    expect(deleted.headers.get("set-cookie")).toMatch(/hoist_session=;/);
    expect((await getProgress(request("/api/progress", { cookie }))).status).toBe(401);
    expect((await login(request("/api/auth/login", { body: { email, password } }))).status).toBe(
      401,
    );
    expect(
      getDb()
        .select()
        .from(users)
        .all()
        .some((u) => u.id === body.user.id),
    ).toBe(false);
    expect(
      (await patchAccount(request("/api/account", { method: "PATCH", body: { displayName: "X" } })))
        .status,
    ).toBe(401);
  });
});

describe("progress, code and certificates", () => {
  it("401s every user route when logged out", async () => {
    expect((await getProgress(request("/api/progress"))).status).toBe(401);
    expect((await postSync(request("/api/progress/sync", { body: {} }))).status).toBe(401);
    expect(
      (await getCode(request("/api/code/project/x"), params({ scope: "project", id: "x" }))).status,
    ).toBe(401);
    const unauth = await putCode(
      request("/api/code/project/x", { method: "PUT", body: { files: {} } }),
      params({ scope: "project", id: "x" }),
    );
    expect(unauth.status).toBe(401);
    expect((await (await getProgress(request("/api/progress"))).json()).error.code).toBe(
      "unauthorized",
    );
  });

  it("syncs a guest snapshot and returns it from GET /api/progress", async () => {
    const { cookie } = await newAccount();
    const snapshot = {
      localUserId: "device",
      completions: [
        {
          itemType: "lesson",
          itemId: "first-steps/printing",
          xp: 50,
          solutionRevealed: false,
          completedAt: Date.now(),
        },
      ],
      savedCode: [],
      activity: [],
      reveals: [],
      reviewCards: [],
      achievements: [],
    };
    const synced = await postSync(request("/api/progress/sync", { cookie, body: { snapshot } }));
    expect(synced.status).toBe(200);
    const result = await synced.json();
    expect(result.data.completions).toHaveLength(1);
    expect(result.earned.map((a: { achievementId: string }) => a.achievementId)).toContain(
      "first-lesson",
    );
    const progress = await (await getProgress(request("/api/progress", { cookie }))).json();
    expect(progress.data.completions[0].itemId).toBe("first-steps/printing");
    expect(progress.certificates).toEqual([]);
    const invalid = await postSync(
      request("/api/progress/sync", { cookie, body: { events: [{ id: "x", type: "nope" }] } }),
    );
    expect(invalid.status).toBe(400);
  });

  it("saves, reads and deletes code per scope", async () => {
    const { cookie } = await newAccount();
    const id = encodeURIComponent("first-steps/printing/hello");
    const ctx = params({ scope: "exercise", id });
    expect((await getCode(request(`/api/code/exercise/${id}`, { cookie }), ctx)).status).toBe(404);
    const put = await putCode(
      request(`/api/code/exercise/${id}`, {
        method: "PUT",
        body: { files: { "main.js": "x" } },
        cookie,
      }),
      ctx,
    );
    expect(put.status).toBe(200);
    const got = await (await getCode(request(`/api/code/exercise/${id}`, { cookie }), ctx)).json();
    expect(got).toMatchObject({
      scope: "exercise",
      scopeId: "first-steps/printing/hello",
      files: { "main.js": "x" },
    });
    expect(
      (await getCode(request("/api/code/nope/x", { cookie }), params({ scope: "nope", id: "x" })))
        .status,
    ).toBe(404);
    expect(
      (
        await getCode(
          request("/api/code/project/%E0%A4%A", { cookie }),
          params({ scope: "project", id: "%E0%A4%A" }),
        )
      ).status,
    ).toBe(404);
    const removed = await deleteCode(
      request(`/api/code/exercise/${id}`, { method: "DELETE", cookie }),
      ctx,
    );
    expect(removed.status).toBe(200);
    expect((await getCode(request(`/api/code/exercise/${id}`, { cookie }), ctx)).status).toBe(404);
  });

  it("serves certificates publicly by id", async () => {
    const { body } = await newAccount();
    getDb()
      .insert(certificates)
      .values({
        id: "abcdefgh23",
        userId: body.user.id,
        track: "first-steps",
        issuedAt: new Date(5),
      })
      .run();
    const found = await getCertificate(
      request("/api/certificates/abcdefgh23"),
      params({ id: "abcdefgh23" }),
    );
    expect(await found.json()).toMatchObject({
      id: "abcdefgh23",
      displayName: body.user.displayName,
      issuedAt: 5,
    });
    expect(
      (await getCertificate(request("/api/certificates/zzzzzzzzzz"), params({ id: "zzzzzzzzzz" })))
        .status,
    ).toBe(404);
  });
});
