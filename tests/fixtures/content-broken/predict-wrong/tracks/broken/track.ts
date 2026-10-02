import { defineTrack } from "@/lib/content/define";

export default defineTrack({
  slug: "broken",
  title: "Broken",
  order: 1,
  summary: "A predict exercise with the wrong answer.",
  outcomes: ["Fail validation"],
  lessons: ["sums"],
  projects: [],
  draft: true,
});
