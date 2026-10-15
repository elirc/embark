// @vitest-environment node
/**
 * Milestone 11: `GET /api/certificates` (the dashboard card's list) and the issue date format.
 * Issuance itself is covered in sync-server.test.ts and the public route in auth-routes.test.ts.
 */
import { describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.HOIST_DB_PATH = ":memory:";
});

// The real index loads the whole content tree (slow, and changing while tracks are written).
vi.mock("@/lib/progress/server-index", () => ({
  getContentIndex: () => ({
    tracks: [{ slug: "first-steps", title: "First steps", order: 1, lessons: [], projects: [] }],
    challenges: {},
  }),
}));

import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { GET as listMine } from "@/app/api/certificates/route";
import { formatIssueDate } from "@/components/certificates/format";
import { createSession } from "@/lib/auth/accounts";
import { SESSION_COOKIE } from "@/lib/auth/api";
import { getDb } from "@/lib/db/client";
import { certificates, users } from "@/lib/db/schema";

function get(cookie?: string) {
  return listMine(
    new NextRequest("http://localhost:3000/api/certificates", {
      headers: { host: "localhost:3000", ...(cookie ? { cookie } : {}) },
    }),
  );
}

function newUser(name: string) {
  const db = getDb();
  const id = randomUUID();
  db.insert(users)
    .values({ id, email: `${id}@example.com`, passwordHash: "x", displayName: name })
    .run();
  return { id, cookie: `${SESSION_COOKIE}=${createSession(db, id).token}` };
}

describe("GET /api/certificates", () => {
  it("is for signed-in learners only", async () => {
    expect((await get()).status).toBe(401);
    expect((await get(`${SESSION_COOKIE}=${"x".repeat(43)}`)).status).toBe(401);
  });

  it("lists only the learner's own certificates, newest first, with track titles", async () => {
    const db = getDb();
    const ada = newUser("Ada");
    const other = newUser("Other");
    db.insert(certificates)
      .values([
        { id: "aaaaaaaaaa", userId: ada.id, track: "first-steps", issuedAt: new Date(1_000) },
        { id: "bbbbbbbbbb", userId: ada.id, track: "no-such-track", issuedAt: new Date(5_000) },
        { id: "cccccccccc", userId: other.id, track: "first-steps", issuedAt: new Date(2_000) },
      ])
      .run();
    const response = await get(ada.cookie);
    expect(response.status).toBe(200);
    const { certificates: rows } = await response.json();
    expect(rows.map((r: { id: string }) => r.id)).toEqual(["bbbbbbbbbb", "aaaaaaaaaa"]);
    expect(rows[1]).toEqual({
      id: "aaaaaaaaaa",
      track: "first-steps",
      trackTitle: "First steps",
      issuedAt: 1_000,
    });
    // An unknown track falls back to its slug.
    expect(rows[0].trackTitle).toBe("no-such-track");
    const empty = await get(newUser("New").cookie);
    expect((await empty.json()).certificates).toEqual([]);
  });
});

describe("formatIssueDate", () => {
  it("prints the UTC calendar date", () => {
    expect(formatIssueDate(Date.UTC(2026, 9, 2, 23, 59))).toBe("2 October 2026");
    expect(formatIssueDate(Date.UTC(2024, 1, 29))).toBe("29 February 2024");
  });
});
