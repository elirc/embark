import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "type",
  title: "Type",
  commonWord: true,
  definition:
    "The kind of a value: number, string, boolean, undefined, null and a few others you meet later. The type decides what you can do with the value, for example whether `+` adds or joins. Ask for it with [typeof](/reference/typeof).",
  example: {
    files: {
      "main.js":
        'console.log(typeof 7, typeof "7", typeof false);\nconsole.log(7 + 1);\nconsole.log("7" + 1);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Ignoring types when a result looks strange. Print `typeof` of each value before changing anything.",
    "Putting a number or boolean in quotes by accident, which turns it into a string.",
  ],
  lessons: ["first-steps/values-and-types"],
});
