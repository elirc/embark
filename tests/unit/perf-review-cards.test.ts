// @vitest-environment node
/**
 * Milestone 12: /review loads card content on demand (`loadReviewCards` in app/review/actions.ts)
 * instead of server-rendering every card, and filters Pro lessons' cards by entitlement while
 * billing is on (SPEC 5.17), so a locked lesson's prompts never reach the browser.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const access = vi.hoisted(() => ({
  billing: false,
  user: null as { plan: "free" | "pro" } | null,
  userLookups: 0,
}));

vi.mock("@/lib/access/server", () => ({
  billingEnabled: async () => access.billing,
  currentUser: async () => {
    access.userLookups++;
    return access.user;
  },
}));

const lesson = (track: string, slug: string, tier: "free" | "pro") => ({
  track,
  slug,
  title: `${slug} title`,
  access: tier,
  quiz: [{ id: "q1", prompt: `Quiz prompt of ${slug}`, kind: "single", options: [], answer: 0 }],
  sections: [
    { kind: "prose" },
    {
      kind: "exercise",
      exercise: { type: "predict", id: "p1", prompt: `Predict prompt of ${slug}` },
    },
  ],
});

vi.mock("@/lib/content/loader", () => ({
  getContent: () => ({
    lessons: [lesson("basics", "free-one", "free"), lesson("advanced", "pro-one", "pro")],
  }),
  getTerm: () => undefined,
}));

const { loadReviewCards } = await import("@/app/review/actions");

const FREE = ["basics/free-one/q1", "basics/free-one/p1"];
const PRO = ["advanced/pro-one/q1", "advanced/pro-one/p1"];

beforeEach(() => {
  access.billing = false;
  access.user = null;
  access.userLookups = 0;
});

describe("loadReviewCards", () => {
  it("returns only the requested cards, quiz and predict, with their lesson ids", async () => {
    const cards = await loadReviewCards(["basics/free-one/q1", "advanced/pro-one/p1"]);
    expect(Object.keys(cards).sort()).toEqual(["advanced/pro-one/p1", "basics/free-one/q1"]);
    expect(cards["basics/free-one/q1"]).toMatchObject({
      kind: "quiz",
      lessonId: "basics/free-one",
    });
    expect(cards["advanced/pro-one/p1"]).toMatchObject({
      kind: "predict",
      lessonId: "advanced/pro-one",
    });
  });

  it("leaves out unknown and malformed ids, refuses oversized requests", async () => {
    const cards = await loadReviewCards([
      "basics/free-one/gone",
      "basics/missing/q1",
      "../../etc/passwd",
      "basics/free-one/q1",
    ]);
    expect(Object.keys(cards)).toEqual(["basics/free-one/q1"]);
    await expect(loadReviewCards(Array.from({ length: 61 }, () => FREE[0]!))).rejects.toThrow(
      /up to 60/,
    );
  });

  it("serves every card while billing is off, without reading the session", async () => {
    const cards = await loadReviewCards([...FREE, ...PRO]);
    expect(Object.keys(cards)).toHaveLength(4);
    expect(access.userLookups).toBe(0);
  });

  it("with billing on, withholds Pro lessons' cards from guests and free accounts", async () => {
    access.billing = true;
    expect(Object.keys(await loadReviewCards([...FREE, ...PRO])).sort()).toEqual(FREE.sort());
    access.user = { plan: "free" };
    expect(Object.keys(await loadReviewCards([...FREE, ...PRO])).sort()).toEqual(FREE.sort());
  });

  it("with billing on, serves Pro lessons' cards to a Pro account", async () => {
    access.billing = true;
    access.user = { plan: "pro" };
    expect(Object.keys(await loadReviewCards([...FREE, ...PRO]))).toHaveLength(4);
  });

  it("does not read the session when no requested card is from a Pro lesson", async () => {
    access.billing = true;
    expect(Object.keys(await loadReviewCards(FREE))).toHaveLength(2);
    expect(access.userLookups).toBe(0);
  });
});
