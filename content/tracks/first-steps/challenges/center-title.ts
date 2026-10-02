import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "center-title",
  track: "first-steps",
  title: "Centre a title",
  difficulty: "hard",
  access: "free",
  concepts: ["strings", "string-methods", "string-length", "arithmetic"],
  statement: `A text-only menu centres each heading in a line of a fixed width, filling the space on both sides with \`=\`.

Finish the function \`centerTitle(title, width)\` so it returns a string exactly \`width\` characters long, with \`title\` in the middle and \`=\` on both sides. When the space cannot be split evenly, the extra \`=\` goes on the **right**.

| Call | Returns |
| --- | --- |
| \`centerTitle("Menu", 12)\` | \`"====Menu===="\` |
| \`centerTitle("Tea", 10)\` | \`"===Tea===="\` |

\`width\` is never smaller than the length of \`title\`. These string methods may help: \`"=".repeat(3)\` gives \`"==="\`, and \`padStart\` and \`padEnd\` add characters to one end until a string reaches a length.`,
  functionName: "centerTitle",
  starter:
    'function centerTitle(title, width) {\n  // Work out how many "=" go on the left, then on the right.\n  return title;\n}\n',
  visibleTests: [
    { args: ["Menu", 12], expected: "====Menu====" },
    { args: ["Tea", 10], expected: "===Tea====" },
  ],
  hiddenTests: [
    { args: ["Hoist", 5], expected: "Hoist", label: "no room to fill" },
    { args: ["Go", 3], expected: "Go=", label: "one extra character goes right" },
    { args: ["Recipe card", 21], expected: "=====Recipe card=====", label: "a title with a space" },
    { args: ["", 4], expected: "====", label: "an empty title" },
    { args: ["Soup", 15], expected: "=====Soup======", label: "an odd amount of space" },
  ],
  solution:
    'function centerTitle(title, width) {\n  const space = width - title.length;\n  const left = Math.floor(space / 2);\n  const right = space - left;\n  return "=".repeat(left) + title + "=".repeat(right);\n}\n',
  explanation: `First work out how much room there is: \`width - title.length\`. For \`"Tea"\` in 10 that is \`7\`.

Half of it goes on the left, rounded down with \`Math.floor\`: \`Math.floor(7 / 2)\` is \`3\`. Whatever is left, \`7 - 3 = 4\`, goes on the right, which is how the extra character ends up on the right side.

\`"=".repeat(n)\` builds each side, and \`+\` joins left side, title and right side.`,
  alternative: {
    code: 'function centerTitle(title, width) {\n  const left = Math.floor((width - title.length) / 2);\n  return title.padStart(title.length + left, "=").padEnd(width, "=");\n}\n',
    note: "padStart grows the title to its own length plus the left side, adding = at the front. padEnd then fills the right side until the whole string is width long, so the right side never needs to be counted.",
  },
});
