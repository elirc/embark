import { defineLesson } from "@/lib/content/define";

export default defineLesson({
  slug: "greetings",
  track: "broken",
  title: "Greetings",
  summary: "The solution prints the wrong capital letter.",
  minutes: 5,
  access: "free",
  concepts: [],
  glossary: [],
  sections: [
    {
      kind: "exercise",
      exercise: {
        id: "say-hello",
        type: "code",
        prompt: "Print `Hello, Ada`.",
        mode: "console",
        starter: { "main.js": "" },
        // Planted bug: lower-case "ada".
        solution: { "main.js": 'console.log("Hello, ada");\n' },
        wrongExample: { "main.js": 'console.log("Bye");\n' },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Hello, Ada",
            message: "The console should show the greeting exactly.",
          },
        ],
        hints: ["a", "b", "c"],
      },
    },
  ],
  quiz: [],
});
