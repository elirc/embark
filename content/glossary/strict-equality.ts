import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "strict-equality",
  title: "Strict equality",
  definition:
    'Comparing with `===` (or `!==` for "different"): two values are equal only when they have the same type and the same value, so `5 === "5"` is `false`. Strings must match character for character, capitals included. Always compare this way; the loose `==` and `!=` convert types first and hide bugs.',
  example: {
    files: {
      "main.js":
        'console.log(5 === 5);\nconsole.log(5 === "5");\nconsole.log(Number("5") === 5);\nconsole.log("Oslo" !== "oslo");\n',
    },
    mode: "console",
  },
  mistakes: [
    "Writing a single `=` when you mean to compare. `=` stores a value in a variable; `===` asks a question.",
    "Comparing a number with a number typed as text, such as a value read from a form. Convert it with `Number()` first.",
    'Using the loose `==` or `!=`. They convert types behind your back, so `0 == ""` is `true`.',
  ],
  lessons: [
    "decisions-and-loops/booleans-and-comparisons",
    "decisions-and-loops/switch-and-conditional",
  ],
});
