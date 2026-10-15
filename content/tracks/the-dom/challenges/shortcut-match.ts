import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "shortcut-match",
  track: "the-dom",
  title: "Does this key press match the shortcut?",
  difficulty: "medium",
  access: "pro",
  concepts: ["keyboard-events", "event-object", "strings", "arrays", "booleans"],
  statement: `An editor lets people set their own keyboard shortcuts, written like \`"Ctrl+Shift+S"\`. A \`keydown\` event describes a key press with \`key\` and three booleans: \`ctrlKey\`, \`shiftKey\` and \`altKey\`.

Write \`matches(shortcut, event)\` so it returns \`true\` when the key press is exactly that shortcut.

- A shortcut is \`+\`-separated parts. The last part is the key; the parts before it are modifiers: \`Ctrl\`, \`Shift\` or \`Alt\`, in any order.
- The modifiers must match **exactly**: \`"Ctrl+S"\` does not match when Shift is also held, and \`"Shift+S"\` needs Shift held.
- The key is compared without caring about capitals, because holding Shift turns \`"s"\` into \`"S"\`.
- Spaces around the parts are ignored, and so are capitals in the modifier names.

| Call | Returns |
| --- | --- |
| \`matches("Ctrl+S", { key: "s", ctrlKey: true, shiftKey: false, altKey: false })\` | \`true\` |
| \`matches("Ctrl+S", { key: "S", ctrlKey: true, shiftKey: true, altKey: false })\` | \`false\` |
| \`matches("Escape", { key: "Escape", ctrlKey: false, shiftKey: false, altKey: false })\` | \`true\` |`,
  functionName: "matches",
  starter: `function matches(shortcut, event) {
  // 1. Split the shortcut into parts; the last part is the key.
  // 2. Work out which modifiers the shortcut wants.
  // 3. Compare the key (ignoring capitals) and all three modifiers exactly.
  return shortcut.endsWith(event.key);
}
`,
  visibleTests: [
    { args: ["Ctrl+S", { key: "s", ctrlKey: true, shiftKey: false, altKey: false }], expected: true },
    { args: ["Ctrl+S", { key: "S", ctrlKey: true, shiftKey: true, altKey: false }], expected: false },
    { args: ["Escape", { key: "Escape", ctrlKey: false, shiftKey: false, altKey: false }], expected: true },
  ],
  hiddenTests: [
    {
      args: ["Ctrl+Shift+S", { key: "S", ctrlKey: true, shiftKey: true, altKey: false }],
      expected: true,
      label: "two modifiers",
    },
    {
      args: ["Shift+Ctrl+S", { key: "S", ctrlKey: true, shiftKey: true, altKey: false }],
      expected: true,
      label: "modifiers in another order",
    },
    {
      args: ["Ctrl+S", { key: "s", ctrlKey: false, shiftKey: false, altKey: false }],
      expected: false,
      label: "the modifier is missing",
    },
    {
      args: ["S", { key: "s", ctrlKey: false, shiftKey: false, altKey: true }],
      expected: false,
      label: "an extra modifier is held",
    },
    {
      args: ["Ctrl+S", { key: "d", ctrlKey: true, shiftKey: false, altKey: false }],
      expected: false,
      label: "the wrong key",
    },
    {
      args: [" ctrl + alt + Delete ", { key: "Delete", ctrlKey: true, shiftKey: false, altKey: true }],
      expected: true,
      label: "spaces and small modifier names",
    },
    {
      args: ["Alt+Enter", { key: "Escape", ctrlKey: false, shiftKey: false, altKey: true }],
      expected: false,
      label: "a key name that is a whole word",
    },
  ],
  solution: `function matches(shortcut, event) {
  const parts = shortcut.split("+").map((part) => part.trim().toLowerCase());
  const key = parts[parts.length - 1];
  const modifiers = parts.slice(0, -1);
  return (
    event.key.toLowerCase() === key &&
    event.ctrlKey === modifiers.includes("ctrl") &&
    event.shiftKey === modifiers.includes("shift") &&
    event.altKey === modifiers.includes("alt")
  );
}
`,
  explanation: `Tidy the shortcut into a list first: split on \`+\`, then trim and lower-case every part, so \`" ctrl + alt + Delete "\` and \`"Ctrl+Alt+Delete"\` become the same list. The last part is the key and the rest are modifiers.

"Exactly" is the important word. Checking only the modifiers the shortcut names (\`if (wantsCtrl && !event.ctrlKey) return false;\`) lets \`Ctrl+S\` fire when Ctrl+Shift+S is pressed, so two shortcuts would fire at once. Comparing each event flag with \`modifiers.includes(...)\` checks both ways: wanted modifiers must be held, and others must not.

In a page: \`document.addEventListener("keydown", (event) => { if (matches(saveShortcut, event)) { event.preventDefault(); save(); } });\`, where \`preventDefault\` stops the browser's own Ctrl+S.`,
  alternative: {
    code: `function matches(shortcut, event) {
  const parts = shortcut.split("+").map((part) => part.trim().toLowerCase());
  const pressed = [];
  if (event.ctrlKey) {
    pressed.push("ctrl");
  }
  if (event.shiftKey) {
    pressed.push("shift");
  }
  if (event.altKey) {
    pressed.push("alt");
  }
  pressed.push(event.key.toLowerCase());
  const wanted = [...parts.slice(0, -1).toSorted(), parts[parts.length - 1]];
  return wanted.join("+") === [...pressed.slice(0, -1).toSorted(), pressed[pressed.length - 1]].join("+");
}
`,
    note: "Turn the event into a shortcut too, then compare the two as text. Sorting the modifiers on both sides makes the order they were written in stop mattering.",
  },
});
