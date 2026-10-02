import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "index",
  title: "Index",
  definition:
    'The position of a character in a string (or an item in an array), counted from 0. Square brackets read the character at an index: in `"Lantern"`, index 0 is `L` and index 1 is `a`.',
  example: {
    files: {
      "main.js":
        'const word = "Lantern";\nconsole.log(word[0]);\nconsole.log(word[1]);\nconsole.log(word[word.length - 1]);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Counting from 1, so `word[1]` is expected to be the first character. It is the second.",
    "Reading an index past the end, which gives undefined rather than an error.",
  ],
  lessons: ["first-steps/strings", "arrays-and-objects/creating-arrays"],
});
