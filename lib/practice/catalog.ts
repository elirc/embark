import { arrayFamilies } from "./array-families";
import { moreArrayFamilies } from "./more-array-families";
import { moreRecordFamilies } from "./more-record-families";
import { moreTextFamilies } from "./more-text-families";
import { recordFamilies } from "./record-families";
import { textFamilies } from "./text-families";
import { expandedFamilyBuilders } from "./expanded-families";
import { wave4FamilyBuilders } from "./wave4-families";
import { parsePracticeId, practiceId } from "./selection";
import type { PracticeChallenge } from "./types";

export { PRACTICE_COUNT, PRACTICE_FAMILIES, VARIANTS_PER_FAMILY } from "./metadata";
export {
  dailyPracticeId,
  nextPracticeId,
  parsePracticeId,
  practiceId,
  surprisePracticeId,
} from "./selection";
export type { PracticeChallenge } from "./types";

const builders = {
  ...arrayFamilies,
  ...textFamilies,
  ...recordFamilies,
  ...moreArrayFamilies,
  ...moreTextFamilies,
  ...moreRecordFamilies,
  ...expandedFamilyBuilders,
  ...wave4FamilyBuilders,
};

/** Pure and lazy: build only the requested variant; never evaluate generated source here. */
export function getPracticeChallenge(id: string): PracticeChallenge | undefined {
  const parsed = parsePracticeId(id);
  if (!parsed) return undefined;
  const { family, variant } = parsed;
  const build = builders[family.id];
  if (!build) return undefined;
  const spec = build(variant);
  const wrap = (body: string) => `function solve(${spec.parameter}) {\n  ${body}\n}\n`;
  return {
    id: practiceId(family.id, variant),
    title: `${family.title} · variant ${variant}`,
    track: "practice",
    access: "free",
    difficulty: family.difficulty,
    concepts: [...family.concepts],
    functionName: "solve",
    statement: spec.statement,
    starter: wrap("// Write your solution here.\n  return null;"),
    solution: wrap(spec.body),
    explanation: spec.explanation,
    alternative: {
      code: wrap(spec.alternative),
      note: "Compare the two approaches: which is easier to explain, and which does less work? Both return the same results for this exercise.",
    },
    visibleTests: spec.tests.slice(0, 2),
    hiddenTests: spec.tests.slice(2),
    family,
    variant,
    hints: [
      spec.hint,
      "Trace the first example by hand, then check the empty input and the exact boundary described in the statement.",
      `Your function should return a value, not just print it. This exercise checks ${spec.tests.length} examples and edge cases. You can study the reference approach below if you get stuck.`,
    ],
    wrongSolution: wrap(spec.wrong),
  };
}
