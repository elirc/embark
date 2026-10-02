import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "character-class",
  title: "Character class",
  definition:
    "A piece of a [regular expression](/reference/regular-expression) that matches one character from a set: `\\d` a digit, `\\w` a letter, digit or underscore, `\\s` a space, `.` any character except a line break, `[aeiou]` one of the listed characters, `[A-Z]` a range, `[^0-9]` anything not in the range.",
  example: {
    files: {
      "main.js":
        'console.log("b4 c3".match(/[a-z]\\d/g));\nconsole.log("Hoist".replace(/[aeiou]/g, "*"));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Expecting `[abc]` to match the text abc. It matches one character: a, b or c.",
    "Forgetting that `.` matches anything, including a full stop and a letter.",
  ],
  lessons: ["modern-javascript/regular-expressions"],
});
