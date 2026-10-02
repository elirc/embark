import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "return-value",
  title: "Return value",
  definition:
    "The value a function call hands back to the code that called it. JavaScript replaces the call with this value, so you can store it, print it or use it in a calculation. A function with nothing to give back returns `undefined`.",
  example: {
    files: {
      "main.js":
        'const rounded = Math.round(4.6);\nconsole.log(rounded * 10);\nconsole.log("HELLO".toLowerCase());\n',
    },
    mode: "console",
  },
  mistakes: [
    "Calling a function and ignoring what it returns, such as `name.trim();` on its own line. Store or print the result.",
    "Confusing printing with returning. `console.log` prints, but it returns `undefined`.",
  ],
  lessons: ["first-steps/calling-functions", "functions/parameters-and-return"],
});
