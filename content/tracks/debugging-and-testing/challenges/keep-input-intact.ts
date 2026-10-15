import { defineChallenge } from "@/lib/content/define";

const DRIVER = `
// The tests call topAndOriginal. Leave it as it is.
function topAndOriginal(players, count) {
  const top = rankTop(players, count);
  return { top, original: players };
}
`;

export default defineChallenge({
  id: "keep-input-intact",
  track: "debugging-and-testing",
  title: "Top players without side effects",
  difficulty: "medium",
  access: "pro",
  concepts: ["mutation", "side-effects", "array-sort", "shallow-copy"],
  statement: `A results page shows the full list of players and, next to it, a box with the top few. \`rankTop(players, count)\` returns the \`count\` players with the highest scores, highest first, each as a **new** object \`{ rank, name, score }\` where \`rank\` starts at 1. Players with equal scores keep the order they had in \`players\`.

\`\`\`js
rankTop([{ name: "Ana", score: 3 }, { name: "Ben", score: 9 }, { name: "Cy", score: 5 }], 2);
// [{ rank: 1, name: "Ben", score: 9 }, { rank: 2, name: "Cy", score: 5 }]
\`\`\`

The box looks right, but since it was added, the full list on the page is sorted too, and every player in it has a \`rank\`, even those not in the top. \`rankTop\` has **side effects**: it changes the array and the objects it was given. Fix it so \`players\` and the objects in it are left exactly as they were.

If \`count\` is larger than the number of players, return them all.

The starter includes \`topAndOriginal(players, count)\`, which calls \`rankTop\` and then returns its result **and** the original \`players\` array, so the tests can see whether it changed. The tests call \`topAndOriginal\`. Leave it as it is.`,
  functionName: "topAndOriginal",
  starter: `function rankTop(players, count) {
  const sorted = players.sort((a, b) => b.score - a.score);
  const top = sorted.slice(0, count);
  top.forEach((player, i) => {
    player.rank = i + 1;
  });
  return top;
}
${DRIVER}`,
  visibleTests: [
    {
      args: [
        [
          { name: "Ana", score: 3 },
          { name: "Ben", score: 9 },
          { name: "Cy", score: 5 },
        ],
        2,
      ],
      expected: {
        top: [
          { rank: 1, name: "Ben", score: 9 },
          { rank: 2, name: "Cy", score: 5 },
        ],
        original: [
          { name: "Ana", score: 3 },
          { name: "Ben", score: 9 },
          { name: "Cy", score: 5 },
        ],
      },
    },
    {
      args: [
        [
          { name: "Dee", score: 8 },
          { name: "Eve", score: 1 },
        ],
        1,
      ],
      expected: {
        top: [{ rank: 1, name: "Dee", score: 8 }],
        original: [
          { name: "Dee", score: 8 },
          { name: "Eve", score: 1 },
        ],
      },
    },
  ],
  hiddenTests: [
    { args: [[], 3], expected: { top: [], original: [] }, label: "no players" },
    {
      args: [[{ name: "Fin", score: 4 }], 5],
      expected: {
        top: [{ rank: 1, name: "Fin", score: 4 }],
        original: [{ name: "Fin", score: 4 }],
      },
      label: "count larger than the list",
    },
    {
      args: [
        [
          { name: "Gil", score: 2 },
          { name: "Hana", score: 6 },
          { name: "Ira", score: 6 },
          { name: "Jo", score: 9 },
        ],
        3,
      ],
      expected: {
        top: [
          { rank: 1, name: "Jo", score: 9 },
          { rank: 2, name: "Hana", score: 6 },
          { rank: 3, name: "Ira", score: 6 },
        ],
        original: [
          { name: "Gil", score: 2 },
          { name: "Hana", score: 6 },
          { name: "Ira", score: 6 },
          { name: "Jo", score: 9 },
        ],
      },
      label: "equal scores keep their order",
    },
    {
      args: [
        [
          { name: "Kai", score: 1 },
          { name: "Lia", score: 2 },
        ],
        0,
      ],
      expected: {
        top: [],
        original: [
          { name: "Kai", score: 1 },
          { name: "Lia", score: 2 },
        ],
      },
      label: "a count of 0",
    },
  ],
  solution: `function rankTop(players, count) {
  const sorted = [...players].sort((a, b) => b.score - a.score);
  return sorted.slice(0, count).map((player, i) => {
    return { rank: i + 1, name: player.name, score: player.score };
  });
}
${DRIVER}`,
  explanation: `The starter changed its input in **two** places, and you have to fix both:

1. \`players.sort(...)\` sorts the array **in place**: it rearranges the caller's array and returns that same array. The page's full list is that array, so it came out sorted.
2. \`player.rank = i + 1\` writes a new property onto the player objects. \`slice\` makes a new array, but it is a **shallow copy**: the new array holds the same objects, not copies of them. So the ranks appeared on the page's objects too.

The solution copies the array before sorting (\`[...players]\`), and builds a brand new object for each top player with \`map\`. Nothing the caller owns is written to.

A function that only reads its inputs and returns a new value is a **pure function**. Pure functions are much easier to test and debug: the same input always gives the same output, and calling one cannot break something somewhere else. When a bug shows up "somewhere else" after a call, look for a side effect like these.

\`sort\` is **stable**: items that compare as equal keep their original order. That is why Hana stays before Ira.`,
  alternative: {
    code: `function rankTop(players, count) {
  return players
    .toSorted((a, b) => b.score - a.score)
    .slice(0, count)
    .map(({ name, score }, i) => ({ rank: i + 1, name, score }));
}
${DRIVER}`,
    note: "toSorted is a newer array method that returns a sorted copy and leaves the original alone. Destructuring { name, score } in the callback picks out the two fields, and the round brackets around the object literal make the arrow function return it.",
  },
});
