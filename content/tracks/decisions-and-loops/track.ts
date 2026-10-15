import { defineTrack } from "@/lib/content/define";

export default defineTrack({
  slug: "decisions-and-loops",
  title: "Decisions and loops",
  order: 2,
  summary:
    "Make your programs choose between paths and repeat work, then trace what they do by hand.",
  outcomes: [
    "Compare values and combine conditions with logical operators",
    "Branch with if, else if, else, switch and the conditional operator",
    "Repeat work with while and for loops, and leave a loop early",
    "Trace a loop by hand and predict what it prints",
  ],
  lessons: [
    "booleans-and-comparisons",
    "if-else",
    "logical-operators",
    "truthy-and-falsy",
    "switch-and-conditional",
    "while-loops",
    "for-loops",
    "break-and-continue",
    "nested-loops",
    "tracing-loops",
  ],
  projects: ["pixel-quilt", "crossing-signal", "dice-race", "skyline-at-dusk"],
});
