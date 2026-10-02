import { defineTrack } from "@/lib/content/define";

export default defineTrack({
  slug: "sample-track",
  title: "Sample track",
  order: 1,
  summary: "A fixture track used by the loader tests.",
  outcomes: ["Print a greeting", "Draw a star"],
  lessons: ["greetings"],
  projects: ["star-trail"],
});
