import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "rank-with-ties",
  track: "arrays-and-objects",
  title: "Ranks with ties",
  difficulty: "medium",
  access: "pro",
  concepts: ["arrays", "map", "filter", "sorting"],
  statement: `In a race, the highest score is rank 1. Players with equal scores share a rank, and the next rank **skips** the places they used: with scores 90, 80, 80 and 70, the ranks are 1, 2, 2 and 4.

Write \`ranks(scores)\` so it returns each player's rank, in the same order as \`scores\`.

| Call | Returns |
| --- | --- |
| \`ranks([90, 80, 80, 70])\` | \`[1, 2, 2, 4]\` |
| \`ranks([70, 90, 80])\` | \`[3, 1, 2]\` |
| \`ranks([])\` | \`[]\` |

Do not change \`scores\`. A player's rank is one more than the number of players who scored **strictly more**.`,
  functionName: "ranks",
  starter: `function ranks(scores) {
  // 1. For each score, count the scores that are strictly higher.
  // 2. The rank is that count plus one.
  return scores.map(() => 1);
}
`,
  visibleTests: [
    { args: [[90, 80, 80, 70]], expected: [1, 2, 2, 4] },
    { args: [[70, 90, 80]], expected: [3, 1, 2] },
    { args: [[]], expected: [] },
  ],
  hiddenTests: [
    { args: [[5]], expected: [1], label: "one player" },
    { args: [[3, 3, 3]], expected: [1, 1, 1], label: "everyone tied" },
    { args: [[9, 9, 5]], expected: [1, 1, 3], label: "the rank after a tie skips" },
    { args: [[1, 2, 3, 4]], expected: [4, 3, 2, 1], label: "lowest score listed first" },
    { args: [[10, 20, 10, 20]], expected: [3, 1, 3, 1], label: "two pairs of ties" },
    { args: [[-1, 0, -1]], expected: [2, 1, 2], label: "zero and negative scores" },
  ],
  solution: `function ranks(scores) {
  return scores.map((score) => scores.filter((other) => other > score).length + 1);
}
`,
  explanation: `The rule in the statement is the whole solution: count the scores that are strictly higher, and add one. \`filter\` keeps the higher scores and \`.length\` counts them. Equal scores never count against each other, which is how ties share a rank, and the players above a tie are all counted, which is how the next rank skips.

Sorting first and numbering 1, 2, 3 in order loses the original positions and gives ties different ranks. Bumping the rank by one only when the score changes gives 1, 2, 2, 3, a different system that does not skip.`,
  alternative: {
    code: `function ranks(scores) {
  const sorted = scores.toSorted((a, b) => b - a);
  return scores.map((score) => sorted.indexOf(score) + 1);
}
`,
    note: "Sort a copy from highest to lowest (toSorted leaves scores alone). indexOf finds the first place a score appears, which is exactly one more than the number of higher scores before it. Sorting once makes it faster for long lists than counting for every player.",
  },
});
