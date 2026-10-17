import { arrayFamilies } from "./array-families";
import { moreArrayFamilies } from "./more-array-families";
import { moreRecordFamilies } from "./more-record-families";
import { moreTextFamilies } from "./more-text-families";
import { recordFamilies } from "./record-families";
import { textFamilies } from "./text-families";
import { expandedFamilyBuilders } from "./expanded-families";
import { wave4FamilyBuilders } from "./wave4-families";
import { formatSolutionBody } from "./format-source";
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

/**
 * Templates say "at least ${n} characters"; when a variant picks 1, read "1 character".
 * Only a standalone 1 matches (not 21 or 0.1), followed by one of the counted nouns.
 */
const COUNTED =
  /(?<![\d.])\b1 (character|position|item|number|value|time|word|letter|digit|element|step|day|key|field|place)s\b/g;
export const singularCounts = (text: string) => text.replace(COUNTED, "1 $1");

/** Pure and lazy: build only the requested variant; never evaluate generated source here. */
export function getPracticeChallenge(id: string): PracticeChallenge | undefined {
  const parsed = parsePracticeId(id);
  if (!parsed) return undefined;
  const { family, variant } = parsed;
  const build = builders[family.id];
  if (!build) return undefined;
  const spec = build(variant);
  const wrap = (body: string) => `function solve(${spec.parameter}) {\n  ${body}\n}\n`;
  // Many families author their bodies as one minified line; lay those out one statement per
  // line (whitespace only) so the worked and reference solutions can teach. Bodies already laid
  // out by hand come back unchanged and carry their own two-space indentation.
  const tidy = (body: string) => {
    const formatted = formatSolutionBody(body);
    return formatted === body ? body : formatted.split("\n").join("\n  ");
  };
  return {
    id: practiceId(family.id, variant),
    title: `${family.title} · variant ${variant}`,
    track: "practice",
    access: "free",
    difficulty: family.difficulty,
    concepts: [...family.concepts],
    functionName: "solve",
    statement: singularCounts(spec.statement),
    starter: wrap("// Write your solution here.\n  return null;"),
    solution: wrap(tidy(spec.body)),
    explanation: singularCounts(spec.explanation),
    alternative: {
      code: wrap(tidy(spec.alternative)),
      note: "Compare the two approaches: which is easier to explain, and which does less work? Both return the same results for this exercise.",
    },
    visibleTests: spec.tests.slice(0, 2),
    hiddenTests: spec.tests.slice(2),
    family,
    variant,
    hints: [
      singularCounts(spec.hint),
      "Trace the first example by hand, then check the empty input and the exact boundary described in the statement.",
      `Your function should return a value, not just print it. This exercise checks ${spec.tests.length} examples and edge cases. You can study the reference approach below if you get stuck.`,
    ],
    wrongSolution: wrap(spec.wrong),
  };
}
