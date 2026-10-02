import { defineLesson } from "@/lib/content/define";

export default defineLesson({
  slug: "sums",
  track: "broken",
  title: "Sums",
  summary: "The authored prediction is not what the code prints.",
  minutes: 5,
  access: "free",
  concepts: [],
  glossary: [],
  sections: [
    {
      kind: "exercise",
      exercise: {
        id: "guess-the-sum",
        type: "predict",
        prompt: "What does this print?",
        mode: "console",
        starter: { "main.js": 'console.log("2" + 4);\n' },
        solution: { "main.js": 'console.log("2" + 4);\n' },
        // Planted bug: the code prints 24, not 6.
        answer: "6",
        wrongAnswer: "8",
        hints: ["a", "b", "c"],
      },
    },
  ],
  quiz: [],
});
