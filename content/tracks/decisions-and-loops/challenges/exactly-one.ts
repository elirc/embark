import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "exactly-one",
  track: "decisions-and-loops",
  title: "Exactly one",
  difficulty: "easy",
  access: "pro",
  concepts: ["booleans", "logical-operators", "if-statements", "counters"],
  statement: `A quiz question has three boxes, and the answer only counts when exactly one box is ticked: not none, and not two or three.

Finish the function \`exactlyOne(a, b, c)\` so it returns \`true\` when exactly one of its three booleans is \`true\`, and \`false\` otherwise.

| Call | Returns |
| --- | --- |
| \`exactlyOne(true, false, false)\` | \`true\` |
| \`exactlyOne(true, true, false)\` | \`false\` |
| \`exactlyOne(false, false, false)\` | \`false\` |`,
  functionName: "exactlyOne",
  starter: `function exactlyOne(a, b, c) {
  // 1. Count how many of a, b and c are true.
  // 2. Return whether that count is exactly 1.
  return a || b || c;
}
`,
  visibleTests: [
    { args: [true, false, false], expected: true },
    { args: [true, true, false], expected: false },
    { args: [false, false, false], expected: false },
  ],
  hiddenTests: [
    { args: [false, true, false], expected: true, label: "only the middle one" },
    { args: [false, false, true], expected: true, label: "only the last one" },
    { args: [false, true, true], expected: false, label: "the last two" },
    { args: [true, false, true], expected: false, label: "the first and the last" },
    { args: [true, true, true], expected: false, label: "all three" },
  ],
  solution: `function exactlyOne(a, b, c) {
  let ticked = 0;
  if (a) {
    ticked++;
  }
  if (b) {
    ticked++;
  }
  if (c) {
    ticked++;
  }
  return ticked === 1;
}
`,
  explanation: `Counting turns a tricky logic question into an easy comparison. Each \`if\` adds one for a ticked box, and \`ticked === 1\` already is the \`true\` or \`false\` answer, so it can be returned directly.

\`a || b || c\` only asks "is **at least** one true?", so two ticks pass when they should not. Another tempting shortcut, \`a !== b !== c\`, gets every case right except all three: \`true !== true\` is \`false\`, and \`false !== true\` is \`true\`.`,
  alternative: {
    code: `function exactlyOne(a, b, c) {
  return (a && !b && !c) || (!a && b && !c) || (!a && !b && c);
}
`,
    note: "Spell out the three winning cases and join them with ||. It reads well for three values, but the counting version grows more gently if a fourth box is added.",
  },
});
