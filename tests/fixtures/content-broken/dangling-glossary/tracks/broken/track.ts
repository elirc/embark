import { defineTrack } from "@/lib/content/define";

export default defineTrack({
  slug: "broken",
  title: "Broken",
  order: 1,
  summary: "A lesson that points at a missing glossary term.",
  outcomes: ["Fail validation"],
  lessons: ["names"],
  projects: [],
  draft: true,
});
