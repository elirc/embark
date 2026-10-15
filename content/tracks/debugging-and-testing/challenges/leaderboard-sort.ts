import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "leaderboard-sort",
  track: "debugging-and-testing",
  title: "A leaderboard in a strange order",
  difficulty: "medium",
  access: "pro",
  concepts: ["array-sort", "compare-function", "debugging"],
  statement: `A game shows a leaderboard. \`rankPlayers(players)\` takes objects with a \`name\` and a \`score\` and returns the **names**:

- highest score first;
- players with the same score in alphabetical order of name (the names use plain letters A to Z and always start with a capital).

\`\`\`js
rankPlayers([
  { name: "Ana", score: 3 },
  { name: "Ben", score: 9 },
  { name: "Cy", score: 5 },
]);
// ["Ben", "Cy", "Ana"]
\`\`\`

The starter returns the players in an order that looks random. The bug is in the **compare function** given to \`sort\`. Find it and fix it, and add the rule for equal scores.

A reminder of the contract: \`sort\` calls the compare function with two items, \`a\` and \`b\`, and reads a **number** back. Negative means \`a\` goes first, positive means \`b\` goes first, and \`0\` means they are equal.`,
  functionName: "rankPlayers",
  starter: `function rankPlayers(players) {
  const sorted = [...players].sort((a, b) => a.score < b.score);
  return sorted.map((player) => player.name);
}
`,
  visibleTests: [
    {
      args: [
        [
          { name: "Ana", score: 3 },
          { name: "Ben", score: 9 },
          { name: "Cy", score: 5 },
        ],
      ],
      expected: ["Ben", "Cy", "Ana"],
    },
    {
      args: [
        [
          { name: "Zoe", score: 5 },
          { name: "Abe", score: 5 },
          { name: "Max", score: 7 },
        ],
      ],
      expected: ["Max", "Abe", "Zoe"],
    },
  ],
  hiddenTests: [
    { args: [[]], expected: [], label: "no players" },
    { args: [[{ name: "Solo", score: 1 }]], expected: ["Solo"], label: "one player" },
    {
      args: [
        [
          { name: "Eli", score: 2 },
          { name: "Dan", score: 2 },
          { name: "Bo", score: 2 },
        ],
      ],
      expected: ["Bo", "Dan", "Eli"],
      label: "every score the same",
    },
    {
      args: [
        [
          { name: "Ivy", score: 12 },
          { name: "Gus", score: 40 },
          { name: "Fay", score: 7 },
          { name: "Hal", score: 40 },
          { name: "Ada", score: 0 },
          { name: "Kit", score: 19 },
          { name: "Jon", score: 7 },
        ],
      ],
      expected: ["Gus", "Hal", "Kit", "Ivy", "Fay", "Jon", "Ada"],
      label: "seven players with two ties",
    },
    {
      args: [
        [
          { name: "Lou", score: -3 },
          { name: "Mo", score: 0 },
          { name: "Ned", score: 100 },
        ],
      ],
      expected: ["Ned", "Mo", "Lou"],
      label: "negative scores",
    },
  ],
  solution: `function rankPlayers(players) {
  const sorted = [...players].sort((a, b) => {
    if (a.score !== b.score) {
      return b.score - a.score;
    }
    if (a.name < b.name) {
      return -1;
    }
    if (a.name > b.name) {
      return 1;
    }
    return 0;
  });
  return sorted.map((player) => player.name);
}
`,
  explanation: `The starter's compare function returns a **boolean**, \`a.score < b.score\`. \`sort\` turns it into a number: \`true\` becomes \`1\` and \`false\` becomes \`0\`. It never gets a negative number, so it is never told "\`a\` goes first", and every \`false\` says "these two are equal". The result depends on the order the items arrived in and on how the engine sorts, which is why it looks random.

A compare function must answer with a number for **every** pair:

- \`b.score - a.score\` is negative when \`a\` has the higher score, so higher scores come first (\`a.score - b.score\` would sort from low to high);
- when the scores are equal, the names decide: \`-1\` when \`a.name\` comes first in the alphabet, \`1\` when it comes later, \`0\` when they are the same.

This kind of bug can hide for a long time: with two or three items the boolean version is sometimes right by luck. A test with ties and with items in several starting orders finds it fast.

The solution copies the array with \`[...players]\` before sorting, because \`sort\` changes the array it is called on.`,
  alternative: {
    code: `function rankPlayers(players) {
  return [...players]
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .map((player) => player.name);
}
`,
    note: "When the scores differ, b.score - a.score is not 0 and || returns it. When they are equal it is 0, which is falsy, so || moves on to localeCompare, which compares text and returns a negative number, 0 or a positive number.",
  },
});
