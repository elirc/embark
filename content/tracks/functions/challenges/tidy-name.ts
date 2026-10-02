import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "tidy-name",
  track: "functions",
  title: "Tidy a name",
  difficulty: "easy",
  access: "pro",
  concepts: ["functions", "function-composition", "arrow-functions", "string-methods"],
  statement: `Two small helper functions are already written for you:

- \`squash(text)\` returns the text with the spaces at both ends removed.
- \`capitalise(word)\` returns the word with a capital first letter and the rest in small letters.

Finish \`tidyName(raw)\` so it uses both helpers to turn a messy name into a tidy one.

| Call | Returns |
| --- | --- |
| \`tidyName("  ada  ")\` | \`"Ada"\` |
| \`tidyName("GRACE")\` | \`"Grace"\` |

Think about the order. \`capitalise\` makes the **first character** a capital, so what happens if that first character is a space? Do not change the helpers.`,
  functionName: "tidyName",
  starter: `const squash = (text) => text.trim();
const capitalise = (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();

function tidyName(raw) {
  // Use both helpers, one after the other.
  return capitalise(raw);
}
`,
  visibleTests: [
    { args: ["  ada  "], expected: "Ada" },
    { args: ["GRACE"], expected: "Grace" },
  ],
  hiddenTests: [
    { args: ["lin"], expected: "Lin", label: "already trimmed" },
    { args: ["   mARIA"], expected: "Maria", label: "spaces at the start only" },
    { args: ["o'neil  "], expected: "O'neil", label: "spaces at the end only" },
    { args: [" x "], expected: "X", label: "a one-letter name" },
    { args: ["Tomás"], expected: "Tomás", label: "already tidy" },
  ],
  solution: `const squash = (text) => text.trim();
const capitalise = (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();

function tidyName(raw) {
  return capitalise(squash(raw));
}
`,
  explanation: `\`capitalise(squash(raw))\` **composes** the two functions: the return value of the inner call becomes the argument of the outer one. JavaScript works from the inside out, so \`squash\` runs first and \`capitalise\` gets text that starts with a letter.

The order matters. \`squash(capitalise("  ada"))\` would capitalise the first character, which is a space, and then trim, leaving \`"ada"\` with a small \`a\`.

Each helper does one job and can be tested on its own, and \`tidyName\` reads like a sentence: squash, then capitalise.`,
  alternative: {
    code: `const squash = (text) => text.trim();
const capitalise = (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();

const tidyName = (raw) => {
  const trimmed = squash(raw);
  return capitalise(trimmed);
};
`,
    note: "The same two calls, written one per line with a named result in between. A name like trimmed makes the order easy to see, at the cost of one more line.",
  },
});
