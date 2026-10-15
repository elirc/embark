import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "big-o-notation",
  title: "Big-O notation",
  definition:
    "A short way to say how the work a piece of code does grows as its input grows, ignoring small details. O(1) stays the same, O(log n) grows very slowly, O(n) grows with the input, O(n log n) a little faster, and O(n²) grows with the square of the input.",
  example: {
    files: {
      "main.js":
        "function steps(n) {\n  let linear = 0;\n  let quadratic = 0;\n  for (let i = 0; i < n; i += 1) {\n    linear += 1;\n    for (let j = 0; j < n; j += 1) {\n      quadratic += 1;\n    }\n  }\n  return `n = ${n}: O(n) ${linear} steps, O(n²) ${quadratic} steps`;\n}\n\nconsole.log(steps(10));\nconsole.log(steps(100));\n",
    },
    mode: "console",
  },
  mistakes: [
    "Reading O(n) as an exact count of steps. It describes the growth, so 3n + 5 steps is still O(n).",
    "Forgetting the hidden loop inside a method such as `includes` or `indexOf` when counting.",
  ],
  lessons: ["debugging-and-testing/performance-and-big-o", "algorithms/problem-solving-method"],
});
