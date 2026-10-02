import { defineTrack } from "@/lib/content/define";

export default defineTrack({
  slug: "broken",
  title: "Broken",
  order: 1,
  summary: "A project whose steps do not add up.",
  outcomes: ["Fail validation"],
  lessons: [],
  projects: ["two-lines"],
  draft: true,
});
