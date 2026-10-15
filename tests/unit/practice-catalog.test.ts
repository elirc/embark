// @vitest-environment node
import { deepStrictEqual } from "node:assert/strict";
import { createContext, Script } from "node:vm";
import { describe, expect, it } from "vitest";
import { ChallengeSchema } from "@/lib/content/schemas";
import {
  getPracticeChallenge,
  PRACTICE_COUNT,
  PRACTICE_FAMILIES,
  VARIANTS_PER_FAMILY,
  practiceId,
  dailyPracticeId,
  nextPracticeId,
  parsePracticeId,
  surprisePracticeId,
} from "@/lib/practice/catalog";
import { filterPracticeFamilies } from "@/lib/practice/metadata";
import type { PracticeChallenge } from "@/lib/practice/types";

/** Only repository-authored reference source is evaluated here, never learner input. */
const authoredContext = createContext({});
// Only bounded, repository-authored snippets run here. Leave headroom for OS scheduling
// and paging on development machines; this does not change the learner sandbox timeout.
const AUTHORED_CODE_TIMEOUT_MS = 10_000;
// A family executes 180 authored snippets plus schema and full-output assertions.
const FAMILY_TEST_TIMEOUT_MS = 60_000;

type AuthoredResults = [unknown[], unknown[], unknown[]];

function runAuthoredFamily(challenges: PracticeChallenge[]): AuthoredResults[] {
  authoredContext.inputBatches = challenges.map((challenge) => {
    const testCases = [...challenge.visibleTests, ...challenge.hiddenTests];
    return JSON.stringify(testCases.map((test) => test.args));
  });
  // One watchdog per family. Every variant and implementation has its own
  // function scope, and every implementation parses fresh inputs so mutations cannot leak.
  const variants = challenges.map((challenge, index) => {
    const implementations = [
      challenge.solution,
      challenge.alternative.code,
      challenge.wrongSolution,
    ];
    const runs = implementations.map(
      (code) =>
        `(() => { ${code}\nreturn JSON.parse(serializedInputs).map(args => solve(...args)); })()`,
    );
    return `(() => { const serializedInputs = inputBatches[${index}]; return [${runs.join(",")}]; })()`;
  });
  const script = new Script(`JSON.stringify([${variants.join(",")}])`);
  return JSON.parse(
    script.runInContext(authoredContext, { timeout: AUTHORED_CODE_TIMEOUT_MS }) as string,
  ) as AuthoredResults[];
}

