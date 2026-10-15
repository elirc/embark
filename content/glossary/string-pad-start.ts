import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "string-pad-start",
  title: "padStart (string method)",
  definition:
    '`text.padStart(length, fill)` adds copies of `fill` to the front of the string until it is `length` characters long: `"7".padStart(2, "0")` is `"07"`. A string that is already long enough comes back unchanged. `padEnd` does the same at the end.',
  example: {
    files: {
      "main.js":
        'const minutes = 7;\nconsole.log(`1:${String(minutes).padStart(2, "0")}`);\nconsole.log("42".padStart(5, "."));\nconsole.log("hello".padStart(3, "*"));\n',
    },
    mode: "console",
  },
  mistakes: [
    'Calling it on a number. `7.padStart(2, "0")` is an error; turn the number into a string first with `String(7)` or a template literal.',
    "Passing how many characters to add instead of the final length. `length` is the total length you want.",
  ],
  lessons: ["first-steps/strings"],
});
