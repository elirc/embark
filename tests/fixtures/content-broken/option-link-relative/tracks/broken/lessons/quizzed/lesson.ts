import { defineLesson } from "@/lib/content/define";

export default defineLesson({
  slug: "quizzed",
  track: "broken",
  title: "Quizzed",
  summary: "A quiz explanation links without a leading slash.",
  minutes: 5,
  access: "free",
  concepts: [],
  glossary: [],
  sections: [{ kind: "explain", body: "A program is a list of instructions." }],
  quiz: [
    {
      id: "what-runs",
      prompt: "Which line runs first?",
      options: [
        { id: "a", text: "The top line", explanation: "Right: programs run from the top." },
        {
          id: "b",
          text: "The bottom line",
          // Planted bug: "lessons/..." has no leading slash, so it renders as plain text.
          explanation: "No. See [what a program is](lessons/broken/quizzed).",
        },
      ],
      correct: ["a"],
    },
  ],
});
