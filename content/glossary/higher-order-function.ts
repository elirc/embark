import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "higher-order-function",
  title: "Higher-order function",
  definition:
    "A function that takes another function as an argument (a [callback](/reference/callback)), returns a function, or both. It holds the part of a job that stays the same and lets the callback fill in the part that changes.",
  example: {
    files: {
      "main.js":
        "function twice(fn) {\n  return (value) => fn(fn(value));\n}\nconst addTen = twice((n) => n + 5);\nconsole.log(addTen(1));\n",
    },
    mode: "console",
  },
  mistakes: [
    "Expecting the returned function to run straight away. It runs only when you call it.",
    "Passing a plain value where a function is expected, which stops the program with a TypeError saying it is not a function.",
  ],
  lessons: ["functions/callbacks"],
});
