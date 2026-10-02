import { defineLesson } from "@/lib/content/define";

export default defineLesson({
  slug: "totals",
  track: "broken",
  title: "Totals",
  summary: "The wrong example hard-codes the answer, and the check cannot tell.",
  minutes: 5,
  access: "free",
  concepts: [],
  glossary: [],
  sections: [
    {
      kind: "exercise",
      exercise: {
        id: "add-up",
        type: "code",
        prompt: "Store 3 + 4 in `total`.",
        mode: "console",
        starter: { "main.js": "const total = 0;\n" },
        solution: { "main.js": "const total = 3 + 4;\n" },
        // Planted bug: this "wrong" answer passes the only check.
        wrongExample: { "main.js": "const total = 7;\n" },
        checks: [{ type: "value", name: "total", expected: 7, message: "total should be 7." }],
        hints: ["a", "b", "c"],
      },
    },
  ],
  quiz: [],
});
