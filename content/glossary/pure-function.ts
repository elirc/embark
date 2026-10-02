import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "pure-function",
  title: "Pure function",
  definition:
    "A function that always returns the same value for the same arguments and has no [side effects](/reference/side-effect): it reads only its parameters and changes nothing outside itself. Pure functions are easy to test and safe to call in any order.",
  example: {
    files: {
      "main.js":
        "function area(width, height) {\n  return width * height;\n}\nconsole.log(area(3, 4));\nconsole.log(area(3, 4));\n",
    },
    mode: "console",
  },
  mistakes: [
    "Printing the answer with `console.log` instead of returning it.",
    "Reading or changing a variable declared outside the function, so the result depends on what happened before.",
  ],
  lessons: ["functions/pure-functions"],
});
