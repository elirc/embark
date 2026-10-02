import { defineTrack } from "@/lib/content/define";

export default defineTrack({
  slug: "broken",
  title: "Broken",
  order: 1,
  summary: "A wrong example that passes.",
  outcomes: ["Fail validation"],
  lessons: ["totals"],
  projects: [],
  draft: true,
});
