import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "arrow-key-direction",
  track: "the-dom",
  title: "Which way did the key point?",
  difficulty: "easy",
  access: "pro",
  concepts: ["keyboard-events", "event-object", "switch", "strings"],
  statement: `A game listens for \`keydown\` events and reads \`event.key\`, the name of the key that was pressed. Players can use the arrow keys or the letters W, A, S and D.

Write \`direction(key)\` so it returns the direction for a key name, or \`null\` for any other key.

| Keys | Direction |
| --- | --- |
| \`"ArrowUp"\`, \`"w"\`, \`"W"\` | \`"up"\` |
| \`"ArrowDown"\`, \`"s"\`, \`"S"\` | \`"down"\` |
| \`"ArrowLeft"\`, \`"a"\`, \`"A"\` | \`"left"\` |
| \`"ArrowRight"\`, \`"d"\`, \`"D"\` | \`"right"\` |

| Call | Returns |
| --- | --- |
| \`direction("ArrowUp")\` | \`"up"\` |
| \`direction("d")\` | \`"right"\` |
| \`direction("Enter")\` | \`null\` |

\`event.key\` gives a capital letter when Shift or Caps Lock is on, so both forms of each letter count. The arrow key names are exact: \`"arrowup"\` is not a key name.`,
  functionName: "direction",
  starter: `function direction(key) {
  // 1. Match each key name to its direction.
  // 2. Letters count in both small and capital form.
  // 3. Every other key gives null.
  return null;
}
`,
  visibleTests: [
    { args: ["ArrowUp"], expected: "up" },
    { args: ["d"], expected: "right" },
    { args: ["Enter"], expected: null },
  ],
  hiddenTests: [
    { args: ["W"], expected: "up", label: "a capital letter (Shift or Caps Lock)" },
    { args: ["ArrowLeft"], expected: "left", label: "the left arrow" },
    { args: ["s"], expected: "down", label: "a small letter for down" },
    { args: ["A"], expected: "left", label: "a capital letter for left" },
    { args: ["ArrowDown"], expected: "down", label: "the down arrow" },
    { args: ["arrowup"], expected: null, label: "key names are exact" },
    { args: [" "], expected: null, label: "the space bar" },
  ],
  solution: `function direction(key) {
  switch (key) {
    case "ArrowUp":
    case "w":
    case "W":
      return "up";
    case "ArrowDown":
    case "s":
    case "S":
      return "down";
    case "ArrowLeft":
    case "a":
    case "A":
      return "left";
    case "ArrowRight":
    case "d":
    case "D":
      return "right";
    default:
      return null;
  }
}
`,
  explanation: `A \`switch\` with several \`case\` labels stacked together **falls through**: any of the three names reaches the same \`return\`. Each \`return\` also ends the function, so no \`break\` is needed, and \`default\` handles every key the game does not use.

Lower-casing the key first looks like a shortcut, but it also turns \`"ArrowUp"\` into \`"arrowup"\`, which you would then have to match too, and it makes \`"arrowup"\` count, which is not a real key name.

In a page: \`document.addEventListener("keydown", (event) => { const dir = direction(event.key); if (dir !== null) { move(dir); } });\`.`,
  alternative: {
    code: `const KEYS = {
  ArrowUp: "up", w: "up", W: "up",
  ArrowDown: "down", s: "down", S: "down",
  ArrowLeft: "left", a: "left", A: "left",
  ArrowRight: "right", d: "right", D: "right",
};

function direction(key) {
  return Object.keys(KEYS).includes(key) ? KEYS[key] : null;
}
`,
    note: "A lookup object turns the mapping into data, which is easy to extend with new keys. Checking Object.keys first matters: KEYS[\"toString\"] would otherwise find a built-in function instead of giving null.",
  },
});
