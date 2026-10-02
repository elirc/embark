import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "sum-pair",
  track: "sample-track",
  title: "Sum a pair",
  difficulty: "easy",
  access: "free",
  concepts: ["functions"],
  statement: "Write `sumPair(a, b)` that returns the sum of two numbers.",
  functionName: "sumPair",
  starter: "function sumPair(a, b) {\n  // your code\n}\n",
  visibleTests: [{ args: [1, 2], expected: 3 }],
  hiddenTests: [
    { args: [-1, 1], expected: 0, label: "negatives" },
    { args: [0.5, 0.25], expected: 0.75 },
  ],
  solution: "function sumPair(a, b) {\n  return a + b;\n}\n",
  explanation: "The `+` operator adds two numbers.",
  alternative: {
    code: "const sumPair = (a, b) => a + b;\n",
    note: "An arrow function returns the expression.",
  },
});
