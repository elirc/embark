import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "title-or-default",
  track: "decisions-and-loops",
  title: "A title or Untitled",
  difficulty: "easy",
  access: "pro",
  concepts: ["truthy-and-falsy", "logical-operators", "if-statements", "string-methods"],
  statement: `A notes app shows each note's title in a list. Some notes have no real title: the title is \`null\`, an empty string, or nothing but spaces. Those notes are listed as \`"Untitled"\`.

Finish the function \`titleOrDefault(title)\` so it returns the title with the spaces at its ends removed, or \`"Untitled"\` when there is no real title.

| Call | Returns |
| --- | --- |
| \`titleOrDefault("  My notes ")\` | \`"My notes"\` |
| \`titleOrDefault("")\` | \`"Untitled"\` |
| \`titleOrDefault(null)\` | \`"Untitled"\` |

\`title\` is always a string or \`null\`. Calling \`trim()\` on \`null\` throws a \`TypeError\`, so check for \`null\` first.`,
  functionName: "titleOrDefault",
  starter: `function titleOrDefault(title) {
  // 1. Return "Untitled" when there is no title at all.
  // 2. Trim the title.
  // 3. Return "Untitled" if nothing is left, otherwise the trimmed title.
  return title;
}
`,
  visibleTests: [
    { args: ["  My notes "], expected: "My notes" },
    { args: [""], expected: "Untitled" },
    { args: [null], expected: "Untitled" },
  ],
  hiddenTests: [
    { args: ["   "], expected: "Untitled", label: "nothing but spaces" },
    { args: ["Plan"], expected: "Plan", label: "already tidy" },
    { args: [" a "], expected: "a", label: "a one-letter title" },
    { args: ["0"], expected: "0", label: "the text 0 is a real title" },
    { args: ["false"], expected: "false", label: "the text false is a real title" },
  ],
  solution: `function titleOrDefault(title) {
  if (!title) {
    return "Untitled";
  }
  const trimmed = title.trim();
  return trimmed || "Untitled";
}
`,
  explanation: `Two values here are **falsy**: \`null\` and the empty string \`""\`. So \`if (!title)\` catches both before \`trim()\` could fail on \`null\`.

A title of spaces is truthy, so it gets past that check. After \`trim()\` it becomes \`""\`, and \`trimmed || "Untitled"\` picks the fallback whenever the trimmed text is empty.

The texts \`"0"\` and \`"false"\` are **truthy**: any string with at least one character is. Only the number \`0\` and the boolean \`false\` are falsy, so these real titles are kept.`,
  alternative: {
    code: `function titleOrDefault(title) {
  if (title === null || title.trim() === "") {
    return "Untitled";
  }
  return title.trim();
}
`,
    note: "Name the two cases with strict equality instead of relying on truthiness. || short-circuits, so trim() only runs once title is known not to be null.",
  },
});
