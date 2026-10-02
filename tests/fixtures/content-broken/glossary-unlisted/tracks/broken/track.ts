import { defineTrack } from "@/lib/content/define";

export default defineTrack({
  slug: "broken",
  title: "Broken",
  order: 1,
  summary: "A lesson that uses a glossary term without listing it.",
  outcomes: ["Fail validation"],
  lessons: ["naming"],
  projects: [],
  draft: true,
});
