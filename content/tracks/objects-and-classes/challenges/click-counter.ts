import { defineChallenge } from "@/lib/content/define";

const DRIVER = `
// The tests call tally. Leave it as it is.
function tally(start, presses) {
  const counter = new Counter(start);
  const seen = [];
  for (const press of presses) {
    counter[press]();
    seen.push(counter.count);
  }
  return seen;
}
`;

export default defineChallenge({
  id: "click-counter",
  track: "objects-and-classes",
  title: "A click counter class",
  difficulty: "easy",
  access: "pro",
  concepts: ["classes", "constructors", "methods", "this"],
  statement: `A hand-held click counter has three buttons. Finish the \`Counter\` class so that each button is a method:

- \`new Counter(start)\` makes a counter whose \`count\` property starts at \`start\`.
- \`up()\` adds 1 to \`count\`.
- \`down()\` takes 1 off \`count\`, but \`count\` never goes below \`0\`.
- \`reset()\` puts \`count\` back to the number the counter **started** with, not to \`0\`.

\`\`\`js
const counter = new Counter(5);
counter.down();
counter.down();
console.log(counter.count); // 3
counter.reset();
console.log(counter.count); // 5
\`\`\`

The starter includes \`tally(start, presses)\`. It makes one counter, presses the buttons named in \`presses\` in order, and returns the count after each press. The tests call \`tally\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`tally(0, ["up", "up", "up"])\` | \`[1, 2, 3]\` |
| \`tally(5, ["down", "down", "up"])\` | \`[4, 3, 4]\` |
| \`tally(1, ["down", "down"])\` | \`[0, 0]\` |`,
  functionName: "tally",
  starter: `class Counter {
  constructor(start) {
    this.start = start;
    this.count = start;
  }

  up() {
    this.count = this.count + 1;
  }

  down() {
    // Take 1 off the count, but never go below 0.
  }

  reset() {
    this.count = 0;
  }
}
${DRIVER}`,
  visibleTests: [
    { args: [0, ["up", "up", "up"]], expected: [1, 2, 3] },
    { args: [5, ["down", "down", "up"]], expected: [4, 3, 4] },
    { args: [1, ["down", "down"]], expected: [0, 0] },
  ],
  hiddenTests: [
    { args: [3, ["up", "reset"]], expected: [4, 3], label: "reset goes back to the start" },
    { args: [0, ["down", "up"]], expected: [0, 1], label: "down at zero stays at zero" },
    { args: [7, []], expected: [], label: "no presses at all" },
    {
      args: [2, ["down", "reset", "up", "up", "reset", "down"]],
      expected: [1, 2, 3, 4, 2, 1],
      label: "a mix of all three buttons",
    },
    { args: [0, ["up", "reset"]], expected: [1, 0], label: "a counter that starts at 0" },
  ],
  solution: `class Counter {
  constructor(start) {
    this.start = start;
    this.count = start;
  }

  up() {
    this.count = this.count + 1;
  }

  down() {
    if (this.count > 0) {
      this.count = this.count - 1;
    }
  }

  reset() {
    this.count = this.start;
  }
}
${DRIVER}`,
  explanation: `A class is a blueprint: \`new Counter(5)\` runs the **constructor** once, and inside it \`this\` is the new object being built. Storing both \`start\` and \`count\` on \`this\` gives every counter its own copy of each.

Methods use \`this\` to reach the object they were called on. When \`tally\` calls \`counter.down()\`, \`this\` inside \`down\` is \`counter\`, so \`this.count\` is that counter's count.

- \`down\` only subtracts when the count is above \`0\`, so it can never go negative.
- \`reset\` reads \`this.start\`. The starter set the count to \`0\`, which is only right for counters that started at \`0\`. Remembering the starting value in the constructor is what makes the reset possible.`,
  alternative: {
    code: `class Counter {
  #start;

  constructor(start) {
    this.#start = start;
    this.count = start;
  }

  up() {
    this.count += 1;
  }

  down() {
    this.count = Math.max(0, this.count - 1);
  }

  reset() {
    this.count = this.#start;
  }
}
${DRIVER}`,
    note: "`Math.max(0, ...)` picks the larger of 0 and the new count, so the count stops at 0 without an if. The starting value is kept in a private field, `#start`, which code outside the class cannot read or change, so nothing can spoil the reset.",
  },
});
