import { defineLesson } from "@/lib/content/define";

export default defineLesson({
  slug: "names",
  track: "broken",
  title: "Names",
  summary: "Introduces a glossary term that was never written.",
  minutes: 5,
  access: "free",
  concepts: [],
  // Planted bug: there is no glossary/identifier.ts.
  glossary: ["identifier"],
  sections: [
    {
      kind: "explain",
      body: "An **identifier** is a name. See [identifier](/reference/identifier).",
    },
  ],
  quiz: [],
});
