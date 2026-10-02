import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "absolute",
  track: "broken",
  title: "Absolute value",
  difficulty: "easy",
  access: "free",
  concepts: [],
  statement: "Return the distance of `n` from zero.",
  functionName: "absolute",
  starter: "function absolute(n) {\n  return 0;\n}\n",
  visibleTests: [{ args: [5], expected: 5 }],
  hiddenTests: [{ args: [-3], expected: 3, label: "negatives" }],
  // Planted bug: forgets negative numbers.
  solution: "function absolute(n) {\n  return n;\n}\n",
  explanation: "Use Math.abs.",
  alternative: { code: "const absolute = (n) => Math.abs(n);\n", note: "Math.abs does it." },
});
