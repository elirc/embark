import { defineLesson } from "@/lib/content/define";

export default defineLesson({
  slug: "naming",
  track: "broken",
  title: "Naming",
  summary: "Uses a glossary term in its prose without listing it.",
  minutes: 5,
  access: "free",
  concepts: [],
  // Planted problem (a warning): the prose says "variables", and glossary/variable.ts exists.
  glossary: [],
  sections: [
    {
      kind: "explain",
      body: "Programs keep values in variables. Write `let` to make one that can change.",
    },
  ],
  quiz: [],
});
