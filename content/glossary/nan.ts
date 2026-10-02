import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "nan",
  title: "NaN",
  definition:
    "Short for 'not a number': the special number value you get from maths that has no numeric answer, such as `\"apple\" * 2`. The program keeps running, so NaN can spread quietly through later calculations.",
  example: {
    files: {
      "main.js": 'console.log("apple" * 2);\nconsole.log(typeof NaN);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Ignoring NaN in the output. It almost always means a value that should be a number is text or undefined.",
    "Doing maths with a variable before giving it a value. `let total; total += 5;` makes total NaN.",
  ],
  lessons: ["first-steps/numbers"],
});
