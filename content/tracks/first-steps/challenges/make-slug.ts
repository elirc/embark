import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "make-slug",
  track: "first-steps",
  title: "Make a web address name",
  difficulty: "medium",
  access: "free",
  concepts: ["strings", "string-methods", "method-chaining"],
  statement: `Web addresses often use a tidy version of a page title, called a **slug**: no spaces at the ends, all lower case, and a hyphen \`-\` wherever there was a space.

Finish the function \`makeSlug(title)\` so it returns the slug for a title.

| Call | Returns |
| --- | --- |
| \`makeSlug("Hello World")\` | \`"hello-world"\` |
| \`makeSlug("  My First Page ")\` | \`"my-first-page"\` |

Words inside the title are always separated by a single space.`,
  functionName: "makeSlug",
  starter:
    "function makeSlug(title) {\n  // Trim the title, lower-case it, and swap spaces for hyphens.\n  return title;\n}\n",
  visibleTests: [
    { args: ["Hello World"], expected: "hello-world" },
    { args: ["  My First Page "], expected: "my-first-page" },
  ],
  hiddenTests: [
    { args: ["JavaScript"], expected: "javascript", label: "a single word" },
    { args: ["Recipe Card Project"], expected: "recipe-card-project", label: "three words" },
    { args: ["   Spaced   "], expected: "spaced", label: "spaces only at the ends" },
    { args: ["Top 10 Tips"], expected: "top-10-tips", label: "digits in the title" },
    { args: ["   "], expected: "", label: "nothing but spaces" },
  ],
  solution:
    'function makeSlug(title) {\n  return title.trim().toLowerCase().replaceAll(" ", "-");\n}\n',
  explanation: `Each method gives back a new string, so they can be chained, each working on the result of the one before:

1. \`trim()\` removes the spaces at both ends.
2. \`toLowerCase()\` makes every letter lower case.
3. \`replaceAll(" ", "-")\` swaps every remaining space for a hyphen.

The order of the first two does not matter, but \`trim\` must come before \`replaceAll\`. Otherwise the spaces at the ends would turn into hyphens before \`trim\` could remove them.`,
  alternative: {
    code: 'function makeSlug(title) {\n  const tidy = title.trim();\n  const lower = tidy.toLowerCase();\n  return lower.replaceAll(" ", "-");\n}\n',
    note: "The same three methods, one per line, each result kept in its own const. A chain is shorter; separate steps are easier to check one at a time with console.log.",
  },
});
