import { defineTrack } from "@/lib/content/define";

export default defineTrack({
  slug: "capstones",
  title: "Capstones",
  order: 11,
  summary:
    "Build four complete applications on your own, with requirements and acceptance checks instead of step-by-step instructions.",
  outcomes: [
    "Plan and build a complete app from a requirements list",
    "Choose data structures, state shapes and module boundaries without guidance",
    "Use timers, events, storage and rendering together in one program",
    "Verify your own work against acceptance checks and extend it with your own ideas",
  ],
  lessons: [],
  projects: ["snake", "kanban-board", "budget-dashboard", "typing-trainer"],
});
