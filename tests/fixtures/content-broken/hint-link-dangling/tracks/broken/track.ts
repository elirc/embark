import { defineTrack } from "@/lib/content/define";

export default defineTrack({
  slug: "broken",
  title: "Broken",
  order: 1,
  summary: "A hint that links to a missing glossary term.",
  outcomes: ["Fail validation"],
  lessons: ["greet"],
  projects: [],
  draft: true,
});
