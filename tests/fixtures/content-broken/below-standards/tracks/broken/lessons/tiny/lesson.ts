import { defineLesson } from "@/lib/content/define";

// Planted bug: one section, a handful of words, one exercise and no quiz.
export default defineLesson({
  slug: "tiny",
  track: "broken",
  title: "Tiny",
  summary: "Too short to be a lesson.",
  minutes: 5,
  access: "free",
  concepts: [],
  glossary: [],
  sections: [
    {
      kind: "exercise",
      exercise: {
        id: "print-one",
        type: "code",
        prompt: "Print 1.",
        mode: "console",
        starter: { "main.js": "" },
        solution: { "main.js": "console.log(1);\n" },
        wrongExample: { "main.js": "console.log(2);\n" },
        checks: [{ type: "output", mode: "equals", expected: "1", message: "Print 1." }],
        hints: ["a", "b", "c"],
      },
    },
  ],
  quiz: [],
});
