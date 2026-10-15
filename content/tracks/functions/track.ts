import { defineTrack } from "@/lib/content/define";

export default defineTrack({
  slug: "functions",
  title: "Functions",
  order: 3,
  summary:
    "Package work into functions you can name, reuse and combine, from first declarations to closures and recursion.",
  outcomes: [
    "Write function declarations and arrow functions with parameters, defaults and return values",
    "Explain where a name is visible using scope and the scope chain",
    "Pass functions to other functions and write closures on purpose",
    "Solve a problem with recursion and tell pure functions from side effects",
  ],
  lessons: [
    "declaring-and-calling",
    "parameters-and-return",
    "scope",
    "function-expressions-and-arrows",
    "default-and-rest-parameters",
    "callbacks",
    "closures",
    "recursion",
    "pure-functions",
  ],
  projects: ["bill-splitter", "password-strength", "fractal-tree", "stamp-pad"],
});
