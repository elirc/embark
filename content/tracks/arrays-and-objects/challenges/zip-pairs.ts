import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "zip-pairs",
  track: "arrays-and-objects",
  title: "Zip names and scores",
  difficulty: "medium",
  access: "pro",
  concepts: ["arrays", "objects", "indexes", "map"],
  statement: `Two arrays line up by position: \`names[0]\` scored \`scores[0]\`, \`names[1]\` scored \`scores[1]\`, and so on.

Write \`zip(names, scores)\` so it returns an array of objects, one per position, each shaped like \`{ name: "Ana", score: 7 }\`. If one array is longer than the other, stop at the end of the **shorter** one: a name without a score, or a score without a name, is left out.

| Call | Returns |
| --- | --- |
| \`zip(["Ana", "Ben"], [7, 9])\` | \`[{ name: "Ana", score: 7 }, { name: "Ben", score: 9 }]\` |
| \`zip(["Ana", "Ben", "Cy"], [5])\` | \`[{ name: "Ana", score: 5 }]\` |
| \`zip([], [1, 2])\` | \`[]\` |`,
  functionName: "zip",
  starter: `function zip(names, scores) {
  const pairs = [];
  // Pair names[i] with scores[i], for as many positions as BOTH arrays have.
  return pairs;
}
`,
  visibleTests: [
    {
      args: [
        ["Ana", "Ben"],
        [7, 9],
      ],
      expected: [
        { name: "Ana", score: 7 },
        { name: "Ben", score: 9 },
      ],
    },
    { args: [["Ana", "Ben", "Cy"], [5]], expected: [{ name: "Ana", score: 5 }] },
    { args: [[], [1, 2]], expected: [] },
  ],
  hiddenTests: [
    { args: [["Dee"], []], expected: [], label: "no scores at all" },
    {
      args: [
        ["Eli", "Fay"],
        [0, 10, 20],
      ],
      expected: [
        { name: "Eli", score: 0 },
        { name: "Fay", score: 10 },
      ],
      label: "more scores than names, and a score of 0",
    },
    { args: [["Gus"], [3]], expected: [{ name: "Gus", score: 3 }], label: "one of each" },
    {
      args: [
        ["Hana", "Ivo", "Jun", "Kit"],
        [4, 8, 15, 16],
      ],
      expected: [
        { name: "Hana", score: 4 },
        { name: "Ivo", score: 8 },
        { name: "Jun", score: 15 },
        { name: "Kit", score: 16 },
      ],
      label: "four of each",
    },
  ],
  solution: `function zip(names, scores) {
  const pairs = [];
  const length = Math.min(names.length, scores.length);
  for (let i = 0; i < length; i++) {
    pairs.push({ name: names[i], score: scores[i] });
  }
  return pairs;
}
`,
  explanation: `The number of pairs is the length of the **shorter** array, and \`Math.min\` gives exactly that. A loop over \`names.length\` alone would read past the end of \`scores\` and pair a name with \`undefined\`.

A \`for\` loop with an index fits here better than \`for...of\`, because you need the **same** position in two arrays at once. Each pass builds a small object literal and pushes it onto \`pairs\`.

A score of \`0\` is a real score: nothing here tests for truthiness, so it is kept.`,
  alternative: {
    code: `function zip(names, scores) {
  return names
    .slice(0, scores.length)
    .map((name, i) => ({ name, score: scores[i] }));
}
`,
    note: "slice first trims names so it is never longer than scores, then map's second parameter, i, is the index used to find the matching score. { name } is shorthand for { name: name }, and the object is wrapped in ( ) so the arrow returns it instead of reading { as the start of a function body.",
  },
});
