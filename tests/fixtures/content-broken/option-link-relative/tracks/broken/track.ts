import { defineTrack } from "@/lib/content/define";

export default defineTrack({
  slug: "broken",
  title: "Broken",
  order: 1,
  summary: "A quiz explanation whose link has no leading slash.",
  outcomes: ["Fail validation"],
  lessons: ["quizzed"],
  projects: [],
  draft: true,
});
