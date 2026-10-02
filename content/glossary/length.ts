import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "length",
  title: "length",
  definition:
    'A property that gives the number of characters in a string, spaces included: `"Lantern".length` is `7`. The last character is at index `length - 1`. Arrays have a `length` too.',
  example: {
    files: {
      "main.js":
        'const word = "Lantern";\nconsole.log(word.length);\nconsole.log("two words".length);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Writing `length()` with brackets. It is a property, not a method, so it has no brackets.",
    "Using `word[word.length]` for the last character. That index is one past the end and gives undefined.",
  ],
  lessons: ["first-steps/strings"],
});
