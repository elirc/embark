import { defineTrack } from "@/lib/content/define";

export default defineTrack({
  slug: "broken",
  title: "Broken",
  order: 1,
  summary: "A solution that fails its own check.",
  outcomes: ["Fail validation"],
  lessons: ["greetings"],
  projects: [],
  draft: true,
});