describe("generated practice catalog", () => {
  it("provides 18,000 unique stable IDs across 300 authored families", () => {
    expect(PRACTICE_FAMILIES).toHaveLength(300);
    expect(PRACTICE_COUNT).toBe(18000);
    const ids = PRACTICE_FAMILIES.flatMap((family) =>
      Array.from({ length: VARIANTS_PER_FAMILY }, (_, index) => practiceId(family.id, index + 1)),
    );
    expect(new Set(ids).size).toBe(PRACTICE_COUNT);
    for (const id of ids) expect(parsePracticeId(id)).toBeDefined();
  });

  for (const family of PRACTICE_FAMILIES) {
    it(
      `${family.id}: all 60 variants have valid schemas, correct solutions, edge cases, and a rejected wrong answer`,
      () => {
        const requirements = new Set<string>();
        const cases = new Set<string>();
        const challenges = Array.from({ length: VARIANTS_PER_FAMILY }, (_, index) =>
          getPracticeChallenge(practiceId(family.id, index + 1))!,
        );
        const results = runAuthoredFamily(challenges);
        expect(results, family.id).toHaveLength(VARIANTS_PER_FAMILY);
        for (let variant = 1; variant <= VARIANTS_PER_FAMILY; variant++) {
          const id = practiceId(family.id, variant);
          const challenge = challenges[variant - 1]!;
          expect(challenge, id).toEqual(getPracticeChallenge(id));
          // The server sends practice challenges as JSON text to preserve own keys
          // such as __proto__ across the React server/client boundary.
          deepStrictEqual(JSON.parse(JSON.stringify(challenge)), challenge, `${id} JSON transport`);
          expect(ChallengeSchema.safeParse(challenge).success, id).toBe(true);
          expect(challenge.visibleTests.length, id).toBeGreaterThanOrEqual(2);
          expect(challenge.hiddenTests.length, id).toBeGreaterThanOrEqual(3);
          expect(
            challenge.hiddenTests.every((test) => !!test.label),
            id,
          ).toBe(true);
          const expected = [...challenge.visibleTests, ...challenge.hiddenTests].map(
            (test) => test.expected,
          );
          const [reference, alternative, wrong] = results[variant - 1]!;
          expect(reference, `${id} reference`).toEqual(expected);
          expect(alternative, `${id} alternative`).toEqual(expected);
          expect(wrong, `${id} wrong answer must fail`).not.toEqual(expected);
          requirements.add(challenge.statement);
          cases.add(JSON.stringify([...challenge.visibleTests, ...challenge.hiddenTests]));
        }
        // Variants change both the requirements and the actual test contract, not just the title.
        expect(requirements.size).toBe(VARIANTS_PER_FAMILY);
        expect(cases.size).toBe(VARIANTS_PER_FAMILY);
      },
      FAMILY_TEST_TIMEOUT_MS,
    );
  }

  it("changes executable behavior between first and last variants of every new family", () => {
    for (const family of PRACTICE_FAMILIES.slice(150)) {
      const first = getPracticeChallenge(practiceId(family.id, 1))!;
      const last = getPracticeChallenge(practiceId(family.id, 60))!;
      const probes = [first, last].flatMap((challenge) =>
        [...challenge.visibleTests, ...challenge.hiddenTests].map((test) => test.args),
      );
      authoredContext.sharedArgs = JSON.stringify(probes);
      const run = (code: string) =>
        `(() => { ${code}\nreturn JSON.parse(sharedArgs).map(args => solve(...args)); })()`;
      const script = new Script(`JSON.stringify([${run(first.solution)},${run(last.solution)}])`);
      const [firstResults, lastResults] = JSON.parse(
        script.runInContext(authoredContext, { timeout: AUTHORED_CODE_TIMEOUT_MS }) as string,
      ) as [unknown[], unknown[]];
      expect(firstResults, family.id).not.toEqual(lastResults);
    }
  }, 60_000);

  it("rejects malformed, missing, inherited, and out-of-range identifiers", () => {
    for (const id of [
      "",
      "constructor",
      "__proto__",
      "practice-constructor-001",
      "practice-affine-map-0",
      "practice-affine-map-000",
      "practice-affine-map-061",
      "practice-affine-map-01",
      "practice-affine-map-001-extra",
      "practice-AFFINE-map-001",
      "../practice-affine-map-001",
    ]) {
      expect(getPracticeChallenge(id), id).toBeUndefined();
      expect(nextPracticeId(id), id).toBeUndefined();
    }
    expect(() => practiceId("missing", 1)).toThrow(RangeError);
    expect(() => practiceId("affine-map", 1.5)).toThrow(RangeError);
  });

  it("generates fresh test input objects and advances within the same family", () => {
    const id = practiceId("affine-map", 1);
    const first = getPracticeChallenge(id)!;
    (first.visibleTests[0]!.args[0] as number[]).push(999);
    expect(getPracticeChallenge(id)!.visibleTests[0]!.args[0]).toEqual([1, 4, -2]);
    expect(nextPracticeId(id)).toBe(practiceId("affine-map", 2));
    expect(nextPracticeId(practiceId("affine-map", 60))).toBe(id);
  });

  it("chooses a deterministic daily variant and validates real calendar dates", () => {
    expect(dailyPracticeId("2026-10-02")).toBe(dailyPracticeId("2026-10-02"));
    expect(getPracticeChallenge(dailyPracticeId("2024-02-29"))).toBeDefined();
    const picks = new Set(
      Array.from({ length: 28 }, (_, day) =>
        dailyPracticeId(`2026-02-${String(day + 1).padStart(2, "0")}`),
      ),
    );
    expect(picks.size).toBeGreaterThan(20);
    for (const day of [
      "2026-02-29",
      "2026-04-31",
      "2026-13-01",
      "10/2/2026",
      "2026-1-01",
      "invalid",
    ])
      expect(() => dailyPracticeId(day)).toThrow(RangeError);
  });

  it("combines difficulty, family, and multiword search filters", () => {
    expect(filterPracticeFamilies({})).toHaveLength(300);
    expect(
      filterPracticeFamilies({ difficulty: "hard" }).every(
        (family) => family.difficulty === "hard",
      ),
    ).toBe(true);
    expect(filterPracticeFamilies({ query: "binary search" }).map((family) => family.id)).toEqual([
      "lower-bound",
    ]);
    expect(filterPracticeFamilies({ family: "chunks", difficulty: "easy" })).toEqual([]);
    expect(filterPracticeFamilies({ query: "no-such-concept" })).toEqual([]);
  });

  it("chooses a stable surprise variant within the current family filter", () => {
    const filtered = filterPracticeFamilies({ difficulty: "hard", query: "sorting" });
    const id = surprisePracticeId(filtered, "2026-10-03");
    expect(id).toBe(surprisePracticeId(filtered, "2026-10-03"));
    expect(filtered.some((family) => family.id === parsePracticeId(id!)?.family.id)).toBe(true);
    expect(surprisePracticeId([], "2026-10-03")).toBeUndefined();
    expect(
      parsePracticeId(
        surprisePracticeId(filterPracticeFamilies({ family: "join-orders" }), "2026-10-03")!,
      )?.family.id,
    ).toBe("join-orders");
  });
});
