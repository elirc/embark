import { defineLesson } from "@/lib/content/define";

export default defineLesson({
  slug: "greet",
  track: "broken",
  title: "Greet",
  summary: "A hint links to a glossary term that was never written.",
  minutes: 5,
  access: "free",
  concepts: [],
  glossary: ["variable"],
  sections: [
    {
      kind: "exercise",
      exercise: {
        id: "say-hi",
        type: "code",
        prompt: "Print `Hi`.",
        mode: "console",
        starter: { "main.js": "" },
        solution: { "main.js": 'console.log("Hi");\n' },
        wrongExample: { "main.js": 'console.log("hi");\n' },
        checks: [
          { type: "output", mode: "equals", expected: "Hi", message: "The console should greet." },
        ],
        hints: [
          "Which function prints a line? A [variable](/reference/variable) is not needed.",
          // Planted bug: there is no glossary/string-literal.ts.
          "Text goes in quotes. See [string literal](/reference/string-literal).",
          'console.log("__");',
        ],
      },
    },
  ],
  quiz: [],
});
