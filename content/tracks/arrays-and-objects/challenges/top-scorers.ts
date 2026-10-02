import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "top-scorers",
  track: "arrays-and-objects",
  title: "Top scorers",
  difficulty: "medium",
  access: "pro",
  concepts: ["arrays", "sorting", "compare-functions", "spread", "map"],
  statement: `\`players\` is an array of objects like \`{ name: "Ava", score: 12 }\`. Write \`topScorers(players, n)\` so it returns the **names** of the \`n\` players with the highest scores, highest first.

- Players with equal scores stay in the order they had in \`players\`.
- If \`n\` is larger than the number of players, return every name.
- Do not change the \`players\` array itself: the caller still needs it in its original order.

\`\`\`js
const players = [
  { name: "Ava", score: 12 },
  { name: "Bo", score: 30 },
  { name: "Cal", score: 7 },
];
topScorers(players, 2); // ["Bo", "Ava"]
topScorers(players, 5); // ["Bo", "Ava", "Cal"]
\`\`\`

\`sort\` puts items in order using a **compare function** \`(a, b) => ...\`: a negative result puts \`a\` first, a positive result puts \`b\` first, and \`0\` keeps their order.`,
  functionName: "topScorers",
  starter: `function topScorers(players, n) {
  const ranked = [...players];
  // Sort ranked from the highest score to the lowest.
  return ranked.slice(0, n).map((player) => player.name);
}
`,
  visibleTests: [
    {
      args: [
        [
          { name: "Ava", score: 12 },
          { name: "Bo", score: 30 },
          { name: "Cal", score: 7 },
        ],
        2,
      ],
      expected: ["Bo", "Ava"],
    },
    { args: [[{ name: "Dot", score: 5 }], 3], expected: ["Dot"] },
  ],
  hiddenTests: [
    { args: [[], 2], expected: [], label: "nobody played" },
    {
      args: [
        [
          { name: "Ava", score: 12 },
          { name: "Bo", score: 30 },
        ],
        0,
      ],
      expected: [],
      label: "n is zero",
    },
    {
      args: [
        [
          { name: "Eve", score: 10 },
          { name: "Fin", score: 20 },
          { name: "Gil", score: 10 },
          { name: "Hal", score: 5 },
        ],
        3,
      ],
      expected: ["Fin", "Eve", "Gil"],
      label: "a tie keeps the original order",
    },
    {
      args: [
        [
          { name: "Ida", score: 9 },
          { name: "Jo", score: 100 },
          { name: "Kai", score: 25 },
        ],
        3,
      ],
      expected: ["Jo", "Kai", "Ida"],
      label: "one-, two- and three-digit scores",
    },
    {
      args: [
        [
          { name: "Lu", score: -3 },
          { name: "Max", score: 0 },
          { name: "Ned", score: -10 },
        ],
        2,
      ],
      expected: ["Max", "Lu"],
      label: "zero and negative scores",
    },
  ],
  solution: `function topScorers(players, n) {
  const ranked = [...players];
  ranked.sort((a, b) => b.score - a.score);
  return ranked.slice(0, n).map((player) => player.name);
}
`,
  explanation: `\`sort\` changes the array it is called on, so the solution sorts a **copy**: \`[...players]\` spreads the players into a new array. The player objects inside are shared, but their order in \`players\` is untouched.

The compare function \`(a, b) => b.score - a.score\` is negative when \`a\` has the higher score, so higher scores come first. Swapping it to \`a.score - b.score\` would sort lowest first. Calling \`sort()\` with no compare function at all compares items as **text**, which puts \`100\` before \`9\` for numbers and does nothing useful for objects.

\`sort\` is stable: when the compare function returns \`0\`, the two players keep their order, which gives the tie rule for free. \`slice(0, n)\` keeps at most \`n\` players (it simply stops at the end when \`n\` is larger), and \`map\` turns each player into its name.`,
  alternative: {
    code: `function topScorers(players, n) {
  const left = [...players];
  const names = [];
  while (names.length < n && left.length > 0) {
    let best = 0;
    for (let i = 1; i < left.length; i++) {
      if (left[i].score > left[best].score) {
        best = i;
      }
    }
    names.push(left[best].name);
    left.splice(best, 1);
  }
  return names;
}
`,
    note: "Without sort: n times, find the highest score left, record that name and remove the player with splice. Using > (not >=) keeps the first of equal scores, so ties stay in order. It does less work when n is small, but the sort version is shorter and easier to check.",
  },
});
