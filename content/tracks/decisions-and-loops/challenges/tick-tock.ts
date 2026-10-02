import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "tick-tock",
  track: "decisions-and-loops",
  title: "Tick, Tock, TickTock",
  difficulty: "medium",
  access: "pro",
  concepts: ["if-statements", "remainder", "logical-operators", "truthy-and-falsy"],
  statement: `In a counting game, some numbers are replaced by words. Finish the function \`tickTock(n)\` so it returns the word for \`n\`:

- a multiple of 4 **and** of 6 becomes \`"TickTock"\`;
- any other multiple of 4 becomes \`"Tick"\`;
- any other multiple of 6 becomes \`"Tock"\`;
- every other number is returned as text, such as \`"7"\`.

| Call | Returns |
| --- | --- |
| \`tickTock(8)\` | \`"Tick"\` |
| \`tickTock(18)\` | \`"Tock"\` |
| \`tickTock(5)\` | \`"5"\` |

\`n\` is a whole number, 1 or more. Careful: the first number that is a multiple of both 4 and 6 is not 24.`,
  functionName: "tickTock",
  starter: `function tickTock(n) {
  // Decide between "TickTock", "Tick", "Tock" and the number as text.
  return String(n);
}
`,
  visibleTests: [
    { args: [8], expected: "Tick" },
    { args: [18], expected: "Tock" },
    { args: [5], expected: "5" },
  ],
  hiddenTests: [
    { args: [12], expected: "TickTock", label: "the first multiple of both" },
    { args: [36], expected: "TickTock", label: "a multiple of both that is not a multiple of 24" },
    { args: [4], expected: "Tick", label: "the smallest Tick" },
    { args: [6], expected: "Tock", label: "the smallest Tock" },
    { args: [30], expected: "Tock", label: "a multiple of 6 but not of 4" },
    { args: [1], expected: "1", label: "the number 1" },
  ],
  solution: `function tickTock(n) {
  if (n % 4 === 0 && n % 6 === 0) {
    return "TickTock";
  } else if (n % 4 === 0) {
    return "Tick";
  } else if (n % 6 === 0) {
    return "Tock";
  } else {
    return String(n);
  }
}
`,
  explanation: `Check the "both" case first. An else-if chain runs only the first block whose condition is \`true\`, and 12 is a multiple of 4. If \`n % 4 === 0\` came first, 12 would get \`"Tick"\` and the chain would never ask about 6.

Why is 24 a trap? \`4 * 6\` is 24, but 12 already divides by both 4 and 6. Testing \`n % 24 === 0\` would miss 12 and 36. Testing both remainders with \`&&\` avoids having to work out the right number at all.

The last branch uses \`String(n)\` because the function always returns text.`,
  alternative: {
    code: `function tickTock(n) {
  let word = "";
  if (n % 4 === 0) {
    word = word + "Tick";
  }
  if (n % 6 === 0) {
    word = word + "Tock";
  }
  return word || String(n);
}
`,
    note: "Build the word in two independent steps: add Tick for a multiple of 4, then Tock for a multiple of 6, so a multiple of both gets both. If neither applied, word is still the empty string, which is falsy, so || moves on and returns the number as text.",
  },
});
