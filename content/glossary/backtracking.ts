import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "backtracking",
  title: "Backtracking",
  definition:
    "A way to find every answer to a problem by building each one a choice at a time with [recursion](/reference/recursion): choose an option, explore the rest of the choices with a recursive call, then unchoose it and try the next option. Complete answers are recorded as they are reached.",
  example: {
    files: {
      "main.js":
        'const coins = ["H", "T"];\nconst path = [];\n\nfunction flip(times) {\n  if (path.length === times) {\n    console.log(path.join(""));\n    return;\n  }\n  for (const side of coins) {\n    path.push(side); // choose\n    flip(times); // explore\n    path.pop(); // unchoose\n  }\n}\n\nflip(2);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Forgetting to unchoose, so the shared path keeps growing and later answers are wrong or missing.",
    "Recording the path array itself instead of a copy such as `[...path]`, so every recorded answer ends up the same.",
  ],
  lessons: ["algorithms/backtracking"],
});
