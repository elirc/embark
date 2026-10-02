// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  filterChallenges,
  filterOptions,
  filterParams,
  matchesQuery,
  parseFilterParams,
  plainText,
  sortChallenges,
  toSummary,
  type ChallengeStatus,
  type ChallengeSummary,
} from "@/lib/challenges/filters";
import type { Challenge } from "@/lib/content/schemas";

function summary(partial: Partial<ChallengeSummary> & { id: string }): ChallengeSummary {
  return {
    title: partial.id,
    track: "first-steps",
    trackTitle: "First steps",
    trackOrder: 1,
    difficulty: "easy",
    concepts: [],
    access: "free",
    blurb: "",
    ...partial,
  };
}

const LIST: ChallengeSummary[] = [
  summary({
    id: "shout",
    title: "Shout it",
    concepts: ["strings", "string-methods"],
    blurb: "Capital letters and an exclamation mark.",
  }),
  summary({
    id: "rectangle-area",
    title: "Rectangle area",
    concepts: ["numbers"],
    blurb: "Width times height.",
  }),
  summary({
    id: "make-slug",
    title: "Make a slug",
    difficulty: "medium",
    concepts: ["strings", "template-literals"],
  }),
  summary({
    id: "tip-and-total",
    title: "Tip and total",
    difficulty: "hard",
    concepts: ["numbers", "template-literals"],
  }),
  summary({
    id: "loop-sum",
    title: "Sum with a loop",
    track: "loops",
    trackTitle: "Loops",
    trackOrder: 3,
    concepts: ["loops"],
  }),
];

const STATUS: Record<string, ChallengeStatus> = { shout: "solved", "make-slug": "in-progress" };
const statusOf = (id: string) => STATUS[id] ?? "not-started";
const ids = (list: ChallengeSummary[]) => list.map((c) => c.id);

describe("challenge filters", () => {
  it("filters by track, concept, difficulty and status, together", () => {
    expect(ids(filterChallenges(LIST, { track: "loops" }))).toEqual(["loop-sum"]);
    expect(ids(filterChallenges(LIST, { concept: "template-literals" }))).toEqual([
      "make-slug",
      "tip-and-total",
    ]);
    expect(ids(filterChallenges(LIST, { difficulty: "hard" }))).toEqual(["tip-and-total"]);
    expect(ids(filterChallenges(LIST, { status: "solved" }, statusOf))).toEqual(["shout"]);
    expect(ids(filterChallenges(LIST, { status: "in-progress" }, statusOf))).toEqual(["make-slug"]);
    expect(ids(filterChallenges(LIST, { status: "not-started" }, statusOf))).toEqual([
      "rectangle-area",
      "tip-and-total",
      "loop-sum",
    ]);
    expect(
      ids(filterChallenges(LIST, { track: "first-steps", concept: "strings", difficulty: "easy" })),
    ).toEqual(["shout"]);
    expect(filterChallenges(LIST, {})).toHaveLength(LIST.length);
  });

  it("searches titles, ids, concepts and blurbs, every word, ignoring case and hyphens", () => {
    expect(ids(filterChallenges(LIST, { query: "SHOUT" }))).toEqual(["shout"]);
    expect(ids(filterChallenges(LIST, { query: "template literals" }))).toEqual([
      "make-slug",
      "tip-and-total",
    ]);
    expect(ids(filterChallenges(LIST, { query: "width height" }))).toEqual(["rectangle-area"]);
    expect(ids(filterChallenges(LIST, { query: "width banana" }))).toEqual([]);
    expect(matchesQuery(LIST[0]!, "   ")).toBe(true);
  });

  it("round-trips filters through the URL query and ignores unknown values", () => {
    const filters = {
      track: "loops",
      concept: "loops",
      difficulty: "easy",
      status: "solved",
      query: "sum",
    } as const;
    expect(parseFilterParams(filterParams(filters))).toEqual(filters);
    expect(
      parseFilterParams(new URLSearchParams("difficulty=extreme&status=maybe&track=x")),
    ).toEqual({ track: "x" });
  });

  it("offers tracks in skill-map order and concepts alphabetically", () => {
    const options = filterOptions(LIST);
    expect(options.tracks.map((t) => t.slug)).toEqual(["first-steps", "loops"]);
    expect(options.concepts).toEqual([
      "loops",
      "numbers",
      "string-methods",
      "strings",
      "template-literals",
    ]);
  });

  it("sorts by track, then difficulty, then title", () => {
    expect(ids(sortChallenges([...LIST].reverse()))).toEqual([
      "rectangle-area",
      "shout",
      "make-slug",
      "tip-and-total",
      "loop-sum",
    ]);
  });

  it("summarises a challenge without its tests or solution", () => {
    const challenge = {
      id: "shout",
      track: "first-steps",
      title: "Shout it",
      difficulty: "easy",
      access: "free",
      concepts: ["strings"],
      statement:
        'Finish `shout(words)`.\n\n| Call | Returns |\n| --- | --- |\n| `shout("hi")` | `"HI!"` |',
      functionName: "shout",
      starter: "",
      visibleTests: [],
      hiddenTests: [],
      solution: "secret",
      explanation: "x",
      alternative: { code: "", note: "" },
    } as unknown as Challenge;
    const s = toSummary(challenge, { title: "First steps", order: 1 });
    expect(s).toEqual({
      id: "shout",
      title: "Shout it",
      track: "first-steps",
      trackTitle: "First steps",
      trackOrder: 1,
      difficulty: "easy",
      concepts: ["strings"],
      access: "free",
      blurb: 'Finish shout(words) . Call Returns shout("hi") "HI!"',
    });
    expect(JSON.stringify(s)).not.toContain("secret");
  });

  it("turns Markdown into plain text", () => {
    expect(plainText("A [link](/x) and **bold** `code`.\n\n```js\nhidden();\n```")).toBe(
      "A link and bold code .",
    );
  });
});
